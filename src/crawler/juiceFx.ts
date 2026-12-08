// Render-only juice glue (design/art/direction.md). Reads game state, never writes it, never touches sim rng.
// Effects live in a 400x224 art buffer drawn at x2 over the 800x448 logical canvas, so world units == logical px.
// Effects spawn in WORLD coordinates; draw() passes the camera as origin so they follow the world.
import { WIDTH, HEIGHT } from './planner.ts';
import { roomHeight, roomTop } from './strip.ts';
import type { Point } from './planner.ts';
import type { Game } from './simulation.ts';
import type { GameEvent } from './combat.ts';
import type { StripRun } from './strip.ts';
import { isHunter } from './content.ts';
import { tacticWeights } from './profile.ts';
import { createVfxLayer, PX, VFX } from './vfx/index.ts';
import type { VfxEffect } from './vfx/index.ts';
import { JUICE, FX_SCALE, createHitStop, createShake, damageNumbersAt, recoilOffset, reduceMotion, soundReady, vignetteAlpha, playerDamageCue } from './juice.ts';
import type { DamageNumber, Recoil } from './juice.ts';
import { playChipCue, playEchoFx, playHitFx, playWeaponCue } from '../game/audio/soundFx.ts';
import { armToll, playToll } from './toll.ts';
import type { TollHabit } from './toll.ts';
import { drawSprite } from './art.ts';
import { FX_PALETTE } from './vfx/pixelArt.ts';
import { weaponCharge } from './vfx/weaponCharge.ts';
import type { Weapon } from './content.ts';

type Ink = CanvasRenderingContext2D;
interface FxLike { kind:string; x:number; y:number }
const BOSS_TAGS=['keeper','matron','choir','floodSmith','sluiceRegent'];
const TOLL_HABITS:TollHabit[]=['close','far','dodge','sustain'];
const LONG_ACTIONS=['pulse','toll','charge'];
const SPARK_PALETTE=['#291914','#62301e','#a74d23','#ff8a2a','#ffe26b','#fff3a6','#ffffff'];
const DEATH_PALETTE=['#171c23','#303039','#51453d','#87735a','#c5a574','#ffe0a0'];

