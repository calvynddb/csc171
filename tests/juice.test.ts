import test from 'node:test';
import assert from 'node:assert/strict';
import { JUICE, createHitStop, createShake, damageNumbersAt, recoilOffset, soundReady, vignetteAlpha, playerDamageCue, hurtPose } from '../src/crawler/juice.ts';
import type { DamageNumber } from '../src/crawler/juice.ts';
import { TOLL_MASTER, tollVoice } from '../src/crawler/toll.ts';
import { createGame, spawnEnemy, stateHash } from '../src/crawler/simulation.ts';
import { damageEnemy } from '../src/crawler/combat.ts';
import { createJuice } from '../src/crawler/juiceFx.ts';
import { PX } from '../src/crawler/vfx/index.ts';

test('shake decays linearly, caps at 8px, ignores retriggers within 80ms', () => {
  const s=createShake();
  assert.equal(s.amplitude(0),0);
  assert.ok(s.trigger(JUICE.shakeHit,1000));
  assert.equal(s.amplitude(1000),4);
  assert.equal(s.amplitude(1075),2);
  assert.equal(s.amplitude(1150),0);
  assert.equal(s.trigger(JUICE.shakeBig,1050),false);
  assert.ok(s.trigger({px:50,ms:100},1100));
  assert.equal(s.amplitude(1100),JUICE.shakeMax);
});

test('damage edge cue fades without pulsing and flinch leans away from impact', () => {
  assert.equal(playerDamageCue(-1,false),0);
  assert.ok(playerDamageCue(0,false)>playerDamageCue(100,false));
  assert.ok(playerDamageCue(75,true)>0 && playerDamageCue(75,true)<playerDamageCue(75,false));
  assert.equal(playerDamageCue(240,false),0);
  assert.equal(hurtPose({x:0,y:0}).squash,1);
  assert.ok(hurtPose({x:8,y:0}).shear<0);
  assert.ok(hurtPose({x:-8,y:0}).shear>0);
  assert.ok(hurtPose({x:8,y:0}).squash<1);
});

test('hit-stop lasts 50ms and fires at most once per 400ms', () => {
  const h=createHitStop();
  assert.ok(h.trigger(0));
  assert.ok(h.active(49)); assert.ok(!h.active(50));
  assert.equal(h.trigger(399),false);
  assert.ok(h.trigger(400));
});

test('vignette alpha: zero at 35% hp or above, ramps to 0.45, pulses within 0.08', () => {
  assert.equal(vignetteAlpha(0.35,0),0);
  assert.equal(vignetteAlpha(1,0.3),0);
  for(let t=0;t<2;t+=0.05) {
    const a=vignetteAlpha(0,t); assert.ok(a>=0.45-0.08-1e-9&&a<=0.45+0.08+1e-9);
    assert.ok(vignetteAlpha(0.2,t)<=1);
  }
  assert.ok(Math.abs(vignetteAlpha(0.175,0)-0.225)<1e-9);
});

test('toll voices: close low, far high, dodge detuned pair, sustain drone, gain safe', () => {
  assert.equal(tollVoice('close').partials[0]!.freq,110);
  assert.equal(tollVoice('far').partials[0]!.freq,330);
  const [a,b]=tollVoice('dodge').partials; assert.ok(b!.freq!==a!.freq&&Math.abs(b!.freq-a!.freq)<10);
  assert.ok(tollVoice('sustain').drone&&tollVoice('sustain').seconds>tollVoice('close').seconds);
  assert.ok(TOLL_MASTER<=0.2);
});

test('recoil kicks three pixels then eases to zero after 120ms', () => {
  const recoil={dx:3,dy:-2,born:1000};
  assert.deepEqual(recoilOffset(undefined,1000),{x:0,y:0});
  assert.deepEqual(recoilOffset(recoil,999),{x:0,y:0});
  assert.deepEqual(recoilOffset(recoil,1000),{x:3,y:-2});
  assert.deepEqual(recoilOffset(recoil,1060),{x:0.75,y:-0.5});
  assert.deepEqual(recoilOffset(recoil,1120),{x:0,y:0});
  assert.deepEqual(recoilOffset(recoil,2000),{x:0,y:0});
});

test('damage numbers round applied amounts, skip sub-one hits, expire at 600ms and cap at 24', () => {
  const first=damageNumbersAt([],1000,{x:12,y:30,amount:29.6});
  assert.deepEqual(first,[{x:12,y:30,text:'30',born:1000,crit:false}]);
  assert.equal(damageNumbersAt(first,1001,{x:0,y:0,amount:0.9}).length,1);
  assert.equal(damageNumbersAt(first,1599).length,1);
  assert.deepEqual(damageNumbersAt(first,1600),[]);
  assert.equal(damageNumbersAt(first,1001,{x:0,y:0,amount:30})[1]!.crit,true);
  let numbers:DamageNumber[]=[];
  for(let i=0;i<30;i++) numbers=damageNumbersAt(numbers,1000+i,{x:i,y:0,amount:i+1});
  assert.equal(numbers.length,24);
  assert.equal(numbers[0]!.x,6);
  assert.equal(numbers.at(-1)!.x,29);
  assert.equal(first.length,1); // input snapshots stay untouched
});

