// Lamprey: vertical S-curve teal eel with ringed sucker mouth. Faces right. Spine-driven rig.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { frameParams, finish, tex, RUST, lerp, sm } from './_rig.mjs';

const TEAL = ramp('#5fb3a8', { shadow: '#10203a' }), BELLY = ramp('#a4ebce', { shadow: '#2a4a60' });
const TOOTH = hex('#f4fff4'), DARK = hex('#0a1420');

export function paintLamprey(img, row, f, n) {
  const fx = [], p = frameParams(row, f, n), { ph, wind, strike, slump, d } = p, W = img.w, H = img.h, body = new Img(W, H), fy = 58, cx = 28;
  // params: H height, A amplitude, waves, speed, flat (0 vertical .. 1 horizontal), open mouth, lie (0..1 rest on ground)
  let Ht = 38, A = 4, K = 1.0, Ph = ph, flat = 0, mouth = .25 + .25 * Math.sin(ph), hd = 0, lie = 0, curl = 0;
  if (row === 'walk') { A = 5; K = 1.4; Ph = ph * 2; Ht = 36; mouth = .4 + .3 * Math.sin(ph * 4); }
  if (row === 'telegraph') { Ht = 38 - wind * 15; A = 4 + wind * 5; K = 1 + wind * .8; Ph = ph * 2 * (1 - wind * .6); mouth = .5 + wind * .5; hd = -wind * 4; }
  if (row === 'active') { const e = sm(p.t / .25); flat = sm((p.t - .04) / .22) * (1 - sm((p.t - .78) / .22)); Ht = lerp(23, 38, e); A = lerp(9, 4, e) * (1 - flat) + .6; K = lerp(1.8, 1, e); mouth = .8; Ph = ph * 3 * e + 2; hd = lerp(-4, 0, e); }
  if (row === 'recover') { Ht = 22 - slump * 4; A = 6; K = .8; Ph = 1.2; curl = slump; mouth = .15 + .15 * Math.sin(ph * 2); }
  if (row === 'death') { lie = sm(Math.min(1, d * 1.6)); Ht = 38 - d * 6; A = 4 * (1 - lie) + 2; mouth = .1; Ph = ph * 2 - d * 4; flat = lie; }
  const N = 26, pts = [], rs = [];
  for (let i = 0; i <= N; i++) {
    const s = i / N, env = Math.sin(Math.min(1, s * 1.15) * Math.PI * .5) * (.25 + .75 * s);
    let vx = cx + A * Math.sin(s * K * Math.PI * 2 - Ph) * env + (s > .8 ? ((s - .8) / .2) ** 2 * (4 + hd) : 0);
    let vy = fy - 3 - s * Ht;
    if (curl) { const q = s * Math.PI * 1.7 + .6; vx = lerp(vx, cx - 2 + Math.cos(q + 3) * 8 * (1 - s * .4), curl); vy = lerp(vy, fy - 10 + Math.sin(q + 3) * -7 * (1 - s * .35) + s * 2, curl); }
    const L = row === 'death' ? 28 : row === 'active' ? 33 : 40;
    const hxp = cx - L / 2 + s * L + Math.sin(Ph * 1 + s * 6) * 1.2 * (row === 'active' ? 1 : 0), hyp = fy - (row === 'death' ? 5 : 16) + Math.sin(s * K * 6 - Ph) * (row === 'death' ? 2 * (1 - d * .5) : .8) * (1 - lie * 0);
    const cxv = lerp(vx, hxp, flat), cyv = lerp(vy, hyp, flat);
    pts.push([cxv, cyv]); rs.push((1.8 + 3.2 * Math.sin(Math.min(1, s * 1.1) * Math.PI * .9) ** .5) * (s > .93 ? 1.1 : 1) * (row === 'death' ? 1 - d * .25 : 1));
  }
  const bm = new Mask(W, H), bl = new Mask(W, H), fin = new Mask(W, H);
  for (let i = 0; i < N; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; bm.limb(x0, y0, rs[i], x1, y1, rs[i + 1]);
    const tx = x1 - x0, ty = y1 - y0, L = Math.hypot(tx, ty) || 1, nx = -ty / L, ny = tx / L;
    bl.limb(x0 + nx * rs[i] * .62, y0 + ny * rs[i] * .62, rs[i] * .42, x1 + nx * rs[i + 1] * .62, y1 + ny * rs[i + 1] * .62, rs[i + 1] * .42);
    if (i % 2 === 0 && i > 2 && i < N - 3) fin.limb(x0 - nx * rs[i] * 1, y0 - ny * rs[i] * 1, .6, x0 - nx * (rs[i] + 2.2), y0 - ny * (rs[i] + 2.2), .5);
  }
  bl.clip(bm);
  const bands = (x, y) => (noise(x, y, 31) > .9 ? -1 : 0) + (((x + y) % 9 === 0 && noise(x, y, 32) > .3) ? -1 : 0);
  shade(body, fin, ramp('#3f8f85', { shadow: '#10203a' }), null);
  shade(body, bm, TEAL, (x, y) => bands(x, y) + (noise(x, y, 33) > .96 ? 1 : 0));
  shade(body, bl, BELLY, tex(34));
  // belly ring segments
  for (let i = 3; i < N - 2; i += 3) { const [x, y] = pts[i]; if (bl.on(Math.round(x + rs[i] * .62), Math.round(y))) body.set(x + rs[i] * .6, y, BELLY[1]); }
  // head: eyes + gill spots + sucker mouth
  const [hx, hy] = pts[N], [px, py] = pts[N - 4], hr = rs[N];
  for (let k = 1; k <= 4; k++) { const [gx, gy] = pts[N - 3 - k * 2]; body.set(gx + 1, gy, TEAL[0]); body.set(gx + 2, gy, TEAL[1]); }
  const mx = hx + hr * .9, my = hy, mh = 3 + mouth * 3.5;
  const mm = new Mask(W, H); mm.ellipse(mx + 1, my, 2.6 + mouth * .6, mh); fill(body, mm, DARK);
  const rim = [], steps = 12; for (let k = 0; k < steps; k++) { const q = k / steps * Math.PI * 2; rim.push([mx + 1 + Math.cos(q) * (2.6 + mouth * .6), my + Math.sin(q) * mh]); }
  rim.forEach(([x, y], k) => body.set(x, y, k % 2 ? TOOTH : BELLY[2]));
  for (let k = 0; k < 6; k++) { const q = k / 6 * Math.PI * 2 + .3; body.set(mx + 1 + Math.cos(q) * (1.5 + mouth * .3), my + Math.sin(q) * (mh - 1.6), TOOTH); }
  if (wind > .35) { body.set(mx + 1, my, RUST); body.set(mx + 1, my + 1, RUST); }
  else if (row !== 'death') body.set(mx + 1, my, hex('#5a1e30'));
  const ec = wind > .35 || row === 'active' ? RUST : hex('#e8fff4');
  if (d < .6) { body.set(hx + 0, hy - hr * .55, ec); body.set(hx + 1, hy - hr * .55, ec); body.set(hx + 0, hy - hr * .55 + 1, hex('#10203a')); }
  if (row === 'active' && strike > .3) for (let k = 0; k < 3; k++) for (let j = 0; j < 4; j++) body.set(pts[0][0] - 3 - j * 1.6 - strike * 1, fy - 16 + (k - 1) * 4, j < 2 ? hex('#e8fff4') : BELLY[3]);
  if (flat < .5) for (let k = 0; k < 2; k++) { const r = 7 + k * 4 + (Math.sin(ph * 1 + k) * 1.2), a = .45 - k * .17; for (let q = 0; q < 30; q++) { const g = q / 30 * Math.PI * 2; fx.push([pts[0][0] + Math.cos(g) * r, fy + Math.sin(g) * r * .26, [164, 235, 206, 255], a * (.5 + .5 * Math.abs(Math.cos(g)))]); } }
  finish(img, body, p, cx, fy, { shadow: row === 'death' ? 17 : 11, flatten: false, fx });
}
