import { liveAttackEvidence, liveSplitAttacks, readyAttackOpportunity } from './attackEvidence.ts';
import { spawnBudget, squadBudget } from './singleReinforcement.ts';
import type { Point, RoomPlan, Spawn } from './planner.ts';
import type { PairedResearchArm, ResearchDetection, ResearchReinforcementRecord } from './researchReinforcement.ts';
import type { Enemy, Game } from './simulation.ts';
import type { SquadDraft, SquadFamily } from './squadPlanner.ts';
import { squadQualifications } from './squadPlanner.ts';
import type { Build } from './content.ts';

export const PAIRED_TRACE_CONTENT='strip-51+btb-pair-director-20';
export const EIGHT_CLEAR_CONTENT='strip-50+btb-pair-director-19';
export const SIX_CLEAR_CONTENT='strip-50+btb-pair-director-18';
export function matchedDecisionOptions(arm:PairedResearchArm) {
  return {
    pairedResearch:arm,decisionTrace:true,gated:true,living:true,liveReinforcement:true,singleReinforcement:true,
    firstKillObservation:true,attackEvidence:true,closeControlEvidence:true,tacticControlEvidence:true,
    reinforcementMoves:true,reinforcementFormations:true,reinforcementFallbacks:true,
    ...(arm==='adaptive'?{tacticalSquads:true as const,specialistSquads:true as const,teammateCover:true as const}:{}),
  } as const;
}

type Roster=ReturnType<typeof roster>;
type Veto='pressure'|'default-geometry'|'no-legal-counter'|'admission-geometry'|'late-locked';
type VetoLog={count:number;firstTick:number;lastTick:number;geometry?:Geometry;pressure?:ResearchDetection['pressure']};
type Geometry={livingCost:number;openingCost:number;bodySlots:number;padCount:number;player:Point;defaultFits:boolean;defaultPads?:Point[]};
type Decision={
  tick:number; detection:ResearchDetection; geometry:Geometry;
  splitAttacks:ReturnType<typeof liveSplitAttacks>;
  roles?:{lead:number;partner?:number;follow?:number};
  controllingQualification?:{family:SquadFamily;strength:number};
  flexAlternatives:{roster:Roster;score:number}[];
  legal:number; rejectedPlacement:number; alternatives:{family:SquadFamily;roster:Roster;pads:Point[];score:number}[];
  consequence:'depth-control'|'default-match'|'material-revision'|'geometry-fallback';
  originalConsequence?:Decision['consequence'];
  family?:SquadFamily; selected:Roster; admittedTick?:number; admitted?:Roster; selectedCost:number; admittedCost?:number;
  formationPads?:Point[]; flexLegal:number; flexEvaluated:number; reason:ResearchReinforcementRecord['reason'];
  eligibleTick:number; announceTick:number; admitAfterTick:number;
};
type Answer={kind:'dodge-overlap'|'recovery-hit'|'interrupt-hit';tick:number;playerAttackId?:number;projectileId?:number};
type Attack={
  attackId:number; enemyId:number; source:string; warningTick:number; releaseTick?:number;
  recoveryTick?:number; closedTick?:number; interruptionTick?:number;
  answers:Answer[]; contacts:number; projectileIds?:number[]; unlinkedReleases:number;
};
type Wave={
  wave:number; trigger:string; scheduledAt:number; defaultRoster:Roster; reserve:number; actualCost:number;
  births:{player:{x:number;y:number};enemyId:number;tick:number;x:number;y:number;kind:Spawn['kind'];cost:number;slot?:number;parentId?:number}[];
  screen?:{guardId:number;execution:Enemy['reinforcementScreen']};
  decision?:Decision; vetoes:Partial<Record<Veto,VetoLog>>; lateEvidence?:{tick:number;detection:ResearchDetection};
  qualifications:Partial<Record<SquadFamily,{firstTick:number;lastTick:number;peak:number}>>;
  firstTimingTick?:number;
  samples?:{tick:number;high:boolean;fromTick:number;signals:ResearchDetection["signals"];split?:number;tactics:string[];families:SquadFamily[]}[][];
  atDecision?:{fresh:ResearchDetection;families:ReturnType<typeof squadQualifications>};
  attacks:Attack[]; omittedAttacks:number;
  splitFollowup?:{birthTick:number;enemyIds:number[];landingSeparation:number;
    opportunity?:{tick:number;eligibleTargets:number};
    firstRoleHit?:{attackId:number;releaseTick:number;tick:number;eligibleTargets?:number;enemyIds:number[]}};
};
type Room={room:number;enteredTick:number;completeTick?:number;plannedBudget:number;stagedBudget:number;bodyCap:number;waves:Wave[]};
type State={arm:PairedResearchArm; rooms:Map<number,Room>; actors:Map<number,Wave>; native:Map<number,Attack>;
  auxiliary:Map<number,Attack>; nextAttackId:number};
