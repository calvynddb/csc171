import {readFileSync} from 'node:fs';
import {join} from 'node:path';

const root='design/research/counter-benchmark-dev-v9';
const read=path=>JSON.parse(readFileSync(path));
const matrix=read(join(root,'manifest.json')).matrix;
const weapons=['echo','reed','fan','lance','mortar','chakram'];
const output={};
for(const weapon of weapons) {
  const counts={pairedSharedRooms:0,pairedSharedRewardMilestones:0,unsharedRewardMilestones:0,
    reseats:0,placementFallbacks:0,nativeSelectedAdmissions:0,pairedResourceDifferences:[],violations:[],
    selections:Object.fromEntries(['aware','blind'].map(arm=>[arm,{evaluated:0,runsWithSelection:0,
      bait:0,crossfire:0}]))};
  output[weapon]=counts;
  for(const job of matrix) {
    const name=job.seed+'-'+job.persona+'.json';
    const file=weapon==='reed'?join(root,name):join(root+'-weapons',weapon,weapon+'-'+name);
    const {rows:[first,second]}=read(file);
    const fail=(check,arm,room)=>counts.violations.push({job,check,arm,room});
    for(const r of first.trace.rooms) {
      const other=second.trace.rooms.find(t=>t.room===r.room);
      if(!other)continue;
      counts.pairedSharedRooms++;
      const fields=['plannedBudget','stagedBudget','bodyCap'];
      const left=fields.map(k=>r[k]),right=fields.map(k=>other[k]);
      if(JSON.stringify(left)!==JSON.stringify(right))
        counts.pairedResourceDifferences.push({job,room:r.room,left,right});
    }
    const milestones=new Set([...first.rewards.entries,...second.rewards.entries].map(r=>r.milestone));
    for(const milestone of milestones) {
      const a=first.rewards.entries.find(e=>e.milestone===milestone);
      const b=second.rewards.entries.find(e=>e.milestone===milestone);
      if(!a||!b){counts.unsharedRewardMilestones++;continue;}
      counts.pairedSharedRewardMilestones++;
      if(['offered','picks','before','after'].some(key=>JSON.stringify(a[key])!==JSON.stringify(b[key])))
        counts.violations.push({job,check:'common reward mismatch',milestone});
    }
    for(const row of [first,second]) {
      const selections=counts.selections[row.arm];
      selections.evaluated+=row.decisions.length;
      if(row.decisions.some(d=>d.live.selected))selections.runsWithSelection++;
      for(const decision of row.decisions) {
        const family=decision.live.selected?.family;
        if(family==='bait'||family==='crossfire')selections[family]++;
      }
      const used=row.rewards.entries.flatMap(e=>[e.before?.weapon,e.after?.weapon]).filter(Boolean);
      if(used.some(selected=>selected!==weapon))fail('starter mismatch',row.arm);
      for(const room of row.trace.rooms) {
        if(room.waves.filter(w=>w.wave>0&&w.births.length).length>1)fail('more than one reserve',row.arm,room.room);
      }
      for(const attempt of row.reseats??[]) {
        if(attempt.outcome!=='reseated')continue;
        counts.reseats++;
        const wave=row.trace.rooms.find(r=>r.room===attempt.room)?.waves.find(w=>w.wave===attempt.wave);
        const record=row.records.find(r=>r.chunk===attempt.room&&r.wave===attempt.wave);
        const births=wave?.births.filter(b=>b.tick===attempt.tick)??[];
        if(record?.admitAfterTick!==attempt.tick||births.length!==attempt.replacement.length||
          births.some(b=>Math.hypot(b.x-b.player.x,b.y-b.player.y)<180||
            b.kind!==record.squad.spawns[b.slot]?.kind||
            b.x!==attempt.replacement[b.slot]?.x||b.y!==attempt.replacement[b.slot]?.y))
          fail('reseat geometry or chronology',row.arm,attempt.room);
      }
      for(const wave of row.classified) {
        const record=row.records.find(r=>r.chunk===wave.room&&r.wave===wave.wave);
        if(record?.formationFallback)counts.placementFallbacks++;
        if(record?.binding?.status!=='bound'||record.binding.source!=='selected')continue;
        counts.nativeSelectedAdmissions++;
        const pick=row.decisions.find(d=>d.room===wave.room&&d.wave===wave.wave)?.live.selected;
        const spawned=record.spawned;
        if(!(record.announcedTick<record.admitAfterTick&&record.admitAfterTick<=record.binding.tick)||
          spawned.length!==pick?.spawns.length||spawned.length>wave.cost.bodyCap||wave.cost.nativeCost!==wave.cost.reserve||
          spawned.some((s,i)=>s.tick!==record.binding.tick||s.kind!==pick.spawns[i].kind))
          fail('selected admission budget, bodies or chronology',row.arm,wave.room);
      }
    }
  }
}
console.log(JSON.stringify(output,null,2));
