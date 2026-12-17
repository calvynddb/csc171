// The Choir: five singing bell heads in a pyramid on one brass dais. Faces right.
import { Img, Mask, ramp, shade, fill, outline, hex, noise } from '../paint.mjs';
import { pose, warp, tint, glow, ring, motes, shadowOval, over, grit, cracks, lerp, clamp, ease, RUST, PALE, TAU } from './boss-util.mjs';

const TL = ramp('#4a8078', { shadow: '#080e1a', light: '#a8d4c4' }), BR = ramp('#c89051', { light: '#fff3b0', shadow: '#241628' }), BRD = ramp('#8a5a2e', { shadow: '#1a1224' });
const FACE = ramp('#a8a48c', { shadow: '#1c1830' }), DARK = hex('#0b0912'), MOUTH = hex('#2a1420');

/** One bell head: dome + flared skirt, pale face, mouth open m (0..1), eyes open/shut. */
export function head(body, x, y, s, m, shut) {
  const dome = new Mask(body.w, body.h), face = new Mask(body.w, body.h);
  dome.ellipse(x, y - 1, 8.5 * s, 9 * s);
  dome.poly([[x - 8.5 * s, y - 1], [x + 8.5 * s, y - 1], [x + 12 * s, y + 10 * s], [x - 12 * s, y + 10 * s]]);
  face.ellipse(x + 2 * s, y, 6 * s, 6.8 * s);
  shade(body, dome, TL, (px, py) => noise(px, py, 3) > .96 ? -1 : 0);
  for (let px = Math.round(x - 12 * s); px <= x + 12 * s; px++) { const yy = Math.round(y + 10 * s); if (dome.on(px, yy)) { body.set(px, yy, BRD[1]); body.set(px, yy - 1, BR[(px & 1) ? 2 : 3]); } }
  for (let px = Math.round(x - 11 * s); px <= x + 11 * s; px += 3) if (dome.on(px, Math.round(y + 7 * s))) body.set(px, Math.round(y + 7 * s), TL[0]);
  shade(body, face, FACE);
  const ey = Math.round(y - 3 * s);
  for (const ex of [Math.round(x - 0.5 * s), Math.round(x + 4.5 * s)]) { const sk = new Mask(body.w, body.h); if (shut) sk.rect(ex - 1, ey + 1, ex + 3, ey + 2); else sk.ellipse(ex + 1, ey + 1.5, 1.7 * s, 2.5 * s); fill(body, sk, hex('#05030a')); if (!shut) body.set(ex + 1, ey + 2, hex('#8a9a90')); }
  const mw = Math.max(1, 1.8 + 1.4 * m) * s, mh = (.6 + 3.4 * m) * s, mx = x + 2.5 * s, my = y + 3.6 * s;
  const mm = new Mask(body.w, body.h); mm.ellipse(mx, my, mw, mh); fill(body, mm, hex('#05030a'));
  if (m > .3) for (let k = -mw + 1; k < mw; k += 2) { body.set(mx + k, Math.round(my - mh + 1), hex('#cfc8a8')); body.set(mx + k + 1, Math.round(my + mh - 1), hex('#8f8a70')); }
  { let cxp = x - 1 * s; for (let yy = Math.round(y - 9 * s); yy < Math.round(y + 1 * s); yy++) { if (dome.on(Math.round(cxp), yy)) body.set(Math.round(cxp), yy, hex('#0a1220')); cxp += (noise(yy, Math.round(x), 8) - .45) * 1.8; } }
}