const states=new WeakMap<Game,State>();
const projectileOrigins=new WeakMap<object,Attack>();
const ATTACK_LIMIT=96, ANSWER_TICKS=90;

function roster(spawns:readonly Spawn[]) {
  return spawns.map(({kind,affix,x,y,approach,intent})=>({kind,affix,x,y,cost:spawnBudget({kind,affix,x,y}),
    ...(approach?{approach}:{}),...(intent?{intent}:{})}));
}

export function startDecisionTrace(game:Game,arm:PairedResearchArm):void {
  states.set(game,{arm,rooms:new Map(),actors:new Map(),native:new Map(),auxiliary:new Map(),nextAttackId:1});
}

export function traceRoom(game:Game,room:number,plannedBudget:number,plan:RoomPlan,bodyCap:number):void {
  const state=states.get(game);
  if(!state)return;
  state.rooms.set(room,{room,enteredTick:game.tick,plannedBudget,stagedBudget:plan.budget,bodyCap,
    waves:plan.waves.map((w,wave)=>({wave,trigger:w.trigger,scheduledAt:w.at,defaultRoster:roster(w.spawns),
      reserve:squadBudget(w.spawns),actualCost:0,births:[],vetoes:{},qualifications:{},attacks:[],omittedAttacks:0}))});
}

export function traceRoomClear(game:Game,room:number):void {
  const state=states.get(game), row=state?.rooms.get(room);
  if(!row||!state)return;
  row.completeTick=game.tick;
  for(const wave of row.waves){
    for(const attack of wave.attacks)attack.closedTick??=game.tick;
    for(const birth of wave.births){
      state.actors.delete(birth.enemyId);
      state.native.delete(birth.enemyId);
      state.auxiliary.delete(birth.enemyId);
    }
  }
}

export function traceTimingReady(game:Game,room:number,wave:number):void {
  const row=states.get(game)?.rooms.get(room)?.waves[wave];
  if(row)row.firstTimingTick??=game.tick;
}

export function traceVeto(game:Game,room:number,wave:number,why:Veto,geometry?:Geometry,pressure?:ResearchDetection['pressure']):void {
  const row=states.get(game)?.rooms.get(room)?.waves[wave];
  if(!row)return;
  const veto=row.vetoes[why]??={count:0,firstTick:game.tick,lastTick:game.tick};
  veto.count++;
  veto.lastTick=game.tick;
  veto.geometry??=geometry;
  veto.pressure??=pressure;
}

