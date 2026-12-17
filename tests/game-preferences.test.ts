import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_GAME_PREFERENCES, decodeGamePreferences, motionPreferences } from '../src/crawler/gamePreferences.ts';

test('display preferences survive storage and ignore malformed values',()=>{
  const prefs={...DEFAULT_GAME_PREFERENCES,shake:35,contrast:true,flash:false,pauseOnBlur:false,toggleSprint:true};
  assert.deepEqual(decodeGamePreferences(JSON.stringify(prefs)),prefs);
  assert.deepEqual(decodeGamePreferences('{'),DEFAULT_GAME_PREFERENCES);
  assert.equal(decodeGamePreferences('{"shake":380,"flash":"yes"}').shake,100);
  assert.equal(decodeGamePreferences('{"shake":-2,"flash":"yes"}').flash,true);
});

test('reduced motion masks but never overwrites saved choices',()=>{
  const settings={...DEFAULT_GAME_PREFERENCES,shake:35};
  assert.deepEqual(motionPreferences(settings,true),{motion:false,flash:false,shakeScale:0,damageNumbers:true});
  assert.deepEqual(motionPreferences(settings,false),{motion:true,flash:true,shakeScale:.35,damageNumbers:true});
  assert.equal(motionPreferences({...settings,numbers:false},false).damageNumbers,false);
});
