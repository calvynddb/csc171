// Silt Mortar: stationary clay mortar on a mossy mud mound, one pale eye, tilting barrel.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { pose, finish, mixc, RUST } from './enemy-common.mjs';

const CLAY = ramp('#8a5a3a', { shadow: '#1a1228', light: '#ffd9a0' }), CLAYD = ramp('#6a4a32', { shadow: '#150f22' }), RIM = ramp('#4a3424', { shadow: '#0c0814' });
const MOSS = ramp('#58715f', { shadow: '#0c1a24', light: '#d8f0b0' }), MUD = ramp('#4a3c34', { shadow: '#0c0a16' }), IRON = ramp('#5c5560', { shadow: '#0e0c1c' });
const EYEC = hex('#fff1cd');
const tex = (x, y) => (noise(x, y, 3) > 0.84 ? -1 : noise(x, y, 4) > 0.93 ? 1 : 0);

export function paintSiltMortar(img, row, f, n) {
  const p = pose(row, f, n), W = img.w, H = img.h, fy = 58, { wind, strike: str, slump: sl } = p;
  if (row === 'walk') { p.step = 0; p.bob = Math.sin(p.ph) * 0.9; } // does not walk: idle-like
  if (row === 'telegraph') { p.sx = 1 + wind * 0.07; p.sy = 1 + wind * 0.06; }
  const body = new Img(W, H), cx = 28 + p.shake * 0.9 + (row === 'walk' ? 0 : 0), sink = str * 1.2 + sl * 1.2;
  const by = fy + sink + p.bob * 0.4;
  const mound = new Mask(W, H), bowl = new Mask(W, H), barrel = new Mask(W, H), rim = new Mask(W, H), inner = new Mask(W, H), hoops = new Mask(W, H), tufts = new Mask(W, H), cap = new Mask(W, H);
  mound.ellipse(cx, by - 8, 25, 9.5); mound.ellipse(cx - 8, by - 12, 12, 6); tufts.ellipse(cx - 20, by - 10, 2, 3); tufts.ellipse(cx - 17, by - 14, 1.5, 3); tufts.ellipse(cx + 20, by - 12, 1.8, 3);
  bowl.ellipse(cx, by - 19, 15, 11); bowl.rect(cx - 14, by - 18, cx + 14, by - 9); cap.rect(cx - 15, by - 11, cx + 15, by - 8);
  // barrel axis
  const a = 0.95 - wind * 0.5 + str * 0.12 + sl * 0.55, L = 17 - str * 4 - sl * 2, b0 = [cx + 1, by - 24], d = [Math.sin(a), -Math.cos(a)], pp = [Math.cos(a), Math.sin(a)];
  const m = [b0[0] + d[0] * L, b0[1] + d[1] * L];
  barrel.limb(b0[0], b0[1], 6.5, m[0], m[1], 8.2);
  rim.ellipse(m[0], m[1], 9, 9); inner.ellipse(m[0] + d[0] * 0.8, m[1] + d[1] * 0.8, 6, 6);
  for (const u of [0.28, 0.6]) { const c = [b0[0] + d[0] * L * u, b0[1] + d[1] * L * u], r = 7 + 2 * u; hoops.line(c[0] - pp[0] * r, c[1] - pp[1] * r, c[0] + pp[0] * r, c[1] + pp[1] * r, 1); }
  hoops.clip(barrel);

  shade(body, mound, MOSS, (x, y) => tex(x, y) + (noise(x >> 1, y >> 1, 8) > 0.82 ? -1 : 0));
  fill(body, tufts, MOSS[3]);
  shade(body, bowl, CLAY, (x, y) => tex(x, y) + ((x + (y >> 1)) % 9 === 0 ? -1 : 0));
  shade(body, cap, CLAYD, tex); for (let x = cx - 13; x < cx + 14; x += 4) body.set(x, by - 9, IRON[4]);
  shade(body, barrel, CLAY, (x, y) => tex(x, y));
  shade(body, hoops, IRON); shade(body, rim, RIM);
  // mouth interior with warning glow
  const glowC = mixc(hex('#150c14'), RUST, p.flash * 0.9);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (inner.on(x, y)) { const dd = Math.hypot(x - m[0] - d[0] * 0.8, y - m[1] - d[1] * 0.8); body.set(x, y, dd < 3 && p.flash > 0.3 ? mixc(glowC, hex('#fff1cd'), 0.35) : glowC); }
  // brim highlight rivets
  for (let k = 0; k < 6; k++) { const an = a + Math.PI * 0.5 + k * 0.45 - 0.9 + Math.PI; body.set(m[0] + Math.cos(an - Math.PI / 2) * 7.7, m[1] + Math.sin(an - Math.PI / 2) * 7.7, IRON[4]); }
  // eye in the mud
  const ex = cx + 10, ey = by - 9, blink = (row === 'idle' && (f === 6 || f === 7)) ? 1 : 0, lid = Math.max(blink * 7, row === 'recover' ? 4.5 * sl : 0, row === 'telegraph' ? -1 : 0);
  for (let y = -5; y <= 5; y++) for (let x = -6; x <= 6; x++) if ((x / 6) ** 2 + (y / 4.8) ** 2 <= 1) {
    const edge = (x / 6) ** 2 + (y / 4.8) ** 2 > 0.62, isLid = y + 5 < lid;
    body.set(ex + x, ey + y, isLid ? MUD[1] : edge ? mixc(EYEC, hex('#5a4a50'), 0.55) : EYEC);
  }
  if (lid < 6) for (const [dx, dy] of [[2, 0], [3, 0], [2, 1], [3, 1], [4, 0]]) if (dy + 5 >= lid) body.set(ex + dx + Math.round(wind), ey + dy, p.flash > 0.4 ? mixc(hex('#3a1018'), RUST, 0.5) : hex('#1a1220'));
  body.set(ex + 1, ey - 2, hex('#ffffff'));
  // bubbles on the mound
  for (let i = 0; i < 3; i++) { const u = (p.t * (row === 'idle' ? 1 : 2) + i / 3) % 1, bx = cx - 18 + i * 7, bb = by - 8 - i % 2 * 3; if (u < 0.7) { const r = u < 0.4 ? 1 : 2; for (let k = -r; k <= r; k++) { body.set(bx + k, bb - r, MOSS[4]); body.set(bx + k, bb + r, MOSS[3]); body.set(bx - r, bb + k, MOSS[4]); body.set(bx + r, bb + k, MOSS[3]); } } else body.set(bx, bb - 3, MOSS[4]); }
  // drips while winding up / recovering
  if (row === 'telegraph' || row === 'recover') for (let i = 0; i < 4; i++) { const u = (p.t * 2 + i * 0.27) % 1, dx = cx - 10 + i * 8; body.set(dx, by - 12 + u * 9, CLAY[3]); body.set(dx, by - 13 + u * 9, CLAY[2]); }
  finish(img, body, p, { cx, shadowRx: 24 });
  // recoil puff + mud shell
  if (row === 'active') {
    for (let i = 0; i < 7; i++) { const an = -1.1 + i * 0.35, r = 3 + p.t * 13 + noise(i, 1) * 3, a2 = 0.6 * (1 - p.t); img.blend(m[0] + d[0] * 4 + Math.cos(an) * r, m[1] + d[1] * 4 + Math.sin(an) * r * 0.8, hex('#b99a78'), a2); img.blend(m[0] + d[0] * 4 + Math.cos(an) * r * 0.7 + 1, m[1] + d[1] * 4 + Math.sin(an) * r * 0.6, hex('#8c7258'), a2); }
    if (p.t > 0.04 && p.t < 0.75) { const s = 6 + p.t * 34, sx = m[0] + d[0] * s, sy = m[1] + d[1] * s + Math.sin(p.t * 3) * -2; const sh = new Mask(W, H); sh.ellipse(sx, sy, 3.2, 3.2); const t2 = new Img(W, H); shade(t2, sh, MUD); t2.set(sx - 1, sy - 1, CLAY[4]); img.blit(t2); }
  }
  if (row === 'death') { const r = 6 + 17 * p.dead; for (let x = -Math.ceil(r); x <= r; x++) for (let y = -3; y <= 3; y++) { const q = (x / r) ** 2 + (y / 3) ** 2; if (q <= 1 && q > 0.55) img.blend(cx + x, fy + y, p.dead > 0.5 ? mixc(hex('#58715f'), hex('#a4ebce'), 0.3) : MUD[2], 0.8 * (1 - p.dead * 0.6)); else if (q <= 0.55) img.blend(cx + x, fy + y, MUD[1], 0.8 * (1 - p.dead * 0.6)); } }
}
