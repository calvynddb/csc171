import {rankPads} from '../src/crawler/coordinatedReserve.ts';
import {ENEMIES} from '../src/crawler/content.ts';
import {distance,lineOfSight,waypoint} from '../src/crawler/geometry.ts';
import {PLAYER_RADIUS} from '../src/crawler/simulation.ts';
import {climbReserve,squadBudget} from '../src/crawler/singleReinforcement.ts';
import {chunkAt,chunkIndexAt} from '../src/crawler/strip.ts';
import {driver} from './paired-bot-controller.mjs';

export const families={bait:['barbel',['caster','harrier']],crossfire:['harrier',['caster']]};
const pool=['barbel','caster','diver','harrier','lamprey','mudskipper','snapjaw','warden'];
export const rules={signal:.24,padSeparation:82,baitPadCos:.76,crossfireCos:.62,retreat:12,outward:8,
  minimumSamples:45,lookback:120,switchAt:90,closeRange:110,nearFraction:.60,minShots:2,
  shotCos:.82,baitReleaseGap:90,crossfireReleaseGap:150};
const xy=({x,y})=>({x,y});
const product=(a,b)=>a.x*b.x+a.y*b.y;
const from=(a,b)=>({x:b.x-a.x,y:b.y-a.y});
const cosine=(a,b)=>Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y)?product(a,b)/(Math.hypot(a.x,a.y)*Math.hypot(b.x,b.y)):1;

export function bearings(player,a,b){
  return cosine(from(player,a),from(player,b));
}

export function makeSearch(request,stablePlacement,consolidate=false,balanceRange=false){
  const {start,player}=request, cost=squadBudget(start), stash=new Map();
  const packs=ss=>ss.filter(s=>s.kind==='swarmling'||s.affix==='splitting').length;
  const baselinePacks=packs(start), guards=start.filter(s=>s.kind==='warden').length;
  const find=spawns=>{
    const key=JSON.stringify(spawns);
    if(stash.has(key))return stash.get(key);
    const offers={};
    stash.set(key,offers);
    if(squadBudget(spawns)!==cost||spawns.length>request.maxBodies||packs(spawns)>baselinePacks||
      spawns.filter(s=>s.kind==='warden').length>Math.max(1,guards))return offers;
    for(const [family,[first,seconds]] of Object.entries(families)){
      for(const [lead,a] of spawns.entries()){
        if(a.kind!==first||a.affix||a.intent)continue;
        for(const [partner,b] of spawns.entries()){
          if(lead===partner||!seconds.includes(b.kind)||b.affix||b.intent)continue;
          const roles={family,lead,partner};
          const fits=points=>{
            const a=points[lead],b=points[partner];
            return distance(a,b)>=rules.padSeparation&&
              bearings(player,a,b)<=(family==='bait'?rules.baitPadCos:rules.crossfireCos);
          };
          const pads=request.place(spawns,roles,fits);
          if(!pads)continue;
          if(request.ready){
            const pick=rankPads(request,spawns,roles,fits,pads,stablePlacement);
            // V10 tie-break. Avoid isolating the lead a full body ahead of its partner.
            if(balanceRange&&pick.bonus===.06){
              const balanced=p=>Math.abs(distance(player,p[lead])-distance(player,p[partner]))<=
                ENEMIES[a.kind].radius+ENEMIES[b.kind].radius;
              if(!balanced(pick.pads)){
                const ready=p=>balanced(p)&&fits(p)&&request.ready(spawns,roles,p)&&
                  (!stablePlacement||stablePlacement(spawns,roles,p));
                const alternative=request.place(spawns,roles,ready);
                // The bounded solver checks the role slots before placing filler enemies.
                if(alternative&&ready(alternative))pick.pads=alternative;
              }
            }
            offers[family]??={...roles,spawns,pads};
            if(pick.bonus){
              offers[family]={...roles,spawns,pads:pick.pads,forecastStable:true,bonus:pick.bonus};
              break;
            }
            if(!stablePlacement)break;
            continue;
          }
          offers[family]??={...roles,spawns,pads};
          if(!stablePlacement)break;
          const stable=points=>stablePlacement(spawns,roles,points);
          const alternative=stable(pads)?pads:request.place(spawns,roles,points=>fits(points)&&stable(points));
          if(alternative&&stable(alternative)){
            offers[family]={...roles,spawns,pads:alternative,forecastStable:true};
            break;
          }
        }
        if(offers[family]&&(!stablePlacement||offers[family].forecastStable))break;
      }
    }
    return offers;
  };
  let orderedCandidates;
  return signals=>{
    const strengths={bait:signals.close??0,crossfire:signals.sustain??0};
    const value=offer=>strengths[offer.family]+(offer.bonus??(offer.forecastStable?1e-7:0));
    const scored=spawns=>Object.values(find(spawns)).filter(o=>strengths[o.family]>=rules.signal)
      .sort((a,b)=>value(b)-value(a))[0];
    const inOrder=new Set();
    const result=climbReserve(start,pool,()=>true,spawns=>{
      inOrder.add(JSON.stringify(spawns));
      const offer=scored(spawns);
      return offer?value(offer):0;
    },undefined,1,consolidate);
    const keys=JSON.stringify([...inOrder]);
    if(orderedCandidates!==undefined&&orderedCandidates!==keys)throw Error('Candidate traversal mismatch');
    orderedCandidates=keys;
    const selected=scored(result.squad);
    const feasible=Object.fromEntries(Object.keys(families).map(f=>[f,[...stash.values()].filter(v=>v[f]).length]));
    const witnesses=Object.fromEntries(Object.keys(families).map(f=>[f,[...stash.values()].find(v=>v[f])?.[f]]));
    return {evaluations:result.evaluated+1,feasible,witnesses,
      selected:selected?{...selected,score:strengths[selected.family]}:undefined};
  };
}

