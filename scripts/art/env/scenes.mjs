// Pedestal glow, title key art, HUD kit.
import { Img, noise, hex } from '../paint.mjs';
import { H, mix, mul, vnb, cl, sm } from './lib.mjs';
import { floorPixel, wallPixel } from './tiles.mjs';

export function pedestalGlow(cell, f) {
  const pulse = [.7, .9, 1, .85][f];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const dx = (x + .5 - 16) / (14 * pulse + 1), dy = (y + .5 - 22) / (7 * pulse + 1), d = Math.hypot(dx, dy);
    if (d > 1) continue;
    const ring = Math.abs(d - .78) < .09 ? 1 : 0, a = (1 - d) ** 1.5 * .55 * pulse + ring * .5 * pulse;
    const c = ring ? [255, 226, 140] : [255, 180, 80];
    cell.set(x, y, [c[0], c[1], c[2], cl(a * 255)]);
  }
  for (let k = 0; k < 4; k++) { const t = (f * 8 + k * 8) % 32, x = 8 + Math.floor(noise(k, 3, 9) * 16), y = 20 - (t % 20); cell.set(x, y, [255, 236, 170, 200]); }
}

// ---------- title scene ----------
const W = 800, Ht = 448, BELL_X = 400, TOP = 138, LIP = 338;
const bellR = (t) => 30 + 66 * Math.pow(t, .55) + 30 * sm(Math.max(0, Math.min(1, (t - .8) / .2)));
const BRZ = ['#241008', '#4f2a12', '#80501f', '#b9812f', '#e8b552', '#fff0b0'].map(H);

function torchLight(x, y, tx, ty) { const d = Math.hypot((x - tx) * .75, (y - ty) * 1.1); return Math.exp(-d * d / (2 * 150 * 150)); }

