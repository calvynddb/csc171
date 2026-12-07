// Mirror Crab: wide pale polished shell, two mint claws, stalk eyes, dark scuttling legs.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { pose, finish, mixc, RUST } from './enemy-common.mjs';

const SHELL = ramp('#d0c8a8', { shadow: '#1e1a3c', light: '#ffffff' }), UNDER = ramp('#6a6270', { shadow: '#0e0c1c' });
const CLAW = ramp('#5fb3a8', { shadow: '#0c1a2c', light: '#d8fff0' }), LEG = ramp('#3a4650', { shadow: '#0a0c18' });
const GLINT = hex('#fff1cd');
const tex = (x, y) => (noise(x, y, 3) > 0.9 ? -1 : 0);
const copyMask = (m, ox, oy, keep) => { const o = new Mask(m.w, m.h); for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.on(x, y) && keep(x)) o.put(x + ox, y + oy); return o; };

export function paintMirrorCrab(img, row, f, n) {
  const p = pose(row, f, n), W = img.w, H = img.h, fy = 58, { wind, strike: str, slump: sl, dead } = p;
  p.sx *= 0.76; p.sy *= 0.88;
  const body = new Img(W, H), cx = 32 + (row === 'walk' ? Math.sin(p.ph) * 2 : 0) + str * 3 + p.shake * 0.6;
  const by = fy - 14 + p.bob + sl * 3 + wind * 1;
  const legsM = new Mask(W, H), legsF = new Mask(W, H), under = new Mask(W, H), shell = new Mask(W, H), stalk = new Mask(W, H), armsB = new Mask(W, H), armsF = new Mask(W, H), clawB = new Mask(W, H), clawF = new Mask(W, H), clawBd = new Mask(W, H), clawFd = new Mask(W, H);
  // legs: 4 per visible side, scuttle alternating
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1, k = i % 4, hx = cx + side * (6 + k * 3.2), hy = by + 5, ph = p.ph + k * 1.6 + (side > 0 ? Math.PI : 0);
    const walk = row === 'walk' || row === 'hop' ? Math.sin(ph) : row === 'idle' ? Math.sin(ph + k) * 0.2 : 0, lift = Math.max(0, Math.cos(ph)) * (row === 'walk' ? 3 : 0);
    let fx = hx + side * (9 + k * 1.5) + walk * 3, fyy = fy - 1 - lift;
    if (dead) { fx = hx + side * (4 - dead * 3); fyy = fy - 3 - dead * 8 - (k % 2) * 2; }
    if (sl) fx -= side * sl * 2;
    const kx = hx + side * (7 + k), ky = by - 1 - (k % 2) * 2 + (dead ? dead * 6 : 0);
    const m = k % 2 ? legsF : legsM; m.limb(hx, hy, 1.7, kx, ky + 3, 1.3); m.limb(kx, ky + 3, 1.3, fx, fyy, 0.9);
  }
  under.ellipse(cx, by + 4, 17, 5.5);
  // shell dome (tilts toward player when winding up)
  const tilt = wind * 2.5 + str * 1;
  shell.ellipse(cx + tilt * 0.5, by - 2, 19, 11.5); shell.rect(cx - 19 + tilt * 0.5, by - 1, cx + 19 + tilt * 0.5, by + 4); shell.subtract((() => { const q = new Mask(W, H); q.ellipse(cx, by + 9, 21, 6); return q; })());
  stalk.line(cx + 10, by - 8, cx + 11 + wind, by - 15 - wind * 2, 0.8); stalk.line(cx + 14, by - 7, cx + 16 + wind, by - 14 - wind * 2, 0.8);
  // claws
  const open = row === 'idle' ? 0.32 + 0.22 * Math.sin(p.ph) : row === 'telegraph' ? 0.35 + 0.35 * wind : row === 'active' ? 0.62 * (1 - str) + 0.04 : row === 'recover' ? 0.3 : row === 'walk' ? 0.35 + 0.12 * Math.sin(p.ph * 2) : 0.4;
  const A = -1.1 - 0.35 * wind + 1.15 * str + 2.45 * sl + (dead ? dead * 2.8 : 0) - (row === 'hop' ? 0.2 : 0);
  for (const [sd, am, cm, cmd] of [[-1, armsB, clawB, clawBd], [1, armsF, clawF, clawFd]]) {
    const A2 = sd < 0 ? A - 0.7 * (1 - str) * (1 - sl * 0.6) : A, L = sd < 0 ? 13 : 14;
    const sx = cx + sd * 16 + (sd > 0 ? 0 : 1), sy = by - 3 + sl * 2;
    const ex = sx + Math.cos(A2) * L * (sd < 0 ? 0.9 : 1) + sd * 3, ey = sy + Math.sin(A2) * L * 0.95 - 3;
    am.limb(sx, sy, 3, ex, ey, 3.4);
    cm.ellipse(ex, ey, 7.2, 6.4);
    for (const sg of [-1, 1]) { const ang = A2 + sg * open; cm.limb(ex + Math.cos(A2) * 2, ey + Math.sin(A2) * 2, 4.2, ex + Math.cos(ang) * 14, ey + Math.sin(ang) * 14, 0.8); }
    cmd.ellipse(ex - Math.cos(A2) * 3 + 1, ey - Math.sin(A2) * 3 + 1, 2, 2);
  }
  // draw
  shade(body, legsM, LEG); shade(body, armsB, CLAW, tex); shade(body, clawB, CLAW, (x, y) => tex(x, y) + (noise(x, y, 6) > 0.95 ? 1 : 0));
  shade(body, under, UNDER, tex); shade(body, legsF, LEG);
  fill(body, stalk, LEG[2]);
  for (const [sx, sy] of [[cx + 11 + wind, by - 15 - wind * 2], [cx + 16 + wind, by - 14 - wind * 2]]) for (const [dx, dy, c] of [[0, 0, GLINT], [1, 0, SHELL[3]], [0, -1, GLINT], [-1, 0, SHELL[2]], [0, 1, SHELL[1]]]) body.set(sx + dx, sy + dy, c);
  // shell, with halves splitting on death
  const sp = dead > 0.15 ? (dead - 0.15) * 9 : 0, dull = sl * 0.5;
  const parts = sp > 0 ? [copyMask(shell, -Math.round(sp), Math.round(sp * 0.5), (x) => x < cx), copyMask(shell, Math.round(sp), -Math.round(sp * 0.4), (x) => x >= cx)] : [shell];
  for (const part of parts) {
    const glintPos = row === 'idle' ? (f * 5 - 8) : row === 'telegraph' ? 6 + wind * 8 : row === 'walk' ? f * 5 : 4;
    shade(body, part, SHELL, (x, y) => {
      const dx = x - cx, dy = y - by, ridge = Math.abs(((dx * 0.6 + dy * 1.0) % 9 + 9) % 9 - 4.5) < 0.5 && dy < 3 ? -1 : 0;
      const band = ((x - y * 0.9 - glintPos + 400) % 34), g = band < 3 ? 2 : band < 5 ? 1 : 0;
      return tex(x, y) + (g ? g : ridge) + (wind > 0.5 && band < 9 ? 1 : 0);
    });
  }
  // dull / white-out colour shifts on shell
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (shell.on(x, y) || sp) { const c = body.get(x, y); if (c && (parts[0].on(x, y) || (parts[1] && parts[1].on(x, y)))) body.set(x, y, mixc(mixc(c, hex('#ffffff'), wind * 0.4), hex('#6a6a78'), dull)); }
  if (sp === 0) { // facet rim + crack hints
    for (let a = -2.6; a < -0.4; a += 0.5) body.set(cx + Math.cos(a) * 15, by - 2 + Math.sin(a) * 9.5, SHELL[4]);
  } else for (let y = by - 12; y < by + 5; y++) { body.set(cx + (y % 3) - 1 - Math.round(sp), y, hex('#0b0912')); body.set(cx + (y % 3) - 1 + Math.round(sp), y, hex('#0b0912')); }
  shade(body, armsF, CLAW, tex); shade(body, clawF, CLAW, (x, y) => tex(x, y) + (noise(x, y, 6) > 0.95 ? 1 : 0));
  // claw highlight streak and inner tone
  for (const [m, am] of [[clawB, 0], [clawF, 1]]) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.on(x, y) && m.on(x - 1, y - 1) && !m.on(x - 2, y - 2) && noise(x, y, 11) > 0.35) body.set(x, y, CLAW[4]);
  finish(img, body, p, { cx, shadowRx: 21 });
  if (row === 'active' && str > 0.6) { const sx = cx + 22 + str * 4, sy = by - 8; for (const [dx, dy, c] of [[0, 0, '#ffffff'], [1, 0, '#fff1cd'], [-1, 0, '#fff1cd'], [0, 1, '#fff1cd'], [0, -1, '#fff1cd'], [2, -2, '#a4ebce'], [-2, 2, '#a4ebce'], [3, 1, '#a4ebce'], [-2, -2, '#a4ebce']]) img.set(sx + dx, sy + dy, hex(c)); }
}