export function paintChoir(img, row, f, n) {
  const P = pose(row, f, n), W = img.w, H = img.h, cx = 48, fy = 88, ph = P.ph;
  const body = new Img(W, H);
  const dais = new Mask(W, H), rod = new Mask(W, H);
  dais.ellipse(cx, 81, 31, 6).rect(cx - 31, 81, cx + 31, 85).ellipse(cx, 85, 31, 3.5);
  rod.rect(cx - 2, 38, cx + 3, 80);
  const sink = row === 'death' ? clamp((P.t - .55) * 2) * 3 : 0;
  shade(body, dais, BRD, (x, y) => noise(x, y, 1) > .93 ? 1 : 0);
  for (let x = cx - 29; x <= cx + 29; x += 4) if (dais.on(x, 84)) body.set(x, 84, BR[2]);
  if (row !== 'death' || P.t < .4) shade(body, rod, BRD);
  const s0 = row === 'telegraph' ? 1 + .15 * P.e : row === 'active' ? 1.12 : 1;
  // heads back to front: bottom pair, mid pair, top
  const H5 = [[-14, 69, 1.2, 0], [14, 69, 1.2, 1], [-8, 49, 1.05, 2], [8, 49, 1.05, 3], [0, 30, 1, 4]];
  const order = [4, 3, 2, 1, 0]; // death order: top first
  const bubbles = new Img(W, H);
  H5.forEach(([dx, y0, s, i], idx) => {
    let x = cx + dx, y = y0, ss = s * s0, m = row === 'idle' ? .35 + .25 * Math.sin(ph - idx) : row === 'walk' ? .3 : row === 'telegraph' ? P.e : row === 'active' ? 1 : row === 'recover' ? 0 : .5, shut = row === 'recover' && idx % 2 === 0;
    if (row === 'idle') y += Math.sin(ph - idx * 1.1) * 2;
    if (row === 'walk') { y += Math.sin(ph * 2 - idx) * 1.3; x += Math.sin(ph) * (1 + idx * .2); }
    if (row === 'active') { x += (noise(f, idx, 1) - .5) * 3 * (P.shake + .3); y += (noise(f, idx, 2) - .5) * 3 * (P.shake + .3); }
    if (row === 'recover') y += P.drop * 4 + (idx % 2) * P.drop;
    if (row === 'telegraph') y -= P.e * 2;
    if (row === 'death') {
      const q = clamp(P.t * 1.7 - order.indexOf(idx) * .2 - .05); if (q > 0) { y += q * q * Math.min(46, 76 - y0); x += (idx % 2 ? 1 : -1) * q * 10 + (idx === 4 ? 0 : 0); ss *= 1 - q * .35; m = .7; shut = q > .4; }
      if (q > 0) for (let b = 0; b < 4; b++) { const bq = clamp(q * 1.6 - b * .12 + .2); if (bq > 0 && bq < 1.2) { const bx = x + (noise(b, idx, 2) - .5) * 18, by = y - 6 - bq * 22 + 8; const br = 1.5 + noise(b, idx, 3) * 2; ring(bubbles, bx, by, br, br, hex('#a4ebce'), clamp(1.2 - bq) + .3); bubbles.blend(bx - 1, by - 1, PALE, .8); } }
      if (q >= .92) return;
    }
    // chains
    if (row !== 'death' || P.t < .3) { if (dx !== 0 && y0 > 60) for (let k = 0; k < 10; k++) body.set(cx + dx * .75 + (dx < 0 ? 1 : -1) * k * .5, y - 8 - k * 1.1, BR[(k & 1) + 1]); }
    head(body, x, y, ss, m, shut);
  });
  // brass chains between mid tier and top
  cracks(body, { n: 8, seed: 51, x0: cx - 26, y0: 24, x1: cx + 26, y1: 74, len: 10, drift: .5 });
  outline(body, DARK, true); grit(body, { desat: .22, dark: .1, seed: 11 });

  let out = row === 'death' ? warp(body, { fy, cx, dy: sink, sy: 1 - sink * .02 }) : warp(body, { fy, cx, tilt: P.tilt, dy: P.bob });
  const fx = new Img(W, H);
  if (row === 'telegraph') { glow(fx, cx, 46, 34, hex('#a4ebce'), .22 * P.e, 44); const nt = [[8, 20], [-10, 10], [14, 2]]; nt.forEach(([nx, ny], i) => { if (P.e > .3 + i * .15) { const px = cx + 24 + nx, py = 20 + ny + 6 - P.e * 5; for (let k = 0; k < 5; k++) fx.set(px + 2, py - k, PALE); fx.set(px + 1, py + 1, PALE); fx.set(px, py + 1, PALE); fx.set(px + 3, py - 4, PALE); fx.set(px + 4, py - 3, PALE); } }); }
  if (row === 'active') { for (let k = 0; k < 3; k++) { const r = (clamp((f - 2) / 7) * 1.1 - k * .25); if (r > 0 && r < 1) ring(fx, cx + 6, 48, 12 + r * 18, 14 + r * 14, PALE, (1 - r) * .75, [-.9, .9]); } }
  const o2 = new Img(W, H); shadowOval(o2, cx, fy - 1, 31, 4); o2.blit(out);
  if (P.flash > 0) tint(o2, RUST, P.flash * .6);
  over(o2, fx); over(o2, bubbles); img.blit(o2);
}