export function titleScene() {
  const img = new Img(W, Ht), bellMask = new Uint8Array(W * Ht);
  const TL = [150, 168], TR = [650, 168];
  const light = (x, y) => 0.16 + .95 * torchLight(x, y, ...TL) + .95 * torchLight(x, y, ...TR);
  for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) {
    let base, lt = light(x, y);
    const inArch = (() => { const ax = (x - 400) / 150, ay = (y - 70) / 250; return x > 250 && x < 550 && (y > 70 ? true : ax * ax + ((y - 70) / 70) ** 2 < 1); })();
    const pillar = false;
    if (y >= LIP - 20 && y < LIP) { // plinth ledge behind the bell
      base = mul(floorPixel(x % 32, (y * 1) % 32, 1, 'plain'), 1); lt *= .8 + (y < LIP - 17 ? .5 : 0); for (const [tx] of [TL, TR]) lt += .9 * Math.exp(-(((x - tx) / 120) ** 2 + ((y - (LIP - 9)) / 14) ** 2));
    } else if (y >= LIP || pillar && y > 330) { // front floor / side walkways
      base = floorPixel(x % 32, y % 32, (x >> 5) % 5, 'plain'); lt = lt * .9 + .05;
    } else if (pillar) { // columns
      const u = x < 105 ? (x / 105) : ((x - 695) / 105);
      base = mul(wallPixel(x % 32, (y + 4) % 32, 0), .8); lt *= .9 + (x < 105 ? .3 * (1 - u) : .3 * u);
      if (x === 104 || x === 695) base = H('#7a6a54');
    } else if (inArch) { // dark vault depth
      base = mul(wallPixel(Math.floor(x / 2) % 32, Math.floor(y / 2) % 32, 4), .8); lt = .1 + lt * .35;
      base = mix(base, H('#0c1520'), .45);
    } else { base = wallPixel(Math.floor(x * .75) % 32, Math.floor(y * .75) % 32, (x >> 7) % 8); }
    // warm torchlight vs cool ambient shadow
    const warm = Math.min(1, lt), amb = H('#0e1018');
    let c = mul(base, .08 + warm * .72);
    c = [cl(c[0] * (1 + warm * .12) + (1 - warm) * 5), cl(c[1] * (1 + warm * .05) + (1 - warm) * 8), cl(c[2] * (1 - warm * .25) + (1 - warm) * 18), 255];
    img.set(x, y, c);
  }
  // upper calm: extra soft darkening haze
  for (let y = 0; y < 200; y++) for (let x = 230; x < 570; x++) { const k = .22 * (1 - y / 200) * Math.max(0, 1 - Math.abs(x - 400) / 170); const c = img.get(x, y); img.set(x, y, mix(c, H('#0b0d18'), k)); }
  // light shafts
  for (let y = 0; y < 340; y++) for (let x = 0; x < W; x++) {
    for (const sx of [330, 470]) { const cx = sx + y * .55, d = Math.abs(x - cx); if (d < 22) { const a = (1 - d / 22) ** 2 * .07 * (1 - y / 360); const c = img.get(x, y); img.set(x, y, mix(c, H('#ffe2a8'), a)); } }
  }
  // torches
  for (const [tx, ty] of [TL, TR]) {
    for (let y = ty + 4; y < ty + 28; y++) for (let x = tx - 3; x < tx + 4; x++) img.set(x, y, H(x === tx - 3 ? '#4a3a2a' : x === tx + 3 ? '#14100e' : '#2c2118'));
    for (let y = ty - 3; y < ty + 8; y++) for (let x = tx - 8; x < tx + 9; x++) { const dd = Math.abs(x - tx) / 8; if (y > ty + 1 + dd * 3 || y < ty) continue; img.set(x, y, H(y === ty ? '#8a7050' : '#3a2e22')); }
    const fl = (cx, by, hh, ww, c) => { for (let y = by - hh; y <= by; y++) for (let x = cx - ww; x <= cx + ww; x++) { const t = (by - y) / hh, wv = ww * (1 - t) ** .7 * (1 - .25 * Math.sin(t * 5)); if (Math.abs(x - cx) <= wv) img.set(x, y, hex(c)); } };
    fl(tx, ty, 26, 8, '#c4401a'); fl(tx, ty, 20, 6, '#f2801f'); fl(tx, ty, 14, 4, '#ffc040'); fl(tx, ty, 8, 2, '#fff4b0');
  }
  // the bell
  const crack = (y) => 6 + Math.sin(y * .31) * 5 + noise(y, 1, 1) * 3;
  for (let y = TOP - 14; y <= LIP; y++) {
    const t = (y - TOP) / (LIP - TOP);
    if (y < TOP) { const hw = 14 - Math.abs(y - (TOP - 7)) * .2; for (let x = BELL_X - hw; x <= BELL_X + hw; x++) { img.set(Math.round(x), y, mul(BRZ[2], .7 + .3 * (1 - (x - BELL_X + hw) / (2 * hw)))); bellMask[y * W + Math.round(x)] = 1; } continue; }
    const r = bellR(t);
    for (let x = Math.floor(BELL_X - r); x <= Math.ceil(BELL_X + r); x++) {
      const u = (x + .5 - BELL_X) / r; if (Math.abs(u) > 1) continue;
      const nz = Math.sqrt(1 - u * u), dotL = -.72 * u + .55 * nz, dotR = .5 * u + .3 * nz;
      let lum = .12 + 1.05 * Math.max(0, dotL) ** 1.2 + .38 * Math.max(0, dotR) ** 2 * (u > .3 ? 1 : 0);
      lum += (vnb(x, y, 6, 3) - .5) * .12;
      for (const by of [.24, .5, .83]) { const dy = (t - by) * (LIP - TOP); if (dy > -1 && dy < 1.6) lum *= .55; else if (dy >= 1.6 && dy < 3) lum += .12; else if (dy < -1 && dy > -2.2) lum *= 1.15; }
      const li = Math.max(0, Math.min(4.999, lum * 3.1)); let col = mix(BRZ[Math.floor(li)], BRZ[Math.floor(li) + 1], li % 1);
      const verd = vnb(x, y, 14, 7) * .6 + vnb(x, y, 5, 8) * .4; // verdigris creeping up from the flooded lip
      { const p = sm(Math.max(0, Math.min(1, (vnb(x, y, 34, 7) - .5 + (t - .55) * .5) / .25))); if (t > .5) col = mix(col, H('#2f6a5c'), p * .4); }
      if (Math.abs(u) > .92) col = BRZ[0];
      if (t > .3 && t < .75 && Math.abs(x - (BELL_X + 30 + crack(y))) < .6 && y % 7 !== 0) col = BRZ[0]; // fracture
      img.set(x, y, col); bellMask[y * W + x] = 1;
    }
  }
  for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) if (!bellMask[y * W + x] && (bellMask[y * W + x - 1] || bellMask[y * W + x + 1] || bellMask[(y - 1) * W + x] || bellMask[(y + 1) * W + x])) img.set(x, y, H('#0c0604')); // outline
  // lip: dark mouth + rim
  for (let x = BELL_X - 130; x <= BELL_X + 130; x++) for (let y = LIP - 3; y <= LIP + 1; y++) { const u = (x - BELL_X) / 130; if (Math.abs(u) <= 1 && bellMask[y * W + x]) img.set(x, y, y >= LIP ? BRZ[0] : mul(BRZ[3], .9 - Math.abs(u) * .3)); }
  // water: x 100..700 from LIP, reflecting what is above
  const src = img.copy();
  for (let y = LIP; y < Ht; y++) for (let x = 0; x < W; x++) {
    const dy = y - LIP, wob = Math.sin(dy * .45 + x * .02) * (1 + dy * .04) + (vnb(x, y, 7, 4) - .5) * 4;
    const sy = LIP - 2 - dy * 1.0, sx = Math.round(x + wob * 2);
    let refl = sy > 0 ? src.get(sx, Math.round(sy)) : null; refl = refl ?? H('#10202a');
    let wc = mix(H('#071a22'), H('#103540'), vnb(x + dy * 3, y, 9, 1) * .8);
    const fade = Math.max(0, 1 - dy / 130) * .8; let c = mix(wc, mul(refl, .85), fade);
    const hh = vnb(x * .3, y * 1.8, 14, 2) * .6 + vnb(x * .5, y * 1.2, 7, 5) * .4; // soft broken highlight ripples
    if (hh > .64 && noise(x >> 1, y, 21) > .45) c = mix(c, H('#2d7f86'), .22); if (hh > .72 && noise(x, y >> 1, 22) > .6) c = mix(c, H('#5cc0b8'), .2);
    if (Math.sin(dy * .9 + noise(x >> 3, 0, 3) * 6) > .93) c = mix(c, H('#6fd0c8'), .13);
    img.set(x, y, c);
  }
  for (let x = 0; x < W; x++) { img.set(x, LIP, H('#2a7f80')); img.set(x, LIP + 1, H('#14484f')); } // waterline sheen
  // vignette + posterise a touch
  for (let y = 0; y < Ht; y++) for (let x = 0; x < W; x++) {
    const dx = (x - 400) / 400, dy = (y - 224) / 224, v = 1 - (dx * dx * .5 + dy * dy * .5) ** 1.3 * .75, c = img.get(x, y);
    const q = (n) => Math.round(cl(n * v) / 6) * 6;
    img.set(x, y, [q(c[0]), q(c[1]), q(c[2]), 255]);
  }
  return img;
}

