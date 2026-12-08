import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { LICENSED_SCORE, LicensedPlayer, licensedCue, loops, trackUrl } from '../src/game/audio/licensedScore.ts';
import type { CueClock, LicensedCue } from '../src/game/audio/licensedScore.ts';

test('licensed loop map leaves one short victory stinger in the existing score',()=>{
  const clock:CueClock={changedAt:0};
  for (const cue of ['title','lobby','shrine','boss','death'] as const) assert.equal(licensedCue(cue,1,0,clock), cue);
  assert.equal(licensedCue('victory',1,0,clock),undefined);
  assert.equal(loops('death'),false);
  for (const key of Object.keys(LICENSED_SCORE) as LicensedCue[]) {
    if (key !== 'death') assert.equal(loops(key),true);
    assert.match(trackUrl(key),/^\/audio\/score\/[a-z-]+\.ogg$/);
  }
});

test('combat score settles in, holds through short clears, and never restarts on a room seam',()=>{
  const clock:CueClock={changedAt:0};
  assert.equal(licensedCue('cistern',.43,0,clock),'tension');
  assert.equal(licensedCue('cistern',1,1,clock),'tension');
  assert.equal(licensedCue('cistern',.43,2,clock),'tension','one short skirmish does not start the battle track');
  assert.equal(licensedCue('boiler',1,4,clock),'tension');
  assert.equal(licensedCue('boiler',1,4.4,clock),'combat');
  assert.equal(licensedCue('archive',.43,5,clock),'combat');
  assert.equal(licensedCue('archive',1,5.4,clock),'combat');
  assert.equal(licensedCue('archive',.43,6,clock),'combat');
  assert.equal(licensedCue('archive',.43,7,clock),'tension');
  assert.equal(licensedCue('boss',1,19,clock),'boss');
  assert.equal(licensedCue('crypt',1,20,clock),'combat','entering an already-live fight does not preview the dungeon bed');
  assert.equal(licensedCue('lobby',.72,21,clock),'lobby');
  assert.equal(licensedCue('crypt',.43,22,clock),'tension','a quiet entry after the lobby takes the dungeon bed');
});

test('rapid scene switches ignore stale decodes and release a half-faded track without a jump',async(t)=>{
  const pending=new Map<string,(value:Response)=>void>();
  t.mock.method(globalThis,'fetch',(url:string)=>new Promise<Response>(resolve=>pending.set(url,resolve)));
  const entries:{duration?:number;start?:number;stop?:number;events:[string,number,number][]}[]=[];
  const gain=() => {
    const events:[string,number,number][]=[];
    return {connect(){},disconnect(){},events,gain:{value:0,
      cancelScheduledValues(time:number){events.push(['cancel',0,time]);},
      setValueAtTime(value:number,time:number){events.push(['set',value,time]);},
      linearRampToValueAtTime(value:number,time:number){events.push(['ramp',value,time]);},
    }};
  };
  const context={
    currentTime:0,
    async decodeAudioData(buf:ArrayBuffer){return {sampleRate:1,length:1,numberOfChannels:0,duration:new Uint8Array(buf)[0]};},
    createGain:gain,
    createBufferSource(){
      const entry:typeof entries[number]={events:[]}; entries.push(entry);
      return {buffer:{duration:0},connect(node:ReturnType<typeof gain>){entry.events=node.events;},disconnect(){},
        start(now:number){entry.start=now;entry.duration=this.buffer.duration;},stop(now:number){entry.stop=now;}};
    },
  };
  let desired:LicensedCue|undefined='lobby',paused=false;
  const pump=()=>player.update(desired,paused,.6);
  const player=new LicensedPlayer(context as unknown as AudioContext,gain() as unknown as AudioNode,pump);
  async function decode(cue:LicensedCue,duration:number){
    const onDone=pending.get(trackUrl(cue)); assert.ok(onDone,cue);
    pending.delete(trackUrl(cue));
    onDone(new Response(Uint8Array.of(duration)));
    await new Promise(resolve=>setImmediate(resolve));
  }
  pump();await decode('lobby',60);
  assert.equal(entries.length,1);
  assert.deepEqual(entries[0].events.at(-1),['ramp',.6,.312]);
  context.currentTime=.14; desired='shrine';pump();
  const held=entries[0].events.at(-2);
  assert.equal(held?.[0],'set');
  assert.ok(held![1]>.2&&held![1]<.4);
  assert.equal(entries[0].events.at(-1)?.[1],0);
  assert.ok(entries[0].stop!<.50);
  context.currentTime=.21; desired='boss';pump();
  await decode('shrine',61);
  assert.equal(entries.length,1,'a late shrine decode cannot start in the boss room');
  await decode('boss',62);
  assert.equal(entries.at(-1)?.duration,62);
  context.currentTime=.66;paused=true;pump();
  assert.ok(entries[1].stop!<.88,'pause fades and stops the live source');
  await decode('tension',63); assert.equal(entries.length,2,'preload completion during pause stays quiet');
  context.currentTime=1;paused=false;pump();
  assert.equal(entries.at(-1)?.duration,62);
  context.currentTime=1.4;desired='tension';pump();
  assert.equal(entries.at(-1)?.duration,63);
  assert.equal(entries[2].events.at(-1)?.[2],1.92);
  assert.equal(entries.at(-1)?.events.at(-1)?.[1],.6);
});

test('packaged assets are complete Vorbis files, not preview clips or a remote dependency',async()=>{
  const expected={title:106.67,lobby:107.66,tension:71.78,combat:137.14,shrine:86.29,boss:80,death:30};
  let bytes=0;
  for (const [cue,filename] of Object.entries(LICENSED_SCORE)) {
    const data=await readFile(new URL(`../public/audio/score/${filename}.ogg`,import.meta.url));
    const ident=data.indexOf(Buffer.from([1,118,111,114,98,105,115]));
    const page=data.lastIndexOf('OggS');
    assert.ok(ident>0 && page>ident);
    const rate=data.readUInt32LE(ident+12);
    const end=Number(data.readBigUInt64LE(page+6))/rate;
    assert.ok(Math.abs(end-expected[cue as LicensedCue])<.015,`${cue} ${end}s`);
    bytes+=data.length;
  }
  assert.ok(bytes<7_500_000,`score bytes ${bytes}`);
});
