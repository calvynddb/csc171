import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const hash=x=>createHash('sha256').update(x).digest('hex');
const labels=['bait','crossfire','none','uncertain'];
const point=p=>p?'('+p.x.toFixed(2)+', '+p.y.toFixed(2)+')':'?';
const num=x=>x==null?'?':x.toFixed(3);
const bearing=(p,a)=>Math.atan2(a.y-p.y,a.x-p.x);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

// Show physical observations, never the selection, policy, condition or verdict.
function describe(wave,frames,pair,actions){
  const [a,b]=pair,t0=a.tick;
  const tick=t=>t==null?'?':t-t0;
  const rows=['Birth separation '+num(dist(a,b))+' px. Bearing cosine '+
    num(a.player?Math.cos(bearing(a.player,a)-bearing(a.player,b)):null)+'.',
    '', '| Actor | Event | Tick | Position | Player | Clear sight | Linked shot aim cosines |',
    '|---|---|---:|---|---|---|---|'];
  const angles=[];
  for(const [i,birth] of pair.entries()){
    const f=frames[birth.enemyId]??{},m=actions.find(r=>r.actorId===birth.enemyId)?.execution;
    const id=(i?'B ':'A ')+birth.kind;
    const row=(event,t,s,shots='')=>rows.push('| '+[id,event,tick(t),point(s?.at),point(s?.player),
      s?.los==null?'?':s.los?'yes':'no',shots].join(' | ')+' |');
    row('born',birth.tick,{at:birth,player:birth.player});
    if(m?.startedTick!=null)row('move start',m.startedTick,f[m.startedTick]);
    if(m?.reachedTick!=null)row('move end',m.reachedTick,f[m.reachedTick]);
    if(m?.abortTick!=null)row('cancel',m.abortTick,f[m.abortTick]);
    for(const attack of wave.attacks.filter(r=>r.enemyId===birth.enemyId)){
      const t=attack.releaseTick,s=f[t];
      row('warning',attack.warningTick,f[attack.warningTick]);
      if(t==null)continue;
      const aim=s?.shots.filter(p=>attack.projectileIds?.includes(p.id)).map(p=>
        num(Math.cos(Math.atan2(p.vy,p.vx)-bearing(s.at,s.player))));
      row('release',t,s,s?aim.join(', ')||'no linked shot':'?');
      if(t===m?.releaseTick&&s)angles.push(bearing(s.player,s.at));
      if(attack.recoveryTick!=null)row('recovery',attack.recoveryTick,f[attack.recoveryTick]);
      if(attack.closedTick!=null)row('closed',attack.closedTick,f[attack.closedTick]);
    }
  }
  const lead=actions.find(r=>r.actorId===a.enemyId)?.execution,f=frames[a.enemyId];
  const start=f?.[lead?.startedTick],end=f?.[lead?.reachedTick];
  rows.push('');
  if(start&&end)rows.push('A moved '+num(dist(start.at,end.at))+' px. Outward gain '+
    num(dist(start.player,end.at)-dist(start.player,start.at))+' px.');
  if(angles.length===2)rows.push('Bearing cosine at the two releases '+num(Math.cos(angles[0]-angles[1]))+'.');
  return rows.join('\n');
}