// ---------- HUD kit (256x128): panel / empty bars / filled bars / slot / gem / button ----------
export function hudKit() {
  const img = new Img(256, 128), BR = ['#2a1a0a', '#6b4519', '#a8742c', '#e8b552', '#fff0b0'].map(H);
  const panel = (x0, y0, w, h) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y); let c;
      if (e === 0) c = BR[0]; else if (e === 1) c = (x < w / 2 && y < h / 2) || e && x === 1 || y === 1 ? BR[3] : BR[1]; else if (e === 2) c = BR[2]; else if (e === 3) c = BR[1]; else if (e === 4) c = H('#0a0b10');
      else { const n = noise(x, y, 2); c = mul(H('#1c2029'), .85 + n * .3 + (y / h) * -.2); if (y === 5) c = mul(c, 1.5); }
      img.set(x0 + x, y0 + y, c);
    }
    for (const [cx, cy] of [[3, 3], [w - 4, 3], [3, h - 4], [w - 4, h - 4]]) { img.set(x0 + cx, y0 + cy, BR[4]); img.set(x0 + cx + 1, y0 + cy, BR[2]); img.set(x0 + cx, y0 + cy + 1, BR[1]); }
  };
  panel(0, 0, 96, 64);
  const bar = (x0, y0, w, h, fillA, fillB, frac) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const e = Math.min(x, y, w - 1 - x, h - 1 - y); let c;
      if (e === 0) c = BR[0]; else if (e === 1) c = y === 1 || x === 1 ? BR[3] : BR[1]; else if (e === 2) c = BR[2];
      else if (frac > 0 && (x - 3) / (w - 6) <= frac) { const t = (y - 3) / (h - 6); c = mix(H(fillA), H(fillB), t); if (y === 3) c = mul(c, 1.5); }
      else c = H('#0b0c12');
      img.set(x0 + x, y0 + y, c);
    }
  };
  bar(100, 4, 150, 16, 0, 0, 0); bar(100, 24, 150, 16, '#e0463a', '#7c1a24', 1); bar(100, 44, 150, 16, '#58d8c8', '#1c6d78', 1); bar(100, 64, 150, 16, '#ffd060', '#b0701c', 1);
  panel(0, 72, 32, 32); panel(36, 72, 32, 32);
  for (let y = 0; y < 22; y++) for (let x = 0; x < 22; x++) { const dx = (x - 10.5) / 11, dy = (y - 10.5) / 11, d = dx * dx + dy * dy; if (d < 1) img.set(41 + x, 77 + y, d > .8 ? BR[1] : mix(H('#e8553a'), H('#6a1620'), (dx + dy + 1.4) / 2.8 * 1)); }
  img.set(46, 82, H('#ffd0b0')); img.set(47, 82, H('#ffd0b0')); img.set(46, 83, H('#ffd0b0'));
  for (let y = 0; y < 22; y++) { for (let x = 74; x < 150; x++) { const e = Math.min(x - 74, y, 75 - (x - 74), 21 - y); img.set(x, 86 + y, e === 0 ? BR[0] : e === 1 ? BR[3] : e < 3 ? BR[2] : mul(H('#232834'), 1 - y * .012)); } }
  for (let x = 156; x < 250; x++) { img.set(x, 100, BR[0]); img.set(x, 101, BR[2]); img.set(x, 102, BR[3]); img.set(x, 103, BR[0]); }
  return img;
}
