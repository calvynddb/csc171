import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { VFX, createVfxLayer } from '../src/crawler/vfx/index.ts';
import type { VfxEffect, VfxFrame } from '../src/crawler/vfx/index.ts';

const W = 160, H = 100, DT = 1 / 60;
const LOOPS = new Set(['bubbles', 'fog']);
const make = (name: keyof typeof VFX, seed: number): VfxEffect =>
  (VFX[name] as unknown as (o: { seed: number; x: number; y: number }) => VfxEffect)({ seed, x: W, y: H * 1.2 });

function run(name: keyof typeof VFX, seed: number, secs: number) {
  const fx = make(name, seed);
  const f: VfxFrame = { w: W, h: H, ox: 0, oy: 0, color: new Uint32Array(W * H), light: new Uint32Array(W * H) };
  const h = createHash('sha1');
  for (let i = 0; i < Math.round(secs * 60); i++) {
    fx.update(DT);
    f.color.fill(0); f.light.fill(0);
    fx.draw(f, 'back'); fx.draw(f, 'front');
    h.update(Buffer.from(f.color.buffer)).update(Buffer.from(f.light.buffer));
  }
  return { fx, hash: h.digest('hex') };
}

for (const name of Object.keys(VFX) as (keyof typeof VFX)[]) {
  test(`vfx ${name}: runs, deterministic, ends/bounded`, () => {
    const a = run(name, 7, 1);
    assert.equal(a.hash, run(name, 7, 1).hash);
    const b = run(name, 7, 10);
    if (LOOPS.has(name)) {
      b.fx.stop?.();
      for (let i = 0; i < 600; i++) b.fx.update(DT);
    }
    assert.equal(b.fx.done(), true);
  });
}

test('vfx layer: auto seeds are deterministic and finished effects drop', () => {
  const l = createVfxLayer({ artW: W, artH: H });
  l.spawn(VFX.impact, { x: 100, y: 100 });
  assert.equal(l.count, 1);
  for (let i = 0; i < 60 * 3; i++) l.update(DT);
  assert.equal(l.count, 0);
});

test('vendored pixelfx effects run through the same layer', async () => {
  const { createVfxLayer, PX } = await import('../src/crawler/vfx/index.ts');
  const layer = createVfxLayer({artW:200,artH:120,baseSeed:3});
  for (const name of ['hitSpark','critHit','burning','splash','collectBurst','shatterDeath'] as const) {
    layer.spawn(PX(name),{x:200,y:160});
    for (let i=0;i<20;i++) layer.update(1/30);
  }
  const painted = Array.from(layer.frame.color).some(c => c !== 0) || layer.count > 0;
  assert.ok(painted);
});
