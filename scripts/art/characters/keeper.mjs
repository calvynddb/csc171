// Bell Keeper: bronze bell-bodied guardian with dome-visor face, gold crown and a great mallet. Faces right.
import { Img, Mask, ramp, shade, fill, outline, hex, noise } from '../paint.mjs';
import { pose, warp, tint, glow, ring, motes, shadowOval, rows, over, grit, cracks, lerp, clamp, RUST, MINT, PALE, TAU } from './boss-util.mjs';

const BR = ramp('#b58852', { light: '#ecd49a', shadow: '#150e24' }), BRD = ramp('#8a5a2e', { shadow: '#1a1224' });
const GOLD = ramp('#f2c77a', { light: '#fffbe0', shadow: '#3a2030' }), WOOD = ramp('#7a5a3c', { shadow: '#1a1224' });
const IRON = ramp('#566872', { shadow: '#0e1220', light: '#c8e0e0' }), TEAL = hex('#5fb3a8'), TEALD = hex('#2f6f6c');
const DARK = hex('#0b0912');

export function paintKeeper(img, row, f, n) {
  const P = pose(row, f, n), W = img.w, H = img.h, cx = 48, fy = 88;
  const body = new Img(W, H);
  const hw = (y) => y < 38 ? 14 * Math.sqrt(Math.max(0, 1 - ((38 - y) / 12) ** 2)) : y < 74 ? 14 + 8.5 * ((y - 38) / 36) ** 1.5 : 22.5 + (y - 74) * 1.1;
  const feetL = new Mask(W, H), feetR = new Mask(W, H), bell = new Mask(W, H), lip = new Mask(W, H), crown = new Mask(W, H),
    armL = new Mask(W, H), armR = new Mask(W, H), handle = new Mask(W, H), mhead = new Mask(W, H), mband = new Mask(W, H), hand = new Mask(W, H);
  const sw = P.step * 3, lift1 = Math.max(0, P.step) * 2.5, lift2 = Math.max(0, -P.step) * 2.5;
  feetL.rect(cx - 19 + sw, fy - 6 - lift1, cx - 7 + sw, fy - lift1); feetR.rect(cx + 6 - sw, fy - 6 - lift2, cx + 19 - sw, fy - lift2);
  rows(bell, cx, 22, 83, hw);
  rows(lip, cx, 76, 84, hw);
  // crown of gold spikes on the dome
  for (let i = -3; i <= 3; i++) { const bx = cx + i * 4 + 1, h = 7 - Math.abs(i) * 1.3; crown.poly([[bx - 2, 27 - Math.abs(i) * .4 + 1], [bx, 27 - h - Math.abs(i) * .5], [bx + 2, 27 - Math.abs(i) * .4 + 1]]); }
  crown.rect(cx - 12, 27, cx + 13, 30);
  // arms
  const rest = [cx + 20, 63], raised = [cx + 24, 41], slam = [cx + 15, 50], back = [cx - 26 - sw * .4, 66 + (P.drop ? 2 : 0)];
  const rise = P.raise * (1 - P.act);
  const hp = [0, 1].map((k) => lerp(lerp(rest[k], raised[k], rise), slam[k], P.act));
  const ang = lerp(lerp(-62, -86, rise), 58, P.act) * Math.PI / 180, dir = [Math.cos(ang), Math.sin(ang)], perp = [-dir[1], dir[0]];
  armR.limb(cx + 15, 52, 5.5, (cx + 15 + hp[0]) / 2 + 3, (52 + hp[1]) / 2 + 2, 4.8).limb((cx + 15 + hp[0]) / 2 + 3, (52 + hp[1]) / 2 + 2, 4.8, hp[0], hp[1], 4.2);
  armL.limb(cx - 15, 52, 5.5, cx - 21, 60, 4.8).limb(cx - 21, 60, 4.8, back[0], back[1], 4.2);
  hand.ellipse(hp[0], hp[1], 4.2, 4.2); hand.ellipse(back[0], back[1], 3.8, 3.8);
  const L = 19, tip = [hp[0] + dir[0] * L, hp[1] + dir[1] * L];
  handle.limb(hp[0] - dir[0] * 7, hp[1] - dir[1] * 7, 1.7, tip[0], tip[1], 1.7);
  for (let s = -8; s <= 8; s += .5) for (let u = -5.5; u <= 5.5; u += .5) { const x = tip[0] + dir[0] * u + perp[0] * s, y = tip[1] + dir[1] * u + perp[1] * s; mhead.put(x, y); if (Math.abs(u) > 4 && Math.abs(u) < 5.3) mband.put(x, y); }
  const tex = (x, y) => noise(x, y, 5) > .965 ? -1 : noise(x, y, 6) > .985 ? 1 : 0;

  shade(body, feetL, BRD, tex); shade(body, feetR, BRD, tex);
  shade(body, armL, BRD, tex);
  shade(body, bell, BR, (x, y) => tex(x, y) + (x < cx - 8 ? 1 : x > cx + 11 ? -1 : 0) + (x > cx - 4 && x < cx - 1 && y > 44 && y < 70 ? 1 : 0));
  // flared lip band
  for (let y = 76; y <= 84; y++) for (let x = cx - 26; x <= cx + 26; x++) if (bell.on(x, y)) { const k = y - 76; if (k === 0) body.set(x, y, BRD[0]); else if (k >= 7) body.set(x, y, BRD[0]); else if (k >= 5) body.set(x, y, BRD[1]); else if (k <= 2) body.set(x, y, BR[x < cx ? 3 : 2]); }
  // belly seam + rivet bands
  for (let y = 38; y < 76; y++) if (bell.on(cx + 1, y)) body.set(cx + 1, y, BRD[1]);
  for (const by of [50, 63]) { for (let x = cx - 24; x <= cx + 24; x++) if (bell.on(x, by) && bell.on(x, by + 1)) { body.set(x, by, BRD[1]); body.set(x, by + 1, BRD[0]); }
    for (let x = cx - 22; x <= cx + 22; x += 4) if (bell.on(x, by - 1) && bell.on(x, by + 3)) { body.set(x, by - 1, BR[4]); body.set(x, by, BR[3]); body.set(x, by + 1, BRD[0]); } }
  // jade corrosion streaks
  for (let i = 0; i < 14; i++) { const sx = cx - 22 + Math.floor(noise(i, 1, 9) * 44), len = 4 + Math.floor(noise(i, 2, 9) * 14), sy = 36 + Math.floor(noise(i, 3, 9) * 36);
    for (let k = 0; k < len; k++) if (bell.on(sx, sy + k) && body.get(sx, sy + k)) body.set(sx, sy + k, k > len - 3 ? TEALD : (k & 1 ? TEAL : TEALD)); }
  // dome visor: brow ridge, dark recess, pale eyes
  const vx = cx + 4;
  for (let x = vx - 9; x <= vx + 9; x++) for (let y = 38; y <= 46; y++) { const dx = (x - vx) / 9.5, dy = (y - 42) / 4.6; if (dx * dx + dy * dy <= 1 && bell.on(x, y)) body.set(x, y, DARK); }
  for (let x = vx - 10; x <= vx + 10; x++) if (bell.on(x, 36)) body.set(x, 36, BRD[1]);
  const glowEye = P.row === 'telegraph' || P.flash > .3;
  for (const ex of [vx - 1, vx + 5]) { body.set(ex, 42, PALE); body.set(ex + 1, 42, PALE); body.set(ex, 41, hex('#f2c77a')); body.set(ex + 1, 41, hex('#c89051')); body.set(ex, 43, hex('#8fd9c4')); }
  for (let x = vx - 3; x <= vx + 7; x += 2) if (bell.on(x, 45)) body.set(x, 45, BRD[1]);
  shade(body, crown, GOLD);
  shade(body, armR, BRD, tex);
  shade(body, hand, ramp('#3a2e30'));
  shade(body, handle, WOOD); shade(body, mhead, BR, tex); fill(body, mband, IRON[2]);
  // mallet head rim shine
  body.set(Math.round(tip[0] - perp[0] * 8), Math.round(tip[1] - perp[1] * 8), BR[4]);
  cracks(body, { n: 9, seed: 21, x0: cx - 18, y0: 30, x1: cx + 18, y1: 62, len: 16 }); cracks(body, { n: 5, seed: 33, x0: cx - 20, y0: 66, x1: cx + 20, y1: 74, len: 8, col: BRD[0] });
  outline(body, DARK, true); grit(body, { desat: .32, dark: .12, seed: 7 });

  // death: split along seam, halves slump apart, brass flakes
  let out = body;
  if (row === 'death') {
    const Lh = new Img(W, H), Rh = new Img(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = body.get(x, y); if (c) (x < cx + 1 ? Lh : Rh).set(x, y, c); }
    const sy = 1 - .5 * P.fall;
    out = new Img(W, H);
    out.blit(warp(Lh, { fy, cx, dx: -P.fall * 6, tilt: -P.fall * 7, sy })); out.blit(warp(Rh, { fy, cx, dx: P.fall * 4, tilt: P.fall * 5, sy }));
    const gl = Math.sin(clamp(P.t * 2.2) * Math.PI);
    for (let y = 30; y < 84; y++) for (let k = 0; k < 2; k++) if (gl > .1) out.blend(cx + k, y * sy + fy * (1 - sy), MINT, gl * .9);
    glow(out, cx, 50, 26, MINT, gl * .5, 34);
    for (let i = 0; i < 18; i++) { const q = clamp(P.t * 1.6 - noise(i, 1, 4) * .5); if (q <= 0 || q >= 1) continue; out.set(cx + (noise(i, 2, 4) - .5) * 34, 40 + q * 38 + noise(i, 3, 4) * 4, BR[2 + (i & 1)]); }
  } else out = warp(body, { fy, cx, tilt: P.tilt, dy: P.bob });

  const fx = new Img(W, H);
  if (row === 'idle') { const a = (Math.sin(P.ph) + 1) / 2; glow(fx, cx + 2, 40, 22, GOLD[3], .22 * a, 20); }
  if (row === 'telegraph') {
    glow(fx, cx + 3, 40, 18 + P.e * 8, hex('#f2c77a'), .2 * P.e, 16 + P.e * 6);
    for (let k = 0; k < 3; k++) { const r = ((P.e * 3 + (3 - k)) % 3) / 3, a = P.e * (1 - r) * .85; ring(fx, cx, fy - 1, 12 + r * 26, 3 + r * 5, k === 0 ? RUST : PALE, a); }
  }
  if (row === 'active') { const u = clamp((f - 3) / 8); for (let k = 0; k < 3; k++) { const r = clamp(u * 1.3 - k * .22); if (r > 0 && r < 1) ring(fx, cx + 14, fy - 4, 4 + r * 22, 2 + r * 4, PALE, (1 - r) * .9, [-.4, TAU * .5 + .4]); } }
  if (row === 'recover') for (const sd of [-1, 1]) motes(fx, { seed: sd + 4, n: 6, cx: cx + sd * 18, cy: 62, rx: 3, ry: 18, t: P.t * 2, col: hex('#dfe9e6'), a: .7 });
  const outImg = new Img(W, H);
  shadowOval(outImg, cx, fy - 1, 27 + P.fall * 6, 4);
  outImg.blit(out);
  if (P.flash > 0) tint(outImg, RUST, P.flash * .75);
  over(outImg, fx);
  img.blit(outImg);
}