export function traceDecision(game:Game,record:ResearchReinforcementRecord,authored:readonly Spawn[],geometry:Geometry,
  search:ReturnType<typeof traceSquadSearch>['audit'],build:Build,depth:number,postBoss:boolean):void {
  const wave=states.get(game)?.rooms.get(record.chunk)?.waves[record.wave];
  if(!wave)return;
  const selected=roster(record.formationSpawns??authored.map((s,i)=>({...s,kind:record.chosen[i]??s.kind})));
  const kinds=(r:Roster)=>r.map(s=>[s.kind,s.affix,s.intent,s.approach].join('/')).sort().join(',');
  const placements=(r:Roster,pads:Point[])=>pads.map((p,i)=>[r[i].kind,p.x,p.y].join('/')).sort().join(',');
  const moved=record.squad&&geometry.defaultPads&&placements(selected,record.squad.pads)!==
    placements(wave.defaultRoster,geometry.defaultPads);
  const changed=kinds(selected)!==kinds(wave.defaultRoster)||moved||
    !!record.squad&&record.squad.family!=='open-gate'||!!record.formation||!!record.response;
  const splitAttacks=record.detection.attackEvidence?.split?liveSplitAttacks(game,record.chunk):[];
  const squad=record.squad;
  const controllingQualification=squad&&squadQualifications(record.detection,build,depth,postBoss,wave.reserve)
    .find(({family})=>family===squad.family);
  wave.decision={tick:game.tick,detection:record.detection,geometry,splitAttacks,...search,
    consequence:record.arm==='depth'?'depth-control':changed?'material-revision':'default-match',
    ...(squad?{family:squad.family,formationPads:squad.pads,roles:{lead:squad.lead,partner:squad.partner,follow:squad.follow}}:{}),
    ...(controllingQualification?{controllingQualification}:{}),
    flexLegal:record.legalCandidates??0,flexEvaluated:record.evaluated,reason:record.reason,
    selected,selectedCost:selected.reduce((sum,s)=>sum+s.cost,0),
    eligibleTick:record.eligibleTick??game.tick,announceTick:record.announcedTick,admitAfterTick:record.admitAfterTick};
}

export function traceQualification(game:Game,room:number,index:number,build:Build,depth:number,postBoss:boolean,
  fresh:()=>ResearchDetection,atDecision=false):void {
  const wave=states.get(game)?.rooms.get(room)?.waves[index];
  if(!wave||wave.decision||wave.births.length||(!atDecision&&game.tick%15!==0))return;
  const detection=fresh();
  const families=squadQualifications(detection,build,depth,postBoss,wave.reserve);
  const high=!!detection.pressure?.high;
  const raw=high?squadQualifications({...detection,pressure:undefined},build,depth,postBoss,wave.reserve):families;
  const pages=wave.samples??=[[]];
  let page=pages.at(-1)!;
  if(page.at(-1)?.tick!==game.tick){
    if(page.length===256)pages.push(page=[]);
    const signals={...detection.signals};
    const split=detection.attackEvidence?.split;
    const tactics=Object.entries({...signals,split}).filter(([,v])=>(v??0)>=.24).map(([key])=>key);
    page.push({tick:game.tick,high,fromTick:detection.fromTick,signals,...(split===undefined?{}:{split}),tactics,families:raw.map(f=>f.family)});
  }
  for(const {family,strength} of families){
    const row=wave.qualifications[family]??={firstTick:game.tick,lastTick:game.tick,peak:strength};
    row.peak=Math.max(row.peak,strength);
    row.lastTick=game.tick;
  }
  if(atDecision)wave.atDecision={fresh:detection,families};
}

export function traceSquadSearch() {
  const audit:Pick<Decision,'legal'|'rejectedPlacement'|'alternatives'|'flexAlternatives'>={
    legal:0,rejectedPlacement:0,alternatives:[],flexAlternatives:[],
  };
  return {audit,observeFlex:(candidate:readonly Spawn[],score:number)=>{
    audit.flexAlternatives.push({roster:roster(candidate),score});
    audit.flexAlternatives.sort((a,b)=>b.score-a.score);
    if(audit.flexAlternatives.length>4)audit.flexAlternatives.pop();
  },observe:(candidate:Omit<SquadDraft,'pads'|'score'>,result?:{pads:Point[];score:number})=>{
    if(!result){audit.rejectedPlacement++;return;}
    audit.legal++;
    audit.alternatives.push({family:candidate.family,roster:roster(candidate.spawns),...result});
    audit.alternatives.sort((a,b)=>b.score-a.score);
    if(audit.alternatives.length>8)audit.alternatives.pop();
  }};
}

