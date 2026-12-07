// Dungeon floor / wall tiles and water tiles (32x32 cells). All tile seamlessly.
import { Img, noise } from '../paint.mjs';
import { H, mix, mul, vn, cobble, cl } from './lib.mjs';

const STONE = ['#3c3a3c', '#38373a', '#3f3d3f', '#363538', '#403d3a', '#3a3837'].map(H);
const GROUT = H('#242327'), MOSS = H('#2f4527'), MOSS2 = H('#456234');

/** Dry dark-grey cobble. kind: plain|crack|pebble|moss|stain|rubble|slab|drain */
export function floorPixel(x, y, v, kind) {
  const c = cobble(x, y);
  let col;
  if (c.e < .9) col = GROUT;
  else {
    col = mix(STONE[c.id % 6], STONE[(c.id + v) % 6], .5);
    const k = .94 + noise(c.id, v, 5) * .12 + (vn(x, y, 8, 3 + v) - .5) * .12;
    col = mul(col, k);
    if (c.e < 2.2) col = c.dx + c.dy < 0 ? mul(col, 1.14) : mul(col, .84);
    const s = noise(x, y, 40 + v);
    if (s > .95) col = mul(col, 1.1); else if (s < .04) col = mul(col, .9);
    if (kind === 'moss' || kind === 'stain') {
      const m = vn(x, y, 8, 20 + v) * .7 + noise(x, y, 9) * .3;
      if (kind === 'moss' && m > .78) col = mix(col, m > .86 ? MOSS2 : MOSS, .7);
      if (kind === 'stain' && m > .6) col = mul(mix(col, H('#2a211c'), .6), .9);
    }
    if (kind === 'slab') { const k2 = (x + y * 0) % 32; if (c.e > 2.6 && noise(x >> 2, y >> 2, v) > .6) col = mul(col, 1.08); }
  }
  return col;
}
const CRACKS = {
  crack: [[4, 3, 1, 1], [20, 22, -1, 1], [11, 9, 1, 0]],
  rubble: [[27, 6, -1, 1]],
};
function addCracks(img, v, kind) {
  for (const [sx, sy, dx, dy] of CRACKS[kind] ?? []) {
    let x = sx + v, y = sy, n = 0;
    while (n++ < 22) {
      img.set(((x % 32) + 32) % 32, ((y % 32) + 32) % 32, H('#101014'));
      if (noise(n, v + sx, 77) > .5) x += dx; else y += dy;
      if (noise(n, sy, v) > .8) img.set(((x + 1) % 32 + 32) % 32, ((y + 1) % 32 + 32) % 32, H('#5a5655'));
    }
  }
}
function pebbles(img, v, n) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(noise(i, v, 61) * 28) + 2, y = Math.floor(noise(i, v, 62) * 28) + 2;
    img.set(x, y, H('#6c6761')); img.set(x + 1, y, H('#4f4b48')); img.set(x, y + 1, H('#2b2a2d')); img.set(x + 1, y + 1, H('#232226'));
  }
}
export function floorTile(img, v, kind) {
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) img.set(x, y, floorPixel(x, y, v, kind));
  addCracks(img, v, kind); if (kind === 'pebble') pebbles(img, v, 9); if (kind === 'rubble') pebbles(img, v, 5);
  if (kind === 'drain') { for (let y = 12; y < 22; y++) for (let x = 8; x < 24; x++) img.set(x, y, (x % 4 === 0) ? H('#4d4a46') : H('#0c0b0f')); }
}

const BR = ['#4a4038', '#4f453b', '#443b34', '#554a3d', '#3e3732'].map(H), MORT = H('#241d19');
/** Torch-lit brick wall: strong top-light ledge on every course. style 0..7 */
export function wallPixel(x, y, style) {
  const row = Math.floor(y / 8), ry = y % 8, bx = (x + (row % 2) * 8) % 32, u = bx % 16, id = Math.floor(bx / 16) + row * 2;
  if (ry === 7 || u === 15) return MORT;
  let col = mix(BR[id % 5], BR[(id + style) % 5], .5);
  col = mul(col, .8 + noise(id, style, 3) * .42 + (vn(x, y, 4, style) - .5) * .18);
  if (ry === 0) col = mul(col, 1.32); else if (ry === 1) col = mul(col, 1.1); else if (ry === 6) col = mul(col, .72); else if (ry === 5) col = mul(col, .9);
  if ((ry === 0 || ry === 6) && (u === 0 || u === 14)) col = MORT; // chipped brick corners, no continuous rail
  if (u === 0) col = mul(col, 1.18); else if (u === 14) col = mul(col, .8);
  const s = noise(x, y, 90 + style); if (s > .92) col = mul(col, 1.18); else if (s < .07) col = mul(col, .78);
  const m = vn(x, y, 8, 30 + style);
  if (style === 2 && m > .55 && ry > 1) col = mix(col, MOSS, Math.min(.9, (m - .5) * 3)); // mossy
  if (style === 3) { const cr = Math.abs(vn(x, y, 8, 50) - .5); if (cr < .018) col = H('#14100e'); } // cracked
  if (style === 4) col = mul(mix(col, H('#1f1a18'), .45), .8); // soot / dark
  if (style === 5) col = mul(mix(col, H('#8a6030'), .22), 1.2); // torch-warm
  if (style === 6 && ry > 3 && m > .5) col = mix(col, H('#233a3a'), .5); // damp
  if (style === 7 && noise(id, 9, 8) > .7 && ry > 0 && ry < 6) col = mul(col, .45); // missing/dark brick
  return col;
}

