import {makeRng} from './planner.ts';
import type {StripRun} from './strip.ts';
import type {Input} from './simulation.ts';

export type Clip={
  run:StripRun; focus:number; rng:[number,number]; inputs:Input[]; end:unknown[];
  seed:number; weapon:string; cost:number; opening:number;
};

export function decodeClip(text:string):Clip {
  const clip:Clip=JSON.parse(text,(_,v)=>{
    if(v?.setItems)return new Set(v.setItems);
    if(v?.mapItems)return new Map(v.mapItems);
    if(v?.special && typeof v.special==='string' && Object.keys(v).length===1)return Number(v.special);
    return v;
  });
  // An empty stream resumes at the stored state without hashing a stream name again.
  clip.run.game.combatRng=makeRng(clip.rng[0],'');
  clip.run.game.decorationRng=makeRng(clip.rng[1],'');
  return clip;
}

export async function loadClip(id:string,signal:AbortSignal) {
  const response=await fetch('/simulations/'+id+'.gz',{signal});
  if(!response.ok||!response.body) throw new Error('Missing checkpoint '+id);
  // Some static hosts send Content-Encoding: gzip and fetch decodes it for us.
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes[0]!==0x1f || bytes[1]!==0x8b)return decodeClip(new TextDecoder().decode(bytes));
  const body=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  return decodeClip(await new Response(body).text());
}