export function createJuice(settings:{motion:boolean;flash?:boolean;shakeScale?:number;damageNumbers?:boolean}) {
  const layer=createVfxLayer({artW:WIDTH/2,artH:HEIGHT/2,baseSeed:7001}); // own cosmetic seed counter
  const shake=createShake(), stop=createHitStop();
  const seen=new WeakSet<object>();
  const recoils=new Map<number|string,Recoil>();
  let numbers:DamageNumber[]=[], lastHitSound=-Infinity, lastShotSound=-Infinity;
  let lastPlayerDamage=-Infinity,lastDamageSound=-Infinity,lastDrop=-Infinity,bossAudioUntil=-Infinity,readyWeapon:Weapon|undefined;
  let runId=-1, hp=-1, dodging=false, perks=0, item:string|undefined, bossPhase='';
  let hunters:Point[]=[], ambient:{index:number;bubbles?:(VfxEffect|undefined)[];fog?:VfxEffect}|null=null;
  let tollIndex=-2, tollAt=-Infinity, hpFrac=1, cost=0, frames=0,lastEchoSound=-Infinity;
  armToll();

  const calm=()=>reduceMotion()||!settings.motion||(typeof document!=='undefined'&&document.hidden);
  function spawn<F extends (o:any)=>VfxEffect>(factory:F,o:NonNullable<Parameters<F>[0]>,follow?:()=>Point):ReturnType<F>|undefined { // eslint-disable-line @typescript-eslint/no-explicit-any
    if(layer.count>=JUICE.liveCap) return undefined;
    return layer.spawn(factory,o,follow) as ReturnType<F>;
  }
  const stopAmbient=()=>{ ambient?.bubbles?.forEach(b=>b?.stop?.()); ambient?.fog?.stop?.(); ambient=null; };

  return {
    /** Diff this frame against the last one and spawn effects. `fx` is the renderer's own fx list (pickup trigger). */
    frame(game:Game, run:StripRun|undefined, events:GameEvent[], fx:readonly FxLike[], camera:Point, here:{index:number;top?:number;gateOpen?:boolean;landmark?:string;plan:{h?:number;counters:string[];quirk?:'dark'|'lowTide'|'echo'}}|undefined, dt:number) {
      const t0=performance.now(), now=t0, p=game.player;
      if(game.runId!==runId) { runId=game.runId; hp=p.hp; dodging=false; perks=-1; item=undefined; bossPhase=''; hunters=[]; layer.clear(); ambient=null; tollIndex=-2; recoils.clear(); numbers=[]; lastHitSound=-Infinity; lastShotSound=-Infinity; lastEchoSound=-Infinity; lastPlayerDamage=-Infinity; readyWeapon=undefined; lastDamageSound=-Infinity; lastDrop=-Infinity; bossAudioUntil=-Infinity; }
      const off=calm(),live=!!run&&!!game.liveKit&&!run.options.experiment;
      if(off&&live) layer.clear();
      const showNumbers=settings.damageNumbers!==false&&(!off||settings.damageNumbers===true);
      numbers=showNumbers?damageNumbersAt(numbers,now):[];
      if(showNumbers) for(const ev of events) if(ev.type==='hit'&&ev.amount!==undefined)
        numbers=damageNumbersAt(numbers,now,{x:ev.x,y:ev.y+FX_SCALE.bodyY-12,amount:ev.amount});
      for(const [id,recoil] of recoils) if(off||now-recoil.born>=JUICE.recoilMs) recoils.delete(id);
      const weapon=p.build?.weapon;
      const ready=live&&weapon&&game.choreographedKit&&weaponCharge({weapon,tick:game.tick,releaseTick:p.attackReleaseTick,
        charge:p.charge,spin:p.spin,held:game.inputLatch.fire,renewed:game.renewedKit,
        channelBeam:!!p.build?.mods?.includes('channelBeam'),active:game.status==='playing'&&p.dodgeTime<=0})?.stage==='ready' ? weapon : undefined;
      if(live) for(const ev of events) {
        if(ev.type==='bossBrace') {
          const seconds=ev.amount!==undefined&&ev.amount>0&&ev.amount<=2?ev.amount:undefined;
          playChipCue('bossBrace',seconds);
          bossAudioUntil=now+1000*(seconds??.76);
        } else if(ev.type==='bossRepulse') { playChipCue('bossRepulse'); bossAudioUntil=now+275; }
      }
      const bossPriority=live&&(game.boss?.repulse?.phase==='brace'||now<bossAudioUntil);
      if(ready&&ready!==readyWeapon&&!bossPriority) playChipCue('chargeReady');
      readyWeapon=ready;
      for(const ev of events) {
        if(!bossPriority&&game.liveKit&&here?.plan.quirk==='echo'&&(ev.type==='wave'||ev.type==='shot')&&soundReady(lastEchoSound,now,JUICE.shotSoundGapMs)) {
          playEchoFx(); lastEchoSound=now;
        }
        if(ev.type==='hit'&&!bossPriority&&soundReady(lastHitSound,now,live?90:JUICE.hitSoundGapMs)) {
          if(live) playChipCue((ev.amount??0)>=30?'heavyImpact':'enemyImpact');
          else playHitFx((ev.amount??0)>=30?'crit':'hit');
          lastHitSound=now;
        } else if(ev.type==='death'&&!bossPriority&&soundReady(lastDrop,now,105)) {
          if(live) playChipCue('enemyDrop'); else playHitFx('kill');
          lastDrop=now;
        }
        else if(ev.type==='playerHit') {
          if(soundReady(lastDamageSound,now,150)) { if(live) playChipCue('playerImpact'); else playHitFx('playerHit'); lastDamageSound=now; }
          if(live) lastPlayerDamage=now;
        } else if(live && !bossPriority && ev.type==='discThrow') playChipCue('discThrow');
        else if(live && !bossPriority && ev.type==='discBank') playChipCue('discBank');
        else if(live && !bossPriority && ev.type==='discCatch') playChipCue('discCatch');
        else if(live && !bossPriority && (ev.type==='reflect'||ev.type==='block')) playChipCue('guard');
        else if(ev.type==='shot'&&!bossPriority&&soundReady(lastShotSound,now,JUICE.shotSoundGapMs)) {
          if(ev.tag==='player' && game.hookDiskKit && weapon==='chakram') continue; // throw cue, not a generic bullet
          if(live && ev.tag==='enemy') { if(Math.hypot(ev.x-p.x,ev.y-p.y)<240) playChipCue('enemyShot'); }
          else if(live && ev.tag==='player' && weapon) playWeaponCue(weapon);
          else playHitFx('shot');
          lastShotSound=now;
        }
      }
      if(p.dodgeTime>0&&!dodging&&!bossPriority) playHitFx('dodge');
      const build=p.build, perkCount=build?Object.values(build.perks).reduce((a,b)=>a+b,0):0;
      if(!off) {
        for(const ev of events) {
          if(ev.type==='hit') {
            const shot=game.projectiles.filter(s=>s.owner==='player').sort((a,b)=>Math.hypot(a.x-ev.x,a.y-ev.y)-Math.hypot(b.x-ev.x,b.y-ev.y))[0];
            const nearShot=shot&&Math.hypot(shot.x-ev.x,shot.y-ev.y)<40 ? shot : undefined;
            const angle=nearShot ? Math.atan2(nearShot.vy,nearShot.vx) : Math.atan2(ev.y-p.y,ev.x-p.x);
            const boss=BOSS_TAGS.includes(ev.tag??'');
            spawn(PX((ev.amount??0)>=30||nearShot?.bounced?'critHit':'hitSpark'),{x:ev.x,y:ev.y+FX_SCALE.bodyY,aim:angle,height:0,scale:0.35,light:0.3,palette:SPARK_PALETTE});
            if(boss||hunters.some(h=>Math.hypot(h.x-ev.x,h.y-ev.y)<24)) {
              if(live) spawn(PX('bluntHit'),{x:ev.x,y:ev.y+FX_SCALE.bodyY,scale:0.4,light:0.15,palette:FX_PALETTE.gold});
              else spawn(VFX.impact,{x:ev.x,y:ev.y+(boss?FX_SCALE.bossBodyY:FX_SCALE.bodyY),angle,size:FX_SCALE.impactElite});
            }
            const force=live ? boss?6:(ev.amount??0)>=30?11:8 : JUICE.recoilPx;
            const recoil={dx:Math.cos(angle)*force,dy:Math.sin(angle)*force,born:now};
            if(boss&&game.boss) recoils.set(game.boss.id,recoil);
            else {
              let nearest:Game['enemies'][number]|undefined, distance=30;
              for(const enemy of game.enemies) {
                if(ev.tag && live && ev.tag!==enemy.kind) continue;
                const d=Math.hypot(enemy.x-ev.x,enemy.y-ev.y);
                if(d<=distance) { nearest=enemy; distance=d; }
              }
              if(nearest) recoils.set(nearest.id,recoil);
            }
          }
          else if(ev.type==='playerHit') shake.trigger(live?JUICE.playerImpact:JUICE.shakeHit,now);
          else if(ev.type==='death') {
            // shatterDeath is 172x96 with a 1.4s freeze lead-in and a 3.3s lifetime; use the compact 112x92 poof.
            spawn(PX('poof'),{x:ev.x,y:ev.y,scale:0.45,light:0.18,palette:DEATH_PALETTE,stars:['#ff8a2a','#ffe26b','#fff3a6']});
            if(live&&BOSS_TAGS.includes(ev.tag??'')) spawn(PX(ev.tag==='matron'?'splash':ev.tag==='keeper'?'groundSlam':'critHit'),
              {x:ev.x,y:ev.y,scale:0.8,light:0.2,palette:ev.tag==='matron'?FX_PALETTE.mint:FX_PALETTE.gold});
            if(hunters.some(h=>Math.hypot(h.x-ev.x,h.y-ev.y)<24)||BOSS_TAGS.includes(ev.tag??'')) stop.trigger(now);
          }
          else if(ev.type==='item' && ev.tag==='tideWard') {
            if(live) spawn(PX('divineShield'),{x:p.x,y:p.y+8,scale:0.6,light:0.15,palette:FX_PALETTE.mint,lifetime:1.2},()=>({x:game.player.x,y:game.player.y}));
            else spawn(VFX.shield,{x:p.x,y:p.y,radius:FX_SCALE.shield});
          }
          else if(live&&ev.type==='item') {
            const name=ev.tag==='tideDraught'?'heal':ev.tag==='smokeLantern'?'smokeBomb':ev.tag==='pearlMagnet'?'whirlpool':ev.tag==='drowningBell'?'groundSlam':ev.tag==='cursedPearl'?'rage':ev.tag==='lanternFish'?'collectBurst':ev.tag==='blinkShell'?'splash':'shieldBlock';
            spawn(PX(name),{x:p.x,y:p.y+8,scale:0.55,light:0.15,palette:FX_PALETTE.mint,lifetime:name==='rage'?2.7:0.8});
          }
          else if(live&&ev.type==='clear') spawn(PX('levelUp'),{x:ev.x,y:ev.y,scale:0.5,light:0.12,palette:FX_PALETTE.gold,text:'CLEAR'});
        }
        for(const f of fx) if(f.kind==='pickup' && !seen.has(f)) {
          seen.add(f);
          if(live) spawn(PX('collectBurst'),{x:f.x,y:f.y+8,scale:0.55,light:0.15,palette:FX_PALETTE.mint},()=>({x:game.player.x,y:game.player.y}));
          else spawn(VFX.sparkle,{x:f.x,y:f.y+FX_SCALE.bodyY,size:FX_SCALE.sparkle},()=>({x:game.player.x,y:game.player.y}));
        }
        if(p.dodgeTime>0 && !dodging) spawn(VFX.dash,{kind:'dash',x:p.x,y:p.y+10,facing:Math.atan2(p.dodgeY,p.dodgeX),distance:26,time:0.12});
        if(hp>=0 && p.hp>hp+0.01) {
          if(live) { if(!events.some(ev=>ev.type==='item'&&ev.tag==='tideDraught')) spawn(PX('heal'),{x:p.x,y:p.y+10,scale:0.55,light:0.15,palette:FX_PALETTE.mint},()=>({x:game.player.x,y:game.player.y})); }
          else spawn(VFX.heal,{kind:'heal',x:p.x,y:p.y+10,count:10},()=>({x:game.player.x,y:game.player.y}));
        }
        if(perks>=0 && (perkCount>perks||(build?.item&&build.item!==item))) {
          if(live) spawn(PX('collectBurst'),{x:p.x,y:p.y+10,scale:0.65,light:0.15,palette:FX_PALETTE.gold},()=>({x:game.player.x,y:game.player.y}));
          else spawn(VFX.powerUp,{x:p.x,y:p.y+10,size:0.8},()=>({x:game.player.x,y:game.player.y}));
        }
        const boss=game.boss;
        if(boss&&boss.hp>0) {
          if(boss.phase==='active'&&bossPhase!=='active'&&LONG_ACTIONS.includes(boss.action)) shake.trigger(JUICE.shakeBig,now);
          if(bossPhase==='active'&&boss.phase==='recover') stop.trigger(now);
        }
      }
      // Snapshots are taken even when calm, so effects do not burst when motion is switched back on.
      hp=p.hp; hpFrac=p.maxHp>0?p.hp/p.maxHp:1; dodging=p.dodgeTime>0; perks=perkCount; item=build?.item??undefined;
      bossPhase=game.boss&&game.boss.hp>0?game.boss.phase:'';
      hunters=game.enemies.filter(e=>isHunter(e.affix)).map(e=>({x:e.x,y:e.y}));

      // Legacy study cue only. Live gate crossing has no screen burst, shake or entrance sting.
      const fight=!!run&&!!here&&here.gateOpen!==undefined&&!here.landmark;
      if(!live && fight && here.index!==tollIndex) {
        tollIndex=here.index;
        if(game.profile.rooms>=2 && build) {
          const w=tacticWeights(game.profile,build);
          const habit=TOLL_HABITS.slice().sort((a,b)=>w[b]-w[a])[0]!;
          if(!off) { tollAt=now; shake.trigger(JUICE.shakeBig,now); }
          playToll(habit);
        }
      }
      // Ambient bubbles + fog per fight room.
      if(!fight||off||live) { if(ambient) stopAmbient(); }
      else if(ambient?.index!==here.index) {
        stopAmbient();
        // one bubble effect per side water channel (art.ts water()); no floor wash
        const top=roomTop(here),h=roomHeight(here);
        const chan=(x:number)=>spawn(VFX.bubbles,{area:{x,y:top+40,w:68,h:h-40},ground:top+h-4,density:0.08,vents:[x+34],tint:false,caustics:false,surface:false});
        ambient={index:here.index,bubbles:[chan(27),chan(705)],
          fog:spawn(VFX.fog,{area:{x:0,y:top+h*0.7,w:WIDTH,h:h*0.3},density:0.12,layers:1})};
      }
      layer.update(Math.min(0.1,Math.max(0,dt)));
      cost+=performance.now()-t0;
    },
    /** True while a hit-stop window freezes the flash on elites and bosses. */
    holdFlash():boolean { return !calm()&&stop.active(performance.now()); },
    /** A visual offset only: entity coordinates and collision shapes never move. */
    recoilFor(id:number|string):Point { return calm()?{x:0,y:0}:recoilOffset(recoils.get(id),performance.now()); },
    /** Shake offset in logical px, to add to the world translate. */
    shakeOffset():Point {
      const now=performance.now(), a=calm()?0:shake.amplitude(now)*(settings.shakeScale??1);
      return a>0 ? {x:Math.round(Math.sin(now*0.09)*a),y:Math.round(Math.cos(now*0.113)*a*0.6)} : {x:0,y:0};
    },
    /** Draw effects, toll ring and low-hp vignette in logical coordinates, above the world and below the HUD. */
    draw(c:Ink, offset:Point, camera:Point={x:0,y:0}) {
      const t0=performance.now();
      c.save(); c.translate(offset.x,offset.y);
      if(layer.count>0) layer.draw(c,0,0,2,camera);
      const still=calm();
      if(settings.damageNumbers!==false&&(!still||settings.damageNumbers===true)) for(const number of numbers) {
        const progress=(t0-number.born)/JUICE.damageMs;
        if(progress<0||progress>=1) continue;
        const x=Math.round(number.x-camera.x), y=Math.round(number.y-camera.y-(still?0:progress*18));
        c.globalAlpha=still?1:1-progress; c.font=`bold ${number.crit?15:12}px monospace`; c.textAlign='center'; c.textBaseline='middle';
        c.fillStyle='#12151b'; c.fillText(number.text,x+1,y+1);
        c.fillStyle=number.crit?'#ffe26b':'#ffffff'; c.fillText(number.text,x,y);
      }
      c.globalAlpha=1;
      const ring=Math.floor((t0-tollAt)/(1000/12));
      if(ring>=0&&ring<6) drawSprite(c,'fx-bell-toll','play',ring,WIDTH/2,40,{scale:FX_SCALE.toll});
      c.restore();
      const impact=playerDamageCue(t0-lastPlayerDamage,still||settings.flash===false);
      if(impact>0) {
        const g=c.createRadialGradient(WIDTH/2,HEIGHT/2,130,WIDTH/2,HEIGHT/2,445);
        g.addColorStop(0,'transparent'); g.addColorStop(.57,'#9127311a'); g.addColorStop(1,'#f5494f');
        c.save(); c.globalAlpha=impact; c.fillStyle=g; c.fillRect(0,0,WIDTH,HEIGHT); c.restore();
      }
      const alpha=still?0:vignetteAlpha(hpFrac,t0/1000);
      if(alpha>0) {
        const g=c.createRadialGradient(WIDTH/2,HEIGHT/2,100,WIDTH/2,HEIGHT/2,450);
        g.addColorStop(0,'transparent'); g.addColorStop(1,JUICE.vignette.color);
        c.save(); c.globalAlpha=alpha; c.fillStyle=g; c.fillRect(0,0,WIDTH,HEIGHT); c.restore();
      }
      cost+=performance.now()-t0;
      if(++frames%300===0) {
        if(import.meta.env?.DEV) console.debug(`[juice] ${(cost/300).toFixed(3)} ms/frame, ${layer.count} live fx`);
        cost=0;
      }
    },
    dispose() { layer.clear(); ambient=null; recoils.clear(); numbers=[]; },
  };
}