/** Record changed evidence during the lock. It never requests a second selection. */
export function traceLateEvidence(game:Game,room:number,wave:number,detect:()=>ResearchDetection):void {
  const row=states.get(game)?.rooms.get(room)?.waves[wave];
  if(!row?.decision||row.lateEvidence||row.births.length||game.tick<=row.decision.announceTick||game.tick%15!==0)return;
  const next=liveAttackEvidence(game,room), before=row.atDecision?.fresh.attackEvidence;
  const detection=detect();
  const newlyQualified=!!next?.split&&!before?.split||!!next?.burst&&!before?.burst||
    !!detection.habit&&detection.habit!==row.atDecision?.fresh.habit;
  if(!newlyQualified)return;
  row.lateEvidence={tick:game.tick,detection};
  traceVeto(game,room,wave,'late-locked');
}

export function traceBirth(game:Game,room:number,index:number,enemy:Enemy,selected:readonly Spawn[],slot=0,fallback?:true,
  chosen?:readonly Spawn['kind'][]):void {
  const state=states.get(game), wave=state?.rooms.get(room)?.waves[index];
  if(!state||!wave)return;
  if(wave.decision&&!wave.decision.admitted){
    const adopted=selected.map((spawn,i)=>({...spawn,kind:chosen?.[i]??spawn.kind}));
    wave.decision.admittedTick=game.tick;
    wave.decision.admitted=roster(adopted);
    wave.decision.admittedCost=squadBudget(adopted);
    if(fallback){
      wave.decision.originalConsequence=wave.decision.consequence;
      wave.decision.consequence='geometry-fallback';
    }
  }
  const cost=spawnBudget({kind:enemy.kind,affix:enemy.affix??null,x:enemy.x,y:enemy.y});
  wave.actualCost+=cost;
  wave.births.push({player:{x:game.player.x,y:game.player.y},enemyId:enemy.id,tick:game.tick,kind:enemy.kind,x:enemy.x,y:enemy.y,cost,slot});
  state.actors.set(enemy.id,wave);
  const decision=wave.decision;
  if(decision?.consequence==='material-revision'&&decision.family==='split'&&!wave.splitFollowup){
    const lead=wave.births.find(b=>b.slot===decision.roles?.lead);
    const partner=wave.births.find(b=>b.slot===decision.roles?.partner);
    if(lead&&partner)wave.splitFollowup={birthTick:game.tick,enemyIds:[lead.enemyId,partner.enemyId],
      landingSeparation:Math.hypot(lead.x-partner.x,lead.y-partner.y)};
  }
}

export function traceReadyOpportunity(game:Game,room:number):void {
  const eligibleTargets=readyAttackOpportunity(game,room);
  if(eligibleTargets===undefined)return;
  for(const wave of states.get(game)?.rooms.get(room)?.waves??[]){
    const split=wave.splitFollowup;
    if(split&&!split.opportunity&&game.tick>split.birthTick&&game.tick-split.birthTick<=ANSWER_TICKS&&
      game.enemies.some(e=>e.hp>0&&split.enemyIds.includes(e.id)))split.opportunity={tick:game.tick,eligibleTargets};
  }
}

export function traceSummon(game:Game,enemy:Enemy,parent:Enemy):void {
  const state=states.get(game), wave=state?.actors.get(parent.id);
  if(!state||!wave)return;
  wave.births.push({player:{x:game.player.x,y:game.player.y},enemyId:enemy.id,parentId:parent.id,tick:game.tick,kind:enemy.kind,x:enemy.x,y:enemy.y,cost:0});
  state.actors.set(enemy.id,wave);
}