export function policy(name){
  const [before,after]=name.split('-');
  const base=driver('reed','sustain');
  let anchor, previousShots, previous, samples=[], room;
  const totals={close:{ticks:0,range:0,near:0,shots:0},sustain:{ticks:0,range:0,near:0,shots:0}};
  return {
    get anchor(){return anchor;},totals,
    style:()=>previous?.style,
    input(run){
      const {game:g}=run,p=g.player;
      const r=chunkAt(run,chunkIndexAt(p.y,true,run.chunks));
      const visible=g.enemies.filter(e=>e.homeChunk===r?.index&&e.hp>0&&!e.entry&&
        !['submerged','reveal'].includes(e.phase));
      const walls=g.walls.filter(w=>Math.abs(w.y+w.h/2-p.y)<750);
      const target=visible.filter(e=>lineOfSight(p,e,walls,g.zones))
        .sort((a,b)=>distance(p,a)-distance(p,b)||a.id-b.id)[0];
      const ordinary=!g.boss?.hp&&r&&!r.gateOpen&&!r.landmark&&visible.length&&!run.descentOpen;
      if(previous&&p.shots>previousShots&&previous.sample){
        previous.sample.shot=true;
        totals[previous.style].shots+=p.shots-previousShots;
      }
      previousShots=p.shots;
      if(ordinary&&anchor===undefined)anchor=g.tick+rules.switchAt;
      const style=anchor!==undefined&&g.tick>=anchor&&after!=='stay'?after:before;
      const input=base(run);
      if(room!==r?.index){room=r?.index;samples=[];}
      previous={style};
      if(!ordinary||!target||run.pairedRewards?.current)return input;
      const range=distance(p,target),aim=from(p,target);
      const sample={tick:g.tick,range,aim,shot:false};
      samples.push(sample); previous.sample=sample;
      if(samples.length>rules.lookback)samples.shift();
      const t=totals[style];
      t.ticks++;t.range+=range;t.near+=Number(range<=rules.closeRange);
      if(input.dodge||p.dodgeTime>0)return input;
      const wanted=style==='close'?76:214;
      const move=Math.abs(range-wanted)>15&&range>1?{
        x:p.x+aim.x*(range-wanted)/range,y:p.y+aim.y*(range-wanted)/range}:p;
      const next=waypoint(p,move,PLAYER_RADIUS,walls,g.arena?{...g.arena,solids:walls}:undefined);
      return {...input,aimX:target.x,aimY:target.y,fire:range<450,moveX:next.x-p.x,moveY:next.y-p.y};
    },
    evidence(tick,home){
      return room===home?samples.filter(s=>s.tick>=anchor&&s.tick>=tick-rules.lookback):[];
    }
  };
}

export function measure(samples){
  const shots=samples.filter(s=>s.shot);
  const near=samples.filter(s=>s.range<=rules.closeRange).length;
  const laneShots=shots.filter(s=>s.range>rules.closeRange);
  const sameLane=Math.max(0,...laneShots.map(a=>laneShots.filter(b=>cosine(a.aim,b.aim)>=rules.shotCos).length));
  const adequate=samples.length>=rules.minimumSamples;
  return {samples:samples.length,near,shots:shots.length,sameLane,adequate,
    bait:adequate&&near/samples.length>=rules.nearFraction,
    crossfire:adequate&&near/samples.length<rules.nearFraction&&sameLane>=rules.minShots};
}

export function watch(){
  const frames={};
  return {frames,frame(game){
    for(const e of game.enemies){
      const move=e.reinforcementMove;
      if(!move?.squad)continue;
      const ticks=['startedTick','reachedTick','pursuitTick','windupTick','releaseTick','recoverTick','abortTick'];
      if(!ticks.some(k=>move[k]===game.tick))continue;
      const shots=game.projectiles.filter(p=>p.owner==='enemy'&&distance(p,e)<=16)
        .map(({id,vx,vy})=>({id,vx,vy}));
      (frames[e.id]??={})[game.tick]={at:xy(e),player:xy(game.player),phase:e.phase,kind:e.kind,
        shots,los:lineOfSight(e,game.player,game.walls,game.zones)};
    }
  }};
}

