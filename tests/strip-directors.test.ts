import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs, parseSeeds } from '../scripts/strip-directors.ts';
import type { Row } from '../scripts/strip-directors.ts';

test('one seed, two gated rooms, rules versus hill has valid and repeatable played outcomes', () => {
  const directory = mkdtempSync(join(tmpdir(),'strip-directors-'));
  try {
    for (const algorithm of ['rules','hill']) {
      const rows:Row[] = [];
      for (let repeat=0; repeat<2; repeat++) {
        const out = join(directory,`${algorithm}-${repeat}.json`);
        const result = spawnSync(process.execPath,['scripts/strip-directors.ts','--algorithm',algorithm,
          '--weapon','echo','--bot','mobile','--seeds','1001','--windows','2','--out',out],{encoding:'utf8',timeout:120000});
        assert.ifError(result.error);
        assert.equal(result.status,0,result.stderr);
        const shard = JSON.parse(readFileSync(out,'utf8')) as Row[];
        assert.equal(shard.length,1);
        const row = shard[0];
        assert.deepEqual(Object.keys(row),['algorithm','weapon','bot','seed','absError','windows','plannerP95Ms','timeouts','died','stalled','encounterVariety']);
        assert.deepEqual([row.algorithm,row.weapon,row.bot,row.seed],[algorithm,'echo','mobile',1001]);
        assert.ok(Number.isFinite(row.absError) && row.absError >= 0);
        assert.ok(Number.isInteger(row.windows) && row.windows >= 0 && row.windows <= 2);
        assert.ok(row.died || row.stalled || row.windows === 2);
        assert.ok(Number.isFinite(row.plannerP95Ms) && row.plannerP95Ms >= 0);
        assert.ok(Number.isInteger(row.timeouts) && row.timeouts >= 0);
        assert.equal(typeof row.died,'boolean');
        assert.ok(Number.isInteger(row.encounterVariety) && row.encounterVariety >= 1 && row.encounterVariety <= 2);
        rows.push(row);
      }
      // Wall-clock latency remains measured independently of the deterministic simulation.
      const outcome = ({plannerP95Ms,timeouts,...row}:Row) => row;
      assert.deepEqual(outcome(rows[0]),outcome(rows[1]));
    }
  } finally { rmSync(directory,{recursive:true,force:true}); }
});

test('only strip dev seeds are accepted and final mode is unavailable', () => {
  assert.deepEqual(parseSeeds('1001-1002'),[1001,1002]);
  assert.deepEqual(parseSeeds('1024,1001,1001'),[1001,1024]);
  for (const value of ['1','13','18','1000','1025','3001','3024','1001,3001','1-99999999999999'])
    assert.throws(() => parseSeeds(value),/outside strip dev seeds/);
  const args = ['--algorithm','rules','--weapon','echo','--bot','mobile','--seeds','1001','--out','research/results/shards/smoke.json'];
  assert.equal(parseArgs(args).windows,8);
  assert.throws(() => parseArgs([...args,'--final']),/Unknown option --final/);
  assert.throws(() => parseArgs([...args,'--windows','0']),/positive safe integer/);
  assert.throws(() => parseArgs(args.map(value => value === 'research/results/shards/smoke.json' ? 'research/results/strip-directors.md' : value)),/\.json shard/);
});