function openAttack(game:Game,enemy:Enemy,source:string):Attack|undefined {
  const state=states.get(game), wave=state?.actors.get(enemy.id);
  if(!state||!wave)return;
  if(wave.attacks.length>=ATTACK_LIMIT){wave.omittedAttacks++;return;}
  const attack:Attack={attackId:state.nextAttackId++,enemyId:enemy.id,source,warningTick:game.tick,answers:[],contacts:0,unlinkedReleases:0};
  wave.attacks.push(attack);
  return attack;
}

export function traceNativeWarning(game:Game,enemy:Enemy,source:string):void {
  const state=states.get(game);
  if(!state)return;
  const previous=state.native.get(enemy.id);
  if(previous){
    if(previous.releaseTick===undefined)previous.interruptionTick??=game.tick;
    previous.closedTick??=game.tick;
  }
  const attack=openAttack(game,enemy,source);
  if(attack)state.native.set(enemy.id,attack);
  else state.native.delete(enemy.id);
}

/** Specialist state supplies authoritative phase ticks, but its hazards lack hit-carrier attribution. */
export function traceAuxWarning(game:Game,enemy:Enemy,source:string):void {
  const state=states.get(game);
  if(!state)return;
  const previous=state.auxiliary.get(enemy.id);
  if(previous)previous.closedTick??=game.tick;
  const attack=openAttack(game,enemy,source);
  if(attack)state.auxiliary.set(enemy.id,attack);
  else state.auxiliary.delete(enemy.id);
}

export function traceScreen(game:Game,guard:Enemy):void {
  const wave=states.get(game)?.actors.get(guard.id);
  if(wave)wave.screen={guardId:guard.id,execution:guard.reinforcementScreen};
}

export function traceAuxPhases(game:Game,actors:readonly Enemy[]):void {
  const state=states.get(game);
  if(!state)return;
  for(const enemy of actors){
    const native=state.native.get(enemy.id);
    if(native&&native.closedTick===undefined&&enemy.phase!=='telegraph'&&enemy.phase!=='active'&&enemy.phase!=='recover')
      traceNativePhase(game,enemy,'close');
    const attack=state.auxiliary.get(enemy.id);
    if(!attack||attack.closedTick!==undefined)continue;
    const hazard=attack.source==='chainFerry'?enemy.chainFerry:attack.source==='siltMason'?enemy.siltMason:
      attack.source==='sluiceTender'?enemy.sluiceTender:undefined;
    const wick=attack.source==='wickkeeper'?enemy.wickkeeper:undefined;
    const release=hazard?.releaseTick??wick?.signalTick, interruption=hazard?.interruptedTick??wick?.abortTick;
    const recovery=hazard?.recoverTick??(wick?.stage==='recover'?wick.signalTick??wick.abortTick:undefined);
    if(release!==undefined&&release>=attack.warningTick){attack.releaseTick=release;attack.unlinkedReleases=1;}
    if(recovery!==undefined&&recovery>=attack.warningTick)attack.recoveryTick=recovery;
    if(interruption!==undefined&&interruption>=attack.warningTick)attack.interruptionTick=interruption;
    else if(enemy.hp<=0&&attack.recoveryTick===undefined)attack.interruptionTick=game.tick;
    const terminal=hazard?.stage==='done'||hazard?.stage==='spent'||hazard?.stage==='ready'||
      hazard?.stage==='built'||wick?.stage==='done'||wick?.stage==='cancelled';
    if(terminal||enemy.hp<=0)attack.closedTick??=game.tick;
  }
}

export function traceNativePhase(game:Game,enemy:Enemy,phase:'release'|'recover'|'close'|'death'|'unlinked'):void {
  const attack=states.get(game)?.native.get(enemy.id);
  if(!attack||attack.closedTick!==undefined)return;
  if(phase==='release')attack.releaseTick??=game.tick;
  else if(phase==='recover')attack.recoveryTick??=game.tick;
  else if(phase==='unlinked')attack.unlinkedReleases++;
  else {
    if(attack.recoveryTick===undefined)attack.interruptionTick??=game.tick;
    attack.closedTick=game.tick;
  }
}

