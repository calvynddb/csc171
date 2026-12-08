import test from 'node:test';
import assert from 'node:assert/strict';
import { CUES, scoreCueFor } from '../src/game/audio/scoreData.ts';
import { ROOM_THEME_CUES } from '../src/game/audio/roomScores.ts';
import { getMusicVolume, setMusicVolume } from '../src/game/audio/music.ts';

test('all fourteen cues have playable note patterns ending in their declared duration',()=>{
  assert.equal(Object.keys(CUES).length,14);
  for(const [name,cue] of Object.entries(CUES)) {
    assert.ok(cue.bpm>=50&&cue.bpm<=156,`tempo ${name}`);
    assert.ok(cue.steps.some(notes=>notes.some(n=>n.voice==='lead')),name);
    assert.ok(cue.steps.some(notes=>notes.some(n=>n.voice==='bass')),name);
    for(const [step,notes] of cue.steps.entries()) for(const note of notes) {
      assert.equal(note.at,step);
      assert.ok(note.at+note.steps<=cue.steps.length,`clipped ${name}`);
    }
  }
  assert.deepEqual(Object.entries(CUES).filter(([,cue])=>cue.oneShot).map(([name])=>name),['victory','death']);
  assert.deepEqual(CUES.title.steps.flat().filter(note=>note.voice==='lead').slice(0,5).map(note=>note.note),[62,69,70,65,64]);
});
test('each room has its own long suite with contrasting phrases and a resolved turnaround',()=>{
  const sounds=new Set<string>();
  for(const theme of ROOM_THEME_CUES) {
    const cue=CUES[theme];
    const duration=cue.steps.length*15/cue.bpm;
    assert.ok(duration>=35&&duration<=65,theme);
    assert.equal(cue.steps.length,24*16);
    const first=cue.steps.flat().find(note=>note.voice==='lead');
    const last=cue.steps.flat().findLast(note=>note.voice==='lead');
    assert.equal(first?.note,last?.note,theme);
    const bars=Array.from({length:24},(_,i)=>JSON.stringify(cue.steps.slice(i*16,(i+1)*16).flat().map(({note,at,steps,voice})=>[at%16,note,steps,voice])));
    assert.ok(new Set(bars).size>=18,theme);
    sounds.add(bars.slice(0,4).join('|'));
    assert.equal(scoreCueFor({inRun:true,roomTheme:theme,gateOpen:false}),theme);
    assert.equal(scoreCueFor({inRun:true,roomTheme:theme,gateOpen:true}),theme);
  }
  assert.equal(sounds.size,6);
});
test('music scene switches by fight state and prioritizes final cues',()=>{
  assert.equal(scoreCueFor({inRun:false}),'lobby');
  assert.equal(scoreCueFor({inRun:true,gateOpen:true}),'explore');
  assert.equal(scoreCueFor({inRun:true,gateOpen:false}),'combat');
  assert.equal(scoreCueFor({inRun:true,landmark:'shrine',gateOpen:true}),'shrine');
  assert.equal(scoreCueFor({inRun:true,landmark:'bell',activeBoss:true}),'boss');
  assert.equal(scoreCueFor({inRun:true,landmark:'bell',victory:true}),'victory');
  assert.equal(scoreCueFor({inRun:true,activeBoss:true,dead:true}),'death');
});
test('music volume clamps without affecting other audio or requiring browser APIs',()=>{
  const previous=getMusicVolume();
  try {
    setMusicVolume(-1); assert.equal(getMusicVolume(),0);
    setMusicVolume(1.2); assert.equal(getMusicVolume(),1);
    setMusicVolume(NaN); assert.equal(getMusicVolume(),1);
  } finally { setMusicVolume(previous); }
});

