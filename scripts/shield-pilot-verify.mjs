import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {DT} from '../src/crawler/simulation.ts';
import {segment} from './shield-pilot-core.mjs';

const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)<1e-6;

// Certify positives from raw motion and collision snapshots. Never use the
// online outcome or intermediate classification as the source of credit.
export function verifyInterception(contact){
  const {from,origin,world,stopped,guardId,allyId,vx,vy,remaining,hitIds,frames,life}=contact;
  if(!stopped||contact.unsupported||contact.actualAllyHitTick!==undefined||!(life>0)||
     (contact.motion!=='pierce'&&!(contact.pierce>0)))return false;
  if(!hitIds.includes(guardId)||hitIds.includes(allyId)||
     !world.actors.some(actor=>actor.id===guardId&&actor.kind==='warden')||
     !world.actors.some(actor=>actor.id===allyId&&['caster','harrier'].includes(actor.kind)))return false;
  const speed=Math.hypot(vx,vy);
  if(!speed||!(remaining>=0))return false;
  const untilContact=Math.hypot(origin.x-from.x,origin.y-from.y)/speed;
  const precontact=untilContact+remaining;
  if(precontact>DT+1e-7)return false;
  const first=segment(from,vx,vy,precontact,world,hitIds.filter(id=>id!==guardId),guardId);
  if(first.actorId!==guardId||!near(origin,{x:from.x+vx*precontact*first.t,y:from.y+vy*precontact*first.t}))return false;
  let outcome=segment(origin,vx,vy,remaining,world,hitIds,allyId);
  for(const [index,frame] of frames.entries()){
    if(!outcome.next||!near(outcome.next,frame.position)||frame.tick!==contact.tick+index+1||
       frame.time!==DT||!(life-DT*(index+1)>0)||!frame.endWorld)return false;
    outcome=segment(frame.position,vx,vy,frame.time,frame.world,hitIds,allyId);
    const end=segment(frame.position,vx,vy,frame.time,frame.endWorld,hitIds,allyId);
    if(JSON.stringify(outcome)!==JSON.stringify(end))return false;
  }
  return outcome.status==='protected-hit';
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const dir=process.argv[2];
  if(!dir||process.argv.length!==3)throw Error('Supply the saved development output directory');
  const read=name=>JSON.parse(readFileSync(resolve(dir,name+'.json'),'utf8'));
  const {mode,version,matrix}=read('manifest');
  if(mode!=='shield-pilot-dev'||version!==1)throw Error('Unsupported pilot manifest');
  const rows=matrix.flatMap(({seed})=>['aware','blind'].map(arm=>{
    const {contacts}=read(seed+'-'+arm);
    const verified=contacts.filter(verifyInterception).length;
    const logged=contacts.filter(contact=>contact.status==='protected-hit').length;
    if(verified!==logged)throw Error('Raw trajectory disagrees with the live observer for '+seed+' '+arm);
    return {seed,arm,contacts:contacts.length,verified};
  }));
  console.log(JSON.stringify(rows,null,2));
}
