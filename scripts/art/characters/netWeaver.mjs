// Net Weaver: dusty-rose spider, 8 thin bent legs, pale-silver net bundle; rears up to spin and throw a net.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { pose, finish, mixc, RUST } from './enemy-common.mjs';

const ROSE = ramp('#c58c8c', { shadow: '#1e1230', light: '#fff0e0' }), LEG = ramp('#4a3a4c', { shadow: '#0a0814', light: '#c8b0c8' }), NET = hex('#d9d2b0'), NETD = hex('#8a8672'), NETG = hex('#f4f0d8');
const tex = (x, y) => (noise(x, y, 3) > 0.88 ? -1 : noise(x, y, 4) > 0.95 ? 1 : 0);
const line = (img, x0, y0, x1, y1, c, a = 1) => { const k = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) + 1; for (let s = 0; s <= k; s++) { const t = s / k; img.blend(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c, a); } };
function netShape(img, cx, cy, r, spin, glow) {
  const c = mixc(NET, NETG, glow);
  for (let i = 0; i < 6; i++) { const a = spin + i * Math.PI / 3; line(img, cx, cy, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.9, c); }
  for (const k of [0.45, 0.8]) for (let i = 0; i < 6; i++) { const a0 = spin + i * Math.PI / 3, a1 = a0 + Math.PI / 3; line(img, cx + Math.cos(a0) * r * k, cy + Math.sin(a0) * r * k * 0.9, cx + Math.cos(a1) * r * k, cy + Math.sin(a1) * r * k * 0.9, k < 0.5 ? NETD : c); }
}

