import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {extract} from './paired-episodes.mjs';

const starters=['echo','reed','fan','lance','mortar','chakram'];
const families={close:['bait'],burst:['bait'],strafe:['crossfire'],far:['crossfire','screen'],
  sustain:['screen'],cover:['sweep'],bank:['sweep'],dodge:['sweep'],static:['sweep'],split:['split']};

export function summarize(run){
  if(!run||run.missing)return {reach:run?'missing-stage':'missing-file',rate:null,waveRate:null,rewards:null};
  const waves=run.waves.map(w=>{
    const {room,wave,decision,disposition}=w;
    const active=w.tactics.filter(t=>decision!==null&&t.last===decision);
    const episodes=active.map(({tactic,onset})=>{
      const mapped=families[tactic];
      const rows=w.rows.filter(r=>r.activeAtLock&&mapped?.includes(r.family));
      const candidates=rows.flatMap(r=>r.landings.filter(l=>l.matches.length).map(l=>({family:r.family,...l})));
      const full=candidates.some(l=>!l.soloCandidate);
      // An exact lock sample establishes activity even if earlier onset is uncertain.
      const status=!mapped||!rows.length?'unresolved':full?'full':candidates.length?'solo':
        w.nativeBirths.length||w.followUp==='complete'?'miss':'censored';
      return {tactic,onset,status,candidates};
    });
    return {room,wave,decision,disposition,gaps:w.gaps,episodes,intervals:w.tactics};
  });
  const resolved=e=>['full','solo','miss'].includes(e.status);
  const full=e=>e.status==='full';
  const all=waves.flatMap(w=>w.episodes),den=all.filter(resolved).length,hits=all.filter(full).length;
  const eligibleWaves=waves.filter(w=>w.episodes.some(resolved));
  const ledger=run.rewards;
  const rewards=ledger?.version===1&&Array.isArray(ledger.notReached)?
    {unmatchedFrom:ledger.unmatchedFrom??null,notReached:ledger.notReached}:null;
  // The trace records only ordinary combat rooms, including unfinished ones.
  const depth78=[7,8].map(ordinal=>{
    const room=run.ordinary[ordinal-1];
    if(!room)return {ordinal,reached:false,rate:null};
    const rows=waves.filter(w=>w.room===room.room).flatMap(w=>w.episodes).filter(resolved);
    const hits=rows.filter(full).length;
    return {ordinal,...room,reached:true,resolved:rows.length,full:hits,rate:rows.length?hits/rows.length:null};
  });
  return {depth78,reach:run.disposition,reason:run.reason,rewards,waves,active:all.length,resolved:den,full:hits,
    soloOnly:all.filter(e=>e.status==='solo').length,rate:den?hits/den:null,
    censored:all.filter(e=>e.status==='censored').length,
    unresolved:all.filter(e=>e.status==='unresolved').length,
    coverageGaps:waves.reduce((n,w)=>n+w.gaps.length,0),
    missingCoverageWaves:waves.filter(w=>w.disposition==='missing-coverage').length,
    expiredTactics:waves.flatMap(w=>w.intervals).filter(t=>t.expired!==undefined).length,
    noOpportunity:waves.filter(w=>w.disposition==='no-decision')
      .flatMap(w=>w.intervals).filter(t=>t.expired===undefined).length,
    waveRate:eligibleWaves.length?eligibleWaves.filter(w=>w.episodes.some(full)).length/eligibleWaves.length:null,
    waveFull:eligibleWaves.filter(w=>w.episodes.some(full)).length,waveResolved:eligibleWaves.length};
}

// Draw whole assigned seed blocks. Each defined contrast has equal weight within each draw.
export function estimate(pairs,key){
  const blocks=Array.from(Map.groupBy(pairs,p=>p.seed)).sort(([a],[b])=>a-b)
    .map(([,rows])=>rows.map(p=>p[key]).filter(x=>x!==null));
  const values=blocks.flat(),defined=values.length,informativeSeeds=blocks.filter(b=>b.length).length;
  const result={defined,informativeSeeds,mean:defined?values.reduce((a,b)=>a+b,0)/defined:null,
    rngSeed:42,draws:0,emptyDraws:0,interval95:null};
  if(informativeSeeds<2)return result;
  let state=result.rngSeed;
  const means=[];
  for(;result.draws<10000;result.draws++){
    let sum=0,n=0;
    for(let i=0;i<blocks.length;i++){
      state=(Math.imul(1664525,state)+1013904223)>>>0;
      for(const value of blocks[Math.floor(state/2**32*blocks.length)]){sum+=value;n++;}
    }
    if(n)means.push(sum/n);
    else result.emptyDraws++;
  }
  means.sort((a,b)=>a-b);
  result.interval95=[.025,.975].map(q=>means[Math.ceil(q*means.length)-1]);
  return result;
}

