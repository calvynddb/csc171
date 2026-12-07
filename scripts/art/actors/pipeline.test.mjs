import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { Img } from '../paint.mjs';
import { palette } from '../palette.mjs';
import { parseMap, composeParts, validateFrame } from '../pixmap.mjs';
import { root, manifest, renderActor, writeActor } from '../build-actor.mjs';
import { createReview, readPng, writeReview } from '../review-sheet.mjs';

test('letter-map pipeline builds a tiny placeholder without changing shipped sprites', () => {
  const img = parseMap('\n XXYY\n XXYY\n XXXX\n XXXX\n');
  assert.equal(img.w, 4); assert.equal(img.h, 4);
  assert.deepEqual(composeParts(12, 12, { a: 'XXYY\nXXYY' }, [{ part: 'a', x: 3, y: 4, mirror: true }]).get(3, 4), palette.Y);
  assert.throws(() => parseMap('XX\nX'), /rectangle/);
  assert.throws(() => parseMap('?'), /Unknown palette/);
  assert.throws(() => composeParts(12, 12, { a: 'XX' }, [{ part: 'a', x: .5, y: 4 }]), /integers/);
  const specks = new Img(12, 12);
  for (const [x, y] of [[1, 1], [5, 1], [1, 5], [5, 5]]) specks.set(x, y, palette.X);
  assert.throws(() => validateFrame(specks), /4 orphan pixels/);
  const invalid = img.copy(); invalid.set(0, 0, [1, 2, 3, 255]);
  assert.throws(() => validateFrame(invalid), /off-palette/);
  const actor = { parts: { block: 'XXYY\nXXYY\nXXXX\nXXXX' }, poses: Object.fromEntries(manifest.player.rows.map(row => [row, [{ hold: 12, layers: [{ part: 'block', x: 30, y: 52 }] }]])) };
  const built = renderActor('player', actor);
  assert.equal(built.sheet.w, 64 * 12); assert.equal(built.sheet.h, 64 * 5);
  assert.equal(built.cells.idle.length, 12);
  assert.throws(() => renderActor('player', { ...actor, poses: { ...actor.poses, idle: [{ hold: 11, layers: [] }] } }), /total 12/);
  const dir = mkdtempSync(join(tmpdir(), 'btb-art-'));
  try {
    const file = join(dir, 'placeholder.png');
    writeActor('player', built, file);
    const bytes = readFileSync(file);
    assert.deepEqual(readPng(file).d, built.sheet.d);
    assert.throws(() => writeActor('player', built, file), /Refusing to overwrite/);
    assert.deepEqual(readFileSync(file), bytes);
    assert.throws(() => writeReview('player', built, join(root, 'public/sprites/player.png')), /outside public/);
    const review = createReview('player', built);
    assert.ok(review.w >= built.sheet.w * 4); assert.ok(review.h > built.sheet.h * 4);
  } finally {
    assert.ok(resolve(dir).startsWith(`${resolve(tmpdir())}${sep}btb-art-`));
    rmSync(dir, { recursive: true, force: true });
  }
});
