import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {stepStrip} from '../src/crawler/strip.ts';
import {decodeClip} from '../src/crawler/simulationClip.ts';

const dir='public/simulations';
const files=fs.readdirSync(dir).filter(file=>file.endsWith('.gz'));
test('every bundled research checkpoint replays to its captured combat state',()=>{
  assert.equal(files.length,48);
  for(const file of files) {
    const {run,inputs,end}=decodeClip(gunzipSync(fs.readFileSync(dir+'/'+file)).toString());
    for(const input of inputs)stepStrip(run,input);
    const g=run.game,p=g.player;
    assert.deepEqual([g.tick,p.x,p.y,p.hp,g.status,g.enemies.map(e=>[e.id,e.x,e.y,e.hp])],end,file);
  }
});