export function paintNetWeaver(img, row, f, n) {
  const p = pose(row, f, n), W = img.w, H = img.h, fy = 58, { wind, strike: str, slump: sl, dead } = p;
  p.sx *= 0.85;
  const body = new Img(W, H), cx = 30 + (row === 'walk' ? Math.sin(p.ph) * 1 : 0) + p.shake * 0.7 - str * 1;
  const by = fy - 17 - wind * 3 + p.bob - sl * -5 + dead * 12 - str * 0 + (row === 'walk' ? 0 : 0);
  const legsB = new Mask(W, H), legsF = new Mask(W, H), abd = new Mask(W, H), head = new Mask(W, H), mark = new Mask(W, H), bundle = new Mask(W, H);
  // 8 legs: index 0-3 right/front, 4-7 left/back; alternate depth layers
  const throwing = row === 'active' ? str : 0;
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? 1 : -1, k = i % 4, hx = cx + side * (2 + k * 0.8) + (side > 0 ? 3 : -2), hy = by + 1 + (k % 2);
    const ph = p.ph + k * 1.57 + (i < 4 ? 0 : Math.PI);
    let fx = cx + side * (11 + k * 4.2), fyy = fy - 1, lift = 0;
    if (row === 'walk') { fx += Math.sin(ph) * 3; lift = Math.max(0, Math.cos(ph)) * 4; }
    if (row === 'idle') { fx += Math.sin(ph + k) * 0.8; lift = Math.max(0, Math.sin(p.ph * 2 + k * 1.3 + (i < 4 ? 0 : 2))) * 2 * (k % 2 ? 1 : 0.4); }
    if (row === 'hop') { fx -= side * 3 * Math.sin(Math.PI * p.t); lift = 3; }
    if (row === 'recover') { fx = cx + side * (8 + k * 4) + Math.sin(p.ph * 3 + k * 2) * 3; lift = Math.max(0, Math.sin(p.ph * 4 + k)) * 3; }
    fyy -= lift;
    let kx = cx + side * (19 + k * 2), ky = by - 12 - (k % 2) * 3 - (row === 'telegraph' ? 0 : 0);
    if (i < 2 && (row === 'telegraph')) { fx = cx + 12 + 3 * wind + Math.cos(p.t * 12 + i * 3) * 2; fyy = by - 12 - wind * 8 - i * 2 + Math.sin(p.t * 12 + i * 3) * 2; kx = hx + 8; ky = by - 7 - wind * 8; }
    if (i < 2 && row === 'active') { fx = cx + 12 + str * 12 + i * 3; fyy = by - 6 - i * 4; kx = hx + 8; ky = by - 4 - i * 3; }
    if (i === 2 && throwing) { fx += str * 6; fyy -= str * 3; }
    if (dead) { fx = hx + side * (5 - dead * 3); fyy = by + 8 + dead * 4 - k; kx = hx + side * (6 - dead * 4); ky = by - 7 + dead * 12; }
    const m = (k + (i < 4 ? 0 : 1)) % 2 ? legsF : legsB;
    m.limb(hx, hy, 1.9, kx, ky, 1.7); m.limb(kx, ky, 1.7, fx, fyy, 1.1); m.ellipse(kx, ky, 2.3, 2.3);
  }
  // body: abdomen (back-left, big), head (front-right), eyes
  const tipAng = -wind * 0.5;
  abd.ellipse(cx - 4, by + 0.5, 9.5, 8); head.ellipse(cx + 6 + wind * 1.5, by - 1.5 - wind * 2, 5.2, 4.8);
  mark.ellipse(cx - 5, by + 1, 2, 3.2);
  // net bundle on the back (hidden while the net is in hand / thrown)
  const inHand = row === 'telegraph' || (row === 'active' && p.t < 0.45);
  if (!inHand) { bundle.ellipse(cx - 8, by - 7, 5, 3.5); bundle.ellipse(cx - 3, by - 8.5, 3.5, 2.5); }
  shade(body, legsB, LEG, tex);
  shade(body, abd, ROSE, (x, y) => tex(x, y) + (((x + y) % 5 === 0 && y > by) ? -1 : 0));
  shade(body, head, ROSE, tex);
  const mk = mixc(hex('#8a5560'), RUST, p.flash * 0.7); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mark.on(x, y) && !(x + y) % 2 && body.has(x, y)) body.set(x, y, mk); for (const [dx, dy] of [[-5, -1], [-5, 1], [-5, 3], [-4, 0], [-6, 0], [-4, 2], [-6, 2]]) body.set(cx + dx, by + dy, mk);
  shade(body, legsF, LEG, tex);
  // eyes: cluster of four pale dots
  const ex = cx + 6 + wind * 1.5, ey = by - 2.5 - wind * 2, ec = p.flash > 0.4 ? mixc(hex('#fff1cd'), RUST, 0.7) : hex('#fff1cd');
  for (const [dx, dy] of [[2, 0], [0, -1], [3, 2], [1, 1]]) { body.set(ex + dx, ey + dy, ec); }
  body.set(ex + 3, ey, hex('#241830'));
  // fangs
  body.set(ex + 4, ey + 4, LEG[4]); body.set(ex + 5, ey + 4, LEG[3]);
  shade(body, bundle, (() => { const r = ramp('#d9d2b0', { shadow: '#2a2440', light: '#ffffff' }); return r; })(), (x, y) => ((x + y) % 3 === 0 ? -1 : 0) + ((x - y) % 4 === 0 ? 1 : 0));
  finish(img, body, p, { cx, shadowRx: 19 });
  // thread/net overlays (drawn after outline; thin so unoutlined reads as silk)
  const hx = cx + 14 + wind * 2, hy = by - 11 - wind * 7;
  if (row === 'telegraph') { netShape(img, hx, hy, 6 + wind * 3, p.t * 16, wind); for (let i = 0; i < 4; i++) img.blend(hx + Math.cos(p.t * 16 + i * 1.57) * (9 + wind * 3), hy + Math.sin(p.t * 16 + i * 1.57) * 8, hex('#f4f0d8'), 0.6 * wind); }
  if (row === 'active') {
    if (p.t < 0.45) { const u = p.t / 0.45, nx = cx + 14 + u * 8, ny = by - 6 - u * 2; netShape(img, nx, ny, 7 + u * 4, p.t * 12, 0.5); }
    else { const u = (p.t - 0.45) / 0.55, nx = Math.min(58, cx + 22 + u * 30), ny = by - 8 + u * 8, r = 10 + u * 5; netShape(img, nx, ny, r, p.t * 6, 0.3); line(img, cx + 8, by - 3, nx - r * 0.6, ny, NET, 0.7); line(img, cx - 2, by - 2, nx - r * 0.3, ny + 3, NETD, 0.5); }
  }
  if (row === 'recover') { for (let i = 0; i < 7; i++) { const a = i * 0.9 + p.ph * 0.3, b = a + 2.2; line(img, cx + Math.cos(a) * 14, by + Math.sin(a) * 9, cx + Math.cos(b) * 11, by + 4 + Math.sin(b) * 9, i % 2 ? NET : NETD, 0.85); } }
  if (row === 'death') { for (let i = 0; i < 6; i++) { const a = i * 1.05, r = 3 + dead * 14; line(img, cx + Math.cos(a) * r, fy - 5 + Math.sin(a) * r * 0.4 + dead * 3, cx + Math.cos(a + 0.8) * (r + 4), fy - 5 + Math.sin(a + 0.8) * (r + 4) * 0.4 + dead * 3, NET, 1 - dead); } }
}
