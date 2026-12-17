import test from 'node:test';
import assert from 'node:assert/strict';
import { CHIP_CUES, getSfxVolume, isSoundMuted, playAdaptationCue, playChipCue, setSfxVolume, setSoundMuted } from '../src/game/audio/soundFx.ts';

test('original chip cues are distinct, bounded, and contrast by pitch and duration',()=>{
  const names=['discThrow','discBank','discCatch','chargeReady','gateUnlock','shopBuy','shrineOffer','modPick'] as const;
  assert.equal(new Set(names.map(name=>CHIP_CUES[name][0][0])).size,names.length);
  for(const name of names) {
    const voices=CHIP_CUES[name] as readonly (readonly [number,number,number,OscillatorType,number,number?])[];
    assert.ok(voices.length<=3);
    assert.ok(voices.reduce((total,voice)=>total+voice[4],0)<=.15);
    assert.ok(voices.every(([from,to,duration,,gain,delay=0])=>from>=100&&to>=85&&duration+delay<.4&&gain>0));
  }
  assert.equal(CHIP_CUES.discThrow[0][0]<CHIP_CUES.discThrow[0][1],true);
  assert.equal(CHIP_CUES.discCatch[0][0]>CHIP_CUES.discCatch[0][1],true);
});

test('boss brace clamps down in three pulses; repulse drops abruptly with a stronger low body',()=>{
  assert.deepEqual(CHIP_CUES.bossBrace.slice(0,3).map(voice=>voice[0]),[196,165,139]);
  assert.equal(CHIP_CUES.bossBrace.slice(0,3).at(-1)?.[5],.28);
  assert.ok(CHIP_CUES.bossRepulse[0][0]>CHIP_CUES.bossRepulse[0][1]);
  assert.ok(CHIP_CUES.bossRepulse[0][4]>CHIP_CUES.bossBrace[0][4]);
  const weapons=['echoBell','bambooDart','fanShell','pikeThrust','clayPot','discThrow'] as const;
  assert.equal(new Set(weapons.map(name=>CHIP_CUES[name][0][0])).size,weapons.length);
});

test('SFX volume clamps safely and remains independent of master mute',()=>{
  try {
    setSfxVolume(-1); assert.equal(getSfxVolume(),0);
    setSfxVolume(1.4); assert.equal(getSfxVolume(),1);
    setSfxVolume(.46); setSoundMuted(true);
    assert.equal(isSoundMuted(),true);
    assert.equal(getSfxVolume(),.46);
    assert.doesNotThrow(()=>playChipCue('discThrow')); // SSR does not create an AudioContext.
  } finally { setSoundMuted(false); setSfxVolume(1); }
});


test('director adaptation is a quiet, low-register latch, not another reward chime',()=>{
  const voices=CHIP_CUES.adaptationShift;
  assert.equal(voices.length,2);
  const peak=voices.reduce((sum,voice)=>sum+voice[4],0);
  assert.ok(peak<=.032);
  assert.ok(voices.every(voice=>voice[1]<voice[0]&&voice[0]<280&&voice[2]+voice[5]<.26));
  assert.equal(voices.some(voice=>String(voice[3])==='square'),false);
  assert.notDeepEqual(voices,CHIP_CUES.gateUnlock);
  assert.notDeepEqual(voices,CHIP_CUES.modPick);
  try {
    setSoundMuted(true);
    assert.doesNotThrow(playAdaptationCue);
    setSoundMuted(false);
    setSfxVolume(0);
    assert.doesNotThrow(playAdaptationCue);
  } finally { setSoundMuted(false); setSfxVolume(1); }
});