export function dryRun({draft,code,slots},exports){
  if(draft!=='logged-v1'||!/^DEV-[0-9]+$/.test(code)||slots.length!==48||
    new Set(slots.map(s=>s.slot)).size!==48||slots.some(s=>!Number.isInteger(s.slot)||s.slot<1||s.slot>48))
    throw Error('Expected logged-v1 development manifest with 48 unique slots');
  for(const weapon of starters)for(const parity of [0,1])
    if(slots.filter(s=>s.weapon===weapon&&s.slot%2===parity).length!==4)throw Error('Unbalanced starter/order');
  const files=new Map(exports.map(p=>[p.pairId,p]));
  if(files.size!==exports.length)throw Error('Duplicate export');
  let catalog,content;
  const pairs=slots.map(({slot,weapon,technicalFailure})=>{
    const ordinal=slot-1,seed=1001+Math.floor(ordinal/2),first=ordinal%2?'adaptive':'depth';
    function attempt(code){
      const pairId=code+'-'+ordinal.toString(36).toUpperCase(),p=files.get(pairId);
      files.delete(pairId);
      if(p&&(p.ordinal!==ordinal||p.seed!==seed||p.weapon!==weapon||p.stages?.[0]?.director!==first||
        p.participantCode!==code||p.version!==1||p.mode!=='paired-study'))throw Error('Assignment mismatch '+pairId);
      if(p?.stages?.[1]?.result&&!p.stages[0].result)throw Error('Second arm without first '+pairId);
      if(p&&(p.decisionProtocol!==3||p.rewardProtocol!==1))throw Error('Expected eight-clear protocol');
      const data=p&&extract(p);
      if(data&&data.classifier!==3)throw Error('Expected classifier 3');
      catalog??=data?.catalog;
      content??=data?.content;
      const arm=name=>{
        const run=data?.runs.find(r=>r.arm===name);
        if(!run||run.missing)return summarize(run);
        const result=p.stages[run.index].result;
        const ordinary=result.decisionTrace.rooms.map(({room,completeTick})=>({room,cleared:completeTick!==undefined}));
        if(ordinary.length>8||run.reason==='limit'&&ordinary.filter(r=>r.cleared).length!==8)
          throw Error('Invalid eight-clear endpoint');
        return summarize({...run,ordinary});
      };
      const adaptive=arm('adaptive'),depth=arm('depth');
      return {pairId,adaptive,depth};
    }
    const original=attempt(code);
    let selected=original,audit;
    if(technicalFailure!==undefined){
      const {reason,rerunCode}=technicalFailure;
      if(typeof reason!=='string'||!reason.trim()||!/^DEV-[0-9]+$/.test(rerunCode)||rerunCode===code)
        throw Error('Document technical failure and distinct rerun code');
      selected=attempt(rerunCode);
      audit={reason,original,rerunId:selected.pairId};
    }
    const {adaptive,depth}=selected;
    const contrast=key=>adaptive[key]===null||depth[key]===null?null:adaptive[key]-depth[key];
    return {assignmentId:original.pairId,slot,weapon,first,seed,...selected,audit,
      difference:contrast('rate'),waveDifference:contrast('waveRate')};
  });
  if(files.size)throw Error('Unassigned export');
  const group=key=>Array.from(Map.groupBy(pairs,p=>p[key]),([value,rows])=>({[key]:value,
    slots:rows.map(p=>p.slot),defined:rows.filter(p=>p.difference!==null).length}));
  return {version:6,decisionProtocol:3,scoringVersion:1,draft,developmentOnly:true,classifier:3,episodeVersion:2,content,catalog,families,pairs,
    primary:estimate(pairs,'difference'),waveSensitivity:estimate(pairs,'waveDifference'),
    byStarter:group('weapon'),byOrder:group('first'),seedBlocks:group('seed')};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [manifest,...pairs]=process.argv.slice(2).map(file=>JSON.parse(readFileSync(file,'utf8')));
  console.log(JSON.stringify(dryRun(manifest,pairs)));
}
