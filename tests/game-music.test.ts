import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('menu, descent room and combat have distinct stereo PCM loops',()=>{
  const tracks=['landing','descent','combat'].map(name=>readFileSync('public/audio/'+name+'.wav'));
  for(const buffer of tracks){
    assert.equal(buffer.toString('ascii',0,4),'RIFF');
    assert.equal(buffer.toString('ascii',8,12),'WAVE');
    assert.equal(buffer.readUInt16LE(20),1);
    assert.equal(buffer.readUInt16LE(22),2);
    assert.equal(buffer.readUInt32LE(24),24000);
    assert.equal(buffer.readUInt16LE(34),16);
    assert.equal(buffer.readUInt32LE(40),buffer.length-44);
    assert.ok(buffer.length>24000*4*10);
    assert.ok(buffer.subarray(44).some(byte=>byte!==0));
  }
  assert.ok(!tracks[0].equals(tracks[1]));
  assert.ok(!tracks[2].equals(tracks[0]) && !tracks[2].equals(tracks[1]));
});
