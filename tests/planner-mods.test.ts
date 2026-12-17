import test from 'node:test';
import assert from 'node:assert/strict';
import { modPrior } from '../src/crawler/mods.ts';
import { WEAPONS } from '../src/crawler/content.ts';
import type { Build } from '../src/crawler/content.ts';

const build = (mods?:Build['mods']):Build => ({weapon:'reed',perks:{},item:null,maxHp:100,...(mods ? {mods} : {})});

test('without mods the prior is the weapon prior, unchanged', () => {
  for (const tactic of ['close','far','sustain','bank'] as const) assert.equal(modPrior(build(),tactic),WEAPONS.reed.prior[tactic] ?? 0);
  assert.equal(modPrior(build([]),'sustain'),WEAPONS.reed.prior.sustain);
});

test('each owned mod with the tactic adds 0.25, capped at 1', () => {
  assert.equal(modPrior(build(['gatling']),'sustain'),0.95);
  assert.equal(modPrior(build(['gatling','needleBurst']),'sustain'),1);
  assert.equal(modPrior(build(['gatling']),'far'),WEAPONS.reed.prior.far);
});