test('sound limiter admits one hit per 40ms and one shot per 60ms', () => {
  assert.ok(soundReady(-Infinity,0,JUICE.hitSoundGapMs));
  for(let now=1000;now<1040;now++) assert.equal(soundReady(1000,now,JUICE.hitSoundGapMs),false);
  assert.ok(soundReady(1000,1040,JUICE.hitSoundGapMs));
  assert.equal(soundReady(1000,1059,JUICE.shotSoundGapMs),false);
  assert.ok(soundReady(1000,1060,JUICE.shotSoundGapMs));
  assert.equal(soundReady(1000,999,JUICE.hitSoundGapMs),false);
});

test('hit amount reports applied damage and leaves the historical state hash intact', () => {
  const game=createGame(171), enemy=spawnEnemy(game,{kind:'warden',affix:null,x:100,y:200});
  enemy.hp=7;
  damageEnemy(game,enemy,50,null);
  const hit=game.events.find(ev=>ev.type==='hit')!;
  assert.equal(hit.amount,7);
  assert.equal(enemy.hp,0);
  const withAmount=stateHash(game);
  assert.equal(hit.amount,7); // hashing must not mutate the event
  delete hit.amount;
  assert.equal(stateHash(game),withAmount);
});

test('juice hit, death and recoil never read simulation RNG or change game state', () => {
  const game=createGame(171), enemy=spawnEnemy(game,{kind:'warden',affix:null,x:100,y:200});
  game.events=[{type:'hit',x:100,y:200,tag:'warden',amount:32},{type:'death',x:100,y:200,tag:'warden'}];
  const before=JSON.stringify(game), hash=stateHash(game), rng=game.combatRng;
  Object.defineProperty(game,'combatRng',{configurable:true,get:()=>assert.fail('juice read the simulation RNG')});
  const juice=createJuice({motion:true});
  try {
    juice.frame(game,undefined,game.events,[],{x:0,y:0},undefined,1/60);
    assert.ok(Math.hypot(juice.recoilFor(enemy.id).x,juice.recoilFor(enemy.id).y)<=JUICE.recoilPx);
  } finally {
    juice.dispose();
    Object.defineProperty(game,'combatRng',{configurable:true,writable:true,value:rng});
  }
  assert.equal(JSON.stringify(game),before);
  assert.equal(stateHash(game),hash);
});

test('pixelfx adapter centers compact effects at world pixels and follows the camera', () => {
  const makeFrame=(ox=0,oy=0)=>({w:200,h:140,ox,oy,color:new Uint32Array(200*140),light:new Uint32Array(200*140)});
  const effect=PX('hitSpark')({x:240,y:220,aim:0,height:0,scale:0.35,seed:1});
  const still=makeFrame(), scrolled=makeFrame(40,80);
  effect.draw(still,'front'); effect.draw(scrolled,'front');
  assert.ok(still.color[110*200+120]);
  assert.ok(scrolled.color[30*200+80]);
  for(let y=0;y<60;y++) for(let x=0;x<160;x++) assert.equal(scrolled.color[y*200+x],still.color[(y+80)*200+x+40]);
  const native=makeFrame();
  PX('hitSpark')({x:240,y:220,aim:0,height:0,seed:1}).draw(native,'front');
  assert.ok(native.color.filter(c=>c!==0).length>still.color.filter(c=>c!==0).length*3);
});

test('pixelfx directional hit rays stay visible for every shot direction', () => {
  const w=240, h=240, cx=120, cy=120;
  for(const aim of [0,Math.PI/4,Math.PI/2,Math.PI,Math.PI*1.5]) {
    const frame={w,h,ox:0,oy:0,color:new Uint32Array(w*h),light:new Uint32Array(w*h)};
    PX('hitSpark')({x:cx*2,y:cy*2,height:0,aim,seed:1}).draw(frame,'front');
    // The forward ray reaches beyond 28 native pixels; the old default-aim bounds clipped it at 16 downward.
    let farthest=0;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) if(frame.color[y*w+x]) {
      const dx=x-cx, dy=y-cy, forward=dx*Math.cos(aim)+dy*Math.sin(aim), across=Math.abs(-dx*Math.sin(aim)+dy*Math.cos(aim));
      if(across<=4) farthest=Math.max(farthest,forward);
    }
    assert.ok(farthest>=28,`aim ${aim}: forward ray only reached ${farthest}px`);
  }
});