export function verifyWave(record,wave,frames,birthPlayer){
  if(!record)return {status:'missing'};
  const births=record.spawned??[];
  const actual=births.flatMap(a=>births.flatMap(b=>Object.entries(families)
    .filter(([, [first,second]])=>a.kind===first&&second.includes(b.kind)&&a.actorId!==b.actorId)
    .map(([family])=>({family,a,b}))));
  if(!actual.length)return {status:births.length?'no-compatible-birth':'no-birth'};
  if(record.binding?.status!=='bound')return {status:record.binding?.status??'no-binding',candidates:actual.map(x=>x.family)};
  const actions=[...(record.squad?.actions??[]),...(record.incidental?.actions??[])];
  const pair=actual.find(({a,b})=>[a,b].every(x=>actions.some(r=>r.actorId===x.actorId)));
  if(!pair)return {status:'outside-scored-catalog'};
  const {family,a,b}=pair, ids=[a.actorId,b.actorId];
  const result={family,ids,birthTick:a.tick,binding:record.binding.source};
  const birthPlayerAt=birthPlayer??wave?.births.find(x=>x.enemyId===a.actorId)?.player;
  if(!birthPlayerAt||a.tick!==b.tick||record.binding.tick!==a.tick||
    (record.admitAfterTick!==undefined&&a.tick<record.admitAfterTick)||
    distance(a,b)<rules.padSeparation||bearings(birthPlayerAt,a,b)>(family==='bait'?rules.baitPadCos:rules.crossfireCos))
    return {...result,status:'birth-geometry-or-chronology'};
  const moves=ids.map(id=>actions.find(x=>x.actorId===id).execution);
  const [lead,mate]=moves;
  const attacks=moves.map((m,i)=>wave?.attacks.find(a=>a.enemyId===ids[i]&&a.warningTick===m.windupTick&&a.releaseTick===m.releaseTick));
  if(moves.some(m=>m.releaseTick===undefined))return {...result,status:moves.some(m=>m.stage==='aborted')?'interrupted':'unreleased',
    stages:moves.map(m=>m.stage)};
  if(attacks.some((attack,i)=>!attack||!(moves[i].windupTick>=a.tick&&moves[i].releaseTick>moves[i].windupTick)))
    return {...result,status:'missing-attack-trace'};
  const shotFrames=ids.map((id,i)=>frames[id]?.[moves[i].releaseTick]);
  if(shotFrames.some(f=>!f))return {...result,status:'missing-motion'};
  if(family==='bait'){
    const f=frames[ids[0]], start=f?.[lead.startedTick], reached=f?.[lead.reachedTick];
    if(!start||!reached||!(lead.startedTick<lead.reachedTick&&lead.reachedTick<=lead.windupTick))
      return {...result,status:'no-retreat'};
    if(distance(start.at,reached.at)<rules.retreat||distance(start.player,reached.at)-distance(start.player,start.at)<rules.outward)
      return {...result,status:'no-retreat'};
    if(mate.waitForId!==ids[0]||attacks[0].recoveryTick===undefined||mate.windupTick<attacks[0].recoveryTick||
      (attacks[0].closedTick!==undefined&&mate.windupTick>=attacks[0].closedTick)||
      mate.releaseTick>attacks[0].recoveryTick+rules.baitReleaseGap)
      return {...result,status:'handoff-outside-recovery'};
  } else {
    const start=frames[ids[0]]?.[lead.startedTick], reached=frames[ids[0]]?.[lead.reachedTick];
    if(lead.squad!=='reangle'||mate.waitForId!==undefined||
      !start||!reached||distance(start.at,reached.at)<rules.retreat||
      Math.abs(lead.releaseTick-mate.releaseTick)>rules.crossfireReleaseGap||
      !shotFrames.every(x=>x.los)||
      cosine(from(shotFrames[0].player,shotFrames[0].at),from(shotFrames[1].player,shotFrames[1].at))>rules.crossfireCos)
      return {...result,status:'no-separated-releases'};
  }
  const projectileIndices=family==='bait'?[1]:[0,1];
  if(projectileIndices.some(i=>!shotFrames[i].shots.some(p=>attacks[i].projectileIds?.includes(p.id)&&
    cosine({x:p.vx,y:p.vy},from(shotFrames[i].at,shotFrames[i].player))>=rules.shotCos)))
    return {...result,status:'missing-directed-projectile'};
  return {...result,status:'verified',attackIds:attacks.map(a=>a.attackId),releases:moves.map(m=>m.releaseTick)};
}

export function launchedCost(record){
  return (record?.spawned??[]).reduce((n,s)=>n+ENEMIES[s.kind].cost,0);
}