export function traceHostileProjectile(game:Game,enemy:Enemy,projectile:{id:number}):void {
  const attack=states.get(game)?.native.get(enemy.id);
  if(!attack||attack.closedTick!==undefined||attack.releaseTick===undefined)return;
  (attack.projectileIds??=[]).push(projectile.id);
  projectileOrigins.set(projectile,attack);
}

export function traceAttackContact(game:Game,enemy?:Enemy,projectile?:{id:number}):void {
  const attack=projectile?projectileOrigins.get(projectile):enemy?states.get(game)?.native.get(enemy.id):undefined;
  if(!attack||attack.releaseTick===undefined||(!projectile&&attack.closedTick!==undefined))return;
  attack.contacts++;
  const {dodgeAt,dodgeTime,invulnerable}=game.player;
  if(dodgeTime<=0||invulnerable>0||game.cheats.invulnerable||dodgeAt===undefined||dodgeAt<attack.warningTick||
    game.tick-attack.warningTick>ANSWER_TICKS||attack.answers.some(a=>a.kind==='dodge-overlap'))return;
  attack.answers.push({kind:'dodge-overlap',tick:game.tick,...(projectile?{projectileId:projectile.id}:{})});
}

export function tracePlayerHit(game:Game,enemy:Enemy,origin:{id:number;tick:number;targetsAtRelease?:number}|undefined):void {
  if(!origin)return;
  const state=states.get(game), split=state?.actors.get(enemy.id)?.splitFollowup;
  if(split&&origin.tick>split.birthTick&&game.tick-split.birthTick<=ANSWER_TICKS&&split.enemyIds.includes(enemy.id)){
    const hit=split.firstRoleHit??={attackId:origin.id,releaseTick:origin.tick,tick:game.tick,
      eligibleTargets:origin.targetsAtRelease,enemyIds:[]};
    if(hit.attackId===origin.id&&!hit.enemyIds.includes(enemy.id))hit.enemyIds.push(enemy.id);
  }
  const attack=state?.native.get(enemy.id);
  if(!attack||attack.closedTick!==undefined)return;
  const recovery=attack.recoveryTick!==undefined&&enemy.phase==='recover'&&origin.tick>=attack.recoveryTick&&
    game.tick-attack.recoveryTick<=ANSWER_TICKS;
  const interrupt=attack.releaseTick===undefined&&enemy.phase==='telegraph'&&enemy.hp<=0&&origin.tick>=attack.warningTick&&
    game.tick-attack.warningTick<=ANSWER_TICKS;
  const kind=recovery?'recovery-hit':interrupt?'interrupt-hit':undefined;
  if(kind&&!attack.answers.some(a=>a.kind===kind))attack.answers.push({kind,tick:game.tick,playerAttackId:origin.id});
}

export function readDecisionTrace(game:Game) {
  const state=states.get(game);
  if(!state)return;
  return structuredClone({version:1 as const,episodeVersion:2 as const,arm:state.arm,endTick:game.tick,rooms:[...state.rooms.values()].map(room=>({
    ...room,status:room.completeTick!==undefined?'completed':game.status==='dead'?'defeat':'unfinished',
    waves:room.waves.map(wave=>({...wave,vetoes:Object.entries(wave.vetoes).map(([reason,count])=>({reason,...count})),
      evaluation:wave.decision?'evaluated':wave.wave===0?'opening':'not-evaluated',
      attacks:wave.attacks.map(attack=>({...attack,
        phase:attack.interruptionTick!==undefined?'interrupted':attack.recoveryTick!==undefined?
          (attack.closedTick===undefined?'recovering':'recovered'):attack.releaseTick!==undefined?'released':
          attack.closedTick!==undefined?'unresolved':'pending',
        attribution:attack.answers.length?'observed':attack.contacts?'ambiguous':'unavailable'}))})),
  }))});
}
