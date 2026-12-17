// Shared helpers for environment painters.
import { hex, noise } from '../paint.mjs';
export const H = hex;
export const cl = (v) => Math.max(0, Math.min(255, Math.round(v)));
export const mix = (a, b, t) => [cl(a[0] + (b[0] - a[0]) * t), cl(a[1] + (b[1] - a[1]) * t), cl(a[2] + (b[2] - a[2]) * t), 255];
export const mul = (c, k) => [cl(c[0] * k), cl(c[1] * k), cl(c[2] * k), 255];
export const sm = (t) => t * t * (3 - 2 * t);
const wrap = (i, n) => ((i % n) + n) % n;

/** Value noise on a 32px torus: lattice spacing `per` px (must divide 32). Seamless when tiled. */
export function vn(x, y, per, seed = 0) {
  const n = 32 / per, gx = x / per, gy = y / per, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = sm(gx - x0), fy = sm(gy - y0);
  const h = (i, j) => noise(wrap(i, n), wrap(j, n), seed);
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}
/** Non-wrapped smooth value noise for big scenes. */
export function vnb(x, y, per, seed = 0) {
  const gx = x / per, gy = y / per, x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = sm(gx - x0), fy = sm(gy - y0), h = (i, j) => noise(i, j, seed);
  const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
  return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
}

/** Toroidal voronoi (3x3 stones per 32px tile, fixed layout so every floor variant joins its neighbours). */
const N = 2, S = 32 / N;
const pts = [];
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) pts.push([(noise(i, j, 11) - .5) * .6, (noise(i, j, 12) - .5) * .6]);
export function cobble(x, y) {
  let d1 = 1e9, d2 = 1e9, id = 0, px = 0, py = 0;
  const gi = Math.floor(x / S), gj = Math.floor(y / S);
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
    const ci = gi + di, cj = gj + dj, k = wrap(cj, N) * N + wrap(ci, N);
    const cx = (ci + .5 + pts[k][0]) * S, cy = (cj + .5 + pts[k][1]) * S;
    const d = Math.hypot(x + .5 - cx, y + .5 - cy);
    if (d < d1) { d2 = d1; d1 = d; id = k; px = x + .5 - cx; py = y + .5 - cy; } else if (d < d2) d2 = d;
  }
  return { id, e: d2 - d1, dx: px, dy: py };
}
