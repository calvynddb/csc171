// Mudskipper: low fat brass amphibian, bulging eyes, throat sac. Faces right.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { frameParams, finish, tex, RUST } from './_rig.mjs';

const BR = ramp('#c89051', { shadow: '#2a1a3a' }), BRD = ramp('#9a6a3c', { shadow: '#221538' });
const CREAM = ramp('#fff1cd', { shadow: '#4a3a5a' }), SAC = ramp('#ffd9a8', { shadow: '#6a3a4a' }), SACR = ramp('#ff967a', { shadow: '#5a2030' });
const BONE = ramp('#efe6c8', { shadow: '#3a3050' }), MOUTH = hex('#2a0f14'), TONGUE = hex('#d9647a');

export function paintMudskipper(img, row, f, n) {
  const p = frameParams(row, f, n), { ph, wind, strike, slump, d } = p, W = img.w, H = img.h, body = new Img(W, H);
  const fy = 58; let dx = 0, dy = 0, up = 0, puff = .15 + .1 * Math.sin(ph), mouth = 0, fin = 0, ry = 9, st = 0, tongue = 0, blink = false, bx0 = 30;
  if (row === 'idle') { ry = 9 + Math.sin(ph) * .7; blink = f === 2; if (f === 3) puff = .9; fin = Math.sin(ph) * 1; }
  if (row === 'walk') { const s = Math.abs(Math.sin(ph)); dy = -s * 3; ry = 9 - (1 - s) * 1.3; fin = Math.sin(ph * 2) * 4; up = s * 2; puff = .2; }
  if (row === 'telegraph') { dx = -wind * 3; up = wind * 5; puff = wind; fin = -wind * 5; ry = 9 + wind * 1.5; }
  if (row === 'active') { dx = strike * 4; st = strike * 5; mouth = strike; fin = strike * 5; up = -strike; puff = .1; }
  if (row === 'recover') { dy = slump * 2; ry = 9 - slump * 2.5 + Math.sin(ph * 2) * .6; up = -slump * 2; tongue = slump; mouth = .35 * slump; puff = .25 + .2 * Math.sin(ph * 2); }
  if (row === 'death') { ry = 9; mouth = .3; tongue = 1; puff = 0; }
  const bx = bx0 + dx, by = fy - 10 + dy, hx = bx + 9 + st, hy = by - 3 - up * .6;
  const m = {}; for (const k of ['crest', 'tail', 'leg2', 'fin2', 'bodyM', 'head', 'belly', 'sac', 'leg', 'fin', 'e1', 'e2']) m[k] = new Mask(W, H);
  // dorsal crest + tail
  for (let i = 0; i < 6; i++) { const x = bx - 10 + i * 4, h = 4 - Math.abs(i - 2.5) * .7 - up * .2; m.crest.poly([[x - 1.5, by - ry + 2], [x + 1, by - ry - h], [x + 3, by - ry + 2]]); }
  m.tail.poly([[bx - 12, by - 3], [bx - 24 - st * .5, by + 4 + Math.sin(ph * 2) * 1.5 * (row === 'walk' ? 1 : .4)], [bx - 12, by + 6]]);
  m.bodyM.ellipse(bx - 1, by, 15 + st * .5, ry);
  m.head.ellipse(hx, hy, 9, 7 + puff * .4);
  m.belly.ellipse(bx + 1, by + ry * .62, 12 + st * .3, ry * .5).clip(m.bodyM);
  m.sac.ellipse(hx + 2, hy + 6, 3 + puff * 4, 2.5 + puff * 4.5);
  // legs
  const hop = row === 'walk' ? Math.sin(ph * 2) : 0;
  m.leg2.limb(bx - 10, by + 2, 3, bx - 7, fy - 2, 2.2); m.leg2.ellipse(bx - 5, fy - 1.5, 3.6, 1.7);
  m.leg.limb(bx - 6, by + 3, 3.2, bx - 3 + hop, fy - 2, 2.4); m.leg.ellipse(bx - 1 + hop, fy - 1.5, 4, 1.8);
  m.fin2.limb(bx + 3, by + 3, 2.2, bx + 7 - fin * .6, by + ry - 1, 1.7);
  m.fin.limb(bx + 8, by + 3, 2.8, bx + 13 + fin, by + ry - 1 - Math.max(0, -fin) * .3, 1.9);
  const ey = hy - 8, ex1 = hx - 3, ex2 = hx + 3;
  m.e1.ellipse(ex1, ey, 3.4, blink || d > .15 ? 2 : 3.4); m.e2.ellipse(ex2, ey + .5, 3.4, blink || d > .15 ? 2 : 3.4);
  shade(body, m.crest, BRD, tex(5)); shade(body, m.tail, BRD, tex(6)); shade(body, m.leg2, BRD); shade(body, m.fin2, BRD);
  shade(body, m.bodyM, BR, (x, y) => (noise(x >> 1, y >> 1, 9) > .83 ? -1 : 0) + (noise(x, y, 4) > .95 ? 1 : 0));
  shade(body, m.belly, CREAM, tex(2)); shade(body, m.head, BR, tex(8)); shade(body, m.leg, BR); shade(body, m.sac, wind > .45 ? SACR : SAC, tex(2));
  // rivet-like dark back spots + wet highlights
  for (let i = 0; i < 5; i++) { const sx = bx - 9 + i * 4, sy = by - ry + 3 + (i % 2) * 2; body.set(sx, sy, BRD[0]); body.set(sx + 1, sy, BRD[1]); }
  for (const [a, b] of [[-7, 1], [-1, 0], [5, 1]]) body.set(bx + a, by - ry + 1 + b, hex('#fff6dc'));
  shade(body, m.fin, BR, tex(3));
  for (const k of [-1, 0, 1]) body.set(bx + 13 + fin + k * 1.5 + 1, by + ry + k * .3 + (k === 0 ? 1 : 0), BRD[0]);
  // mouth
  const mx = hx + 3, my = hy + 1;
  if (mouth > .08) {
    const o = mouth * 5; const mm = new Mask(W, H); mm.poly([[mx - 3, my - 1], [mx + 7, my - 1 - o], [mx + 8, my + o + 2], [mx - 3, my + 2]]); fill(body, mm, MOUTH);
    for (let i = 0; i < 3; i++) { body.set(mx + 2 + i * 2, my - 1 - o * (.3 + .2 * i) + 1, hex('#fff1cd')); body.set(mx + 2 + i * 2, my + 1 + o * (.3 + .2 * i), hex('#fff1cd')); }
    body.set(mx + 2, my + 1, TONGUE); body.set(mx + 3, my + 1, TONGUE);
    if (tongue > .3) { for (let k = 0; k < 4; k++) body.set(mx + 5 + k, my + 2 + k * .6 + (d ? k * .5 : 0), TONGUE); }
  } else for (let x = mx - 3; x <= mx + 7; x++) body.set(x, my + (x > mx + 4 ? -((x - mx - 4) > 2 ? 0 : 0) : 0), MOUTH);
  // eyes
  shade(body, m.e1, BONE); shade(body, m.e2, BONE);
  const pc = wind > .35 ? RUST : hex('#14101c');
  for (const ex of [ex1, ex2]) {
    if (d > .15) { for (let k = -1; k <= 1; k++) { body.set(ex + k, ey + k, hex('#14101c')); body.set(ex + k, ey - k, hex('#14101c')); } continue; }
    if (blink) { for (let k = -2; k <= 2; k++) body.set(ex + k, ey, BR[1]); continue; }
    body.set(ex + 1, ey, pc); body.set(ex + 2, ey, pc); body.set(ex + 1, ey + 1, pc); body.set(ex + 2, ey + 1, pc); body.set(ex - 1, ey - 1, hex('#ffffff'));
  }
  if (row === 'active' && strike > .3) for (let i = 0; i < 2; i++) for (let k = 0; k < 4; k++) body.set(bx - 22 - k * 2 - strike * 2, by - 4 + i * 6, hex('#fff1cd'));
  finish(img, body, p, 30, fy, { shadow: 17 });
}