export function reviewPanel(){
  const strata=new Map();
  function add(job,arm,room,event,wave,rec,frames){
    const bound=rec.binding?.status==='bound';
    const actions=bound?(rec.binding.source==='incidental'?rec.incidental:rec.squad)?.actions??[]:[];
    const births=wave.births.filter(b=>b.parentId==null&&(!bound||actions.some(a=>a.actorId===b.enemyId)));
    const pairs=births.flatMap(a=>births.filter(b=>a.kind==='barbel'&&['harrier','caster'].includes(b.kind)||
      a.kind==='harrier'&&b.kind==='caster').map(b=>[a,b]));
    if(!pairs.length)return;
    const pair=pairs[0],kind=pair[0].kind==='barbel'?'bait':'crossfire';
    const group=event.status==='verified'?'positive':event.status==='interrupted'?'interrupted':
      !bound?'unbound-'+arm:'other';
    const stratum=kind+'-'+group;
    const id=hash(['trace-review-1',job.id,arm,room].join('|')).slice(0,16);
    const bin=strata.get(stratum)??[];
    strata.set(stratum,bin);
    if(bin.length>=8&&id>bin.at(-1).id)return;
    bin.push({id,arm,job:job.id,room,stratum,detector:event.status==='verified'?event.family:'none',
      status:event.status,body:describe(wave,frames,pair,actions)});
    bin.sort((a,b)=>a.id.localeCompare(b.id));
    if(bin.length>8)bin.pop();
  }
  function save(dir,fingerprint){
    const cases=[...strata.values()].flat().sort((a,b)=>hash(a.id).localeCompare(hash(b.id)));
    assert.ok(cases.length>0&&new Set(cases.map(c=>c.id)).size===cases.length);
    const guide=[
      '# Blinded review of enemy coordination','',
      'Work independently. For each case enter bait, crossfire, none or uncertain in labels.json. Keep every ID. Record reasons in the optional note field. Do not consult the key or game logs.',
      '',
      'Bait means a retreat and attack by A followed by a directed attack from B whose warning starts during A’s recovery. Crossfire means A changes angle and both enemies fire toward the player from clearly different directions with clear sight and overlapping pressure. Judge whether the pair completed this action. A hit is unnecessary. Mark none for clear failures. Use uncertain when evidence is missing, ambiguous or too sparse. Do not assume that two shots alone show coordination.',
      '',
      'Each table groups observations by actor. Ticks are relative to A’s birth. Positions use game pixels. A bearing cosine near -1 means opposite sides. An aim cosine near 1 means toward the player. A question mark means unavailable. Recovery and closed mark the recovery interval. Later ordinary attacks can appear after cancellation. Review the initial sequence only. These are sparse records, not video. Avoid inferring player experience or intent.',
      '',...cases.map(c=>'## '+c.id+'\n\n'+c.body+'\n')].join('\n');
    mkdirSync(dir);
    const blind=join(dir,'reviewer');
    mkdirSync(blind);
    const write=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
    writeFileSync(join(blind,'Cases.md'),guide,{flag:'wx'});
    write(join(blind,'labels.json'),cases.map(({id})=>({id,label:'',note:''})));
    write(join(dir,'private-key.json'),{fingerprint,cases:cases.map(({body,...c})=>c)});
    return Object.fromEntries([...strata].map(([k,v])=>[k,v.length]));
  }
  return {add,save};
}

export function assess(key,first,second,consensus){
  const ids=key.cases.map(x=>x.id);
  assert.ok(ids.length&&new Set(ids).size===ids.length);
  function parse(rows){
    const map=new Map(rows.map(r=>[r.id,r.label]));
    assert.ok(rows.length===ids.length&&ids.every(id=>labels.includes(map.get(id))),'Duplicate, missing or invalid review label');
    return ids.map(id=>map.get(id));
  }
  const a=parse(first),b=parse(second),n=ids.length;
  const agreement=a.filter((x,i)=>x===b[i]).length/n;
  const chance=labels.reduce((s,x)=>s+a.filter(y=>x===y).length*b.filter(y=>x===y).length/n**2,0);
  const out={cases:n,agreement,kappa:chance===1?null:(agreement-chance)/(1-chance),
    disagreements:ids.filter((_,i)=>a[i]!==b[i])};
  if(!consensus)return out;
  const truth=parse(consensus);
  out.uncertain=truth.filter(x=>x==='uncertain').length;
  for(const family of ['bait','crossfire']){
    let tp=0,fp=0,fn=0,tn=0;
    truth.forEach((y,i)=>{
      if(y==='uncertain')return;
      const detected=key.cases[i].detector===family;
      if(y===family){if(detected)tp++;else fn++;}
      else if(detected)fp++;else tn++;
    });
    out[family]={tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null};
  }
  return out;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const paths=process.argv.slice(2);
  assert.ok(paths.length===3||paths.length===4,'Expected KEY REVIEW_A REVIEW_B [ADJUDICATED]');
  assert.equal(new Set(paths).size,paths.length,'Supply independent review files');
  console.log(JSON.stringify(assess(...paths.map(p=>JSON.parse(readFileSync(p)))),null,2));
}