/** Row builder. */
export function dungeonSheet(cell, r, f) {
  const set = (fn) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) cell.set(x, y, fn(x, y)); };
  if (r === 0) floorTile(cell, f, ['plain', 'pebble', 'moss', 'plain', 'stain', 'plain', 'crack', 'plain'][f]);
  else if (r === 1) {
    if (f === 0) set((x, y) => { // wall cap: thick bright coping over brick
      if (y < 4) return y === 0 ? H('#8c7a62') : y === 3 ? H('#2a2320') : mul(H('#6e5e4b'), 1 - (y - 1) * .06 + noise(x, y, 4) * .1);
      return mul(wallPixel(x, y, 0), .85);
    });
    else if (f === 1) set((x, y) => mul(wallPixel(x, y, 4), .55 + (y / 32) * .2)); // base shadowed wall
    else if (f === 2) set((x, y) => { // ashlar block face
      const bx = x % 16, by = y % 16; if (bx === 15 || by === 15) return MORT;
      let c = mul(H('#52473b'), .9 + noise(x >> 4, y >> 4, 6) * .25 + (vn(x, y, 4, 2) - .5) * .2);
      if (by === 0) c = mul(c, 1.6); else if (by === 1) c = mul(c, 1.25); else if (by > 12) c = mul(c, .7); if (bx === 0) c = mul(c, 1.2);
      return c;
    });
    else floorTile(cell, f, ['plain', 'plain', 'pebble', 'plain', 'moss'][f - 3]);
  } else if (r === 2) set((x, y) => wallPixel(x, y, f));
  else if (r === 3) set((x, y) => { // wall shadow overlays: top, bottom, left, right
    const d = [y, 31 - y, x, 31 - x][f], a = Math.max(0, 1 - d / 14) ** 1.6 * .62;
    return [10, 8, 14, Math.round(a * 255)];
  });
}

// ---------------- water ----------------
const DEEP = H('#0a1a21'), DEEP2 = H('#10303b'), SHAL = H('#17464f'), GLOW = H('#46c9bd'), GLOW2 = H('#24808a');
export function waterPixel(x, y, f, kind) {
  const sx = f * 8, sy = f * 8;
  const n1 = vn(x + sx, y, 8, 1), n2 = vn(x, y - sy, 16, 2), n3 = vn(x - sx, y + sy, 8, 5);
  const base = kind === 'deep' ? mix(DEEP, DEEP2, n3 * .8) : mix(SHAL, H('#215a5e'), n3 * .7);
  let col = base;
  const h = vn(x + sx, (y * 2) % 32, 8, 6) * .55 + vn(x + sx, y, 16, 7) * .45; // horizontally stretched soft blobs
  if (h > .62 && noise(x >> 1, y, 12 + f) > .35) col = mix(col, GLOW2, kind === 'deep' ? .3 : .38);
  if (h > .72 && noise(x, y >> 1, 13 + f) > .5) col = mix(col, GLOW, kind === 'deep' ? .28 : .4);
  if (kind === 'shallow') { const s = noise(x, y, 70 + f); if (s > .985) col = H('#8fd6c8'); if ((y + f * 2) % 8 === 0 && n3 > .5) col = mix(col, GLOW, .25); }
  else { const s = noise(x, y, 70 + f); if (s > .985) col = GLOW2; }
  return col;
}
export function waterSheet(cell, r, f) {
  const kind = r === 0 ? 'deep' : 'shallow';
  if (r <= 1) { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) cell.set(x, y, waterPixel(x, y, f, kind)); return; }
  if (r <= 3) { // r2 edgeLeft: stone on left half | r3 edgeRight: water on the left, stone on the right
    const stoneRight = r === 3;
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const d = stoneRight ? x - 16 : 15 - x; // >=0 stone
      if (d >= 0) {
        let c = mul(floorPixel(x, y, 2, 'plain'), .9);
        if (d === 0) c = H('#7a7268'); else if (d === 1) c = mul(c, 1.25); else if (d === 2) c = mul(c, .8);
        cell.set(x, y, c);
      } else {
        let c = waterPixel(x, y, f, 'deep'); const k = -d; // shadow under the bank + lip glow line
        if (k <= 6) c = mul(c, .55 + k * .075);
        if (k === 1) c = mix(c, GLOW2, .22);
        cell.set(x, y, c);
      }
    }
    return;
  }
  // lilyPads -> floating moss & debris (transparent background)
  const bob = [0, 1, 1, 0][f];
  const blobs = [[9, 11, 6, 3.5], [22, 20, 5, 3], [14, 25, 3.5, 2.2], [26, 7, 3, 2]];
  for (const [bx, by, rx, ry] of blobs) for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = (x + .5 - bx) / rx, dy = (y + .5 - by - bob) / ry; const d = dx * dx + dy * dy;
    if (d <= 1 + (noise(x, y, 4) - .5) * .5) cell.set(x, y, d > .6 ? H('#2c4222') : (dx + dy < -.4 ? H('#7da04a') : H('#4a6a30')));
  }
  for (const [x, y] of [[13, 15], [4, 22], [20, 12]]) { cell.set(x, y + bob, H('#6d5236')); cell.set(x + 1, y + bob, H('#463323')); cell.set(x + 2, y + bob, H('#6d5236')); }
}
