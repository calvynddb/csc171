// Shared helpers for boss/NPC painters: pose curves, warp, tint, glow, motes.
import { Img, noise, hex } from '../paint.mjs';
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const RUST = hex('#ff967a'), MINT = hex('#a4ebce'), PALE = hex('#fff3c2');

/** Shared animation curves for boss rows (12 frames each). */
export function pose(row, f, n = 12) {
  const t = f / n, ph = t * TAU;
  const P = { t, ph, bob: 0, tilt: 0, raise: .1, act: 0, flash: 0, shake: 0, step: 0, fall: 0, drop: 0, e: 0 };
  if (row === 'idle') { P.bob = Math.sin(ph) * 1.3; P.raise = .1 + .05 * Math.sin(ph); }
  if (row === 'walk') { P.step = Math.sin(ph); P.bob = -Math.abs(Math.sin(ph)) * 2; P.tilt = Math.sin(ph) * 3; P.raise = .2; }
  if (row === 'telegraph') { P.e = ease(f / 7); P.raise = .1 + .9 * P.e; P.flash = f >= 5 ? (f % 2 ? .62 : .14) : .12 * P.e; P.shake = P.e > .9 ? 1 : 0; P.bob = -P.e * 2; }
  if (row === 'active') { P.act = ease(f / 3); P.raise = 1; P.tilt = 5 * P.act * (1 - clamp((f - 3) / 8)); P.shake = f >= 3 ? Math.max(0, 1 - (f - 3) / 7) : 0; P.bob = P.act * 2; P.flash = f === 3 ? .5 : 0; }
  if (row === 'recover') { P.drop = 1 - .8 * t; P.act = Math.max(0, 1 - t * 1.15); P.raise = .1; P.bob = 2 * P.drop; P.tilt = 2 * P.drop; }
  if (row === 'death') { P.fall = ease(t * 1.25); P.raise = 0; }
  return P;
}

/** Reposition: x-shear tilt (px per 60 above fy), scale sx/sy about (cx,fy), shift dx/dy. */
export function warp(img, { fy = 88, cx = img.w / 2, tilt = 0, sx = 1, sy = 1, dx = 0, dy = 0 } = {}) {
  const o = new Img(img.w, img.h);
  for (let y = 0; y < img.h; y++) {
    const srcY = Math.round(fy - (fy - (y - dy)) / sy), shift = tilt * (fy - (y - dy)) / 60;
    for (let x = 0; x < img.w; x++) { const c = img.get(Math.round(cx + (x - shift - dx - cx) / sx), srcY); if (c) o.set(x, y, c); }
  }
  return o;
}
/** Rotate about pivot (nearest neighbour). */
export function rotate(img, px, py, a) {
  const o = new Img(img.w, img.h), c = Math.cos(a), s = Math.sin(a);
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const u = x - px, v = y - py; const k = img.get(Math.round(px + u * c + v * s), Math.round(py - u * s + v * c)); if (k) o.set(x, y, k); }
  return o;
}
export function tint(img, col, a) { if (a <= 0) return; for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const p = img.get(x, y); if (p) img.set(x, y, [0, 1, 2].map((i) => Math.round(p[i] + (col[i] - p[i]) * a)).concat(255)); } }
/** Soft stepped radial glow (dithered edge keeps pixel look) drawn onto img. */
export function glow(img, cx, cy, r, col, a = .5, ry = r) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    const d = Math.hypot((x - cx) / r, (y - cy) / ry); if (d >= 1) continue;
    const k = (1 - d) ** 1.6 * a; if (k < .06) continue;
    if (k < .16 && (x + y) & 1) continue;
    ablend(img, x, y, col, Math.min(1, k));
  }
}
/** Ellipse ring (pixel). */
export function ring(img, cx, cy, rx, ry, col, a = 1, arc = [0, TAU]) {
  const n = Math.ceil((rx + ry) * 4); for (let i = 0; i <= n; i++) { const th = arc[0] + (arc[1] - arc[0]) * i / n; ablend(img, Math.round(cx + Math.cos(th) * rx), Math.round(cy + Math.sin(th) * ry), col, a); }
}
/** Particles. mode 'up' drifts up and loops; 'in' converges on (cx,cy). */
export function motes(img, { seed = 1, n = 12, cx, cy, rx = 20, ry = 20, t = 0, col, mode = 'up', a = .9, loop = 1 }) {
  for (let i = 0; i < n; i++) {
    const ph = (noise(i, 1, seed) + t * loop) % 1, ang = noise(i, 2, seed) * TAU, rr = .35 + noise(i, 3, seed) * .65;
    let x, y;
    if (mode === 'in') { const k = 1 - ph; x = cx + Math.cos(ang) * rx * rr * k; y = cy + Math.sin(ang) * ry * rr * k; }
    else { x = cx + (noise(i, 4, seed) - .5) * 2 * rx + Math.sin(ph * 6 + i) * 2; y = cy + ry * .5 - ph * ry * 1.6; }
    const fade = mode === 'in' ? Math.min(1, ph * 3) : Math.min(1, ph * 4, (1 - ph) * 3);
    ablend(img, x, y, col, a * fade); if (i % 3 === 0) ablend(img, x, y - 1, col, a * fade * .5);
  }
}
/** Oval ground shadow. */
export function shadowOval(img, cx, fy, rx, ry = 3.5, a = 105) { for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / rx) ** 2 + (y / ry) ** 2 <= 1) { const p = img.get(Math.round(cx + x), Math.round(fy + y)); if (!p) img.set(cx + x, fy + y, [8, 6, 16, a]); } }
/** Fill rows of a symmetrical (or offset) profile: w(y) half width. */
export function rows(mask, cx, y0, y1, w, off = () => 0) { for (let y = y0; y <= y1; y++) { const hw = w(y), o = off(y); mask.rect(cx + o - hw, y, cx + o + hw, y + 1); } }
/** Alpha-composite src over dst (Img.blit overwrites, so translucent fx need this). */
export function over(dst, src) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const k = src.i(x, y), a = src.d[k + 3]; if (!a) continue; if (a === 255) dst.set(x, y, [src.d[k], src.d[k + 1], src.d[k + 2], 255]); else ablend(dst, x, y, [src.d[k], src.d[k + 1], src.d[k + 2]], a / 255); } }

/** Alpha-correct blend: keeps translucency over empty/translucent pixels (Img.blend turns them opaque). */
export function ablend(img, x, y, c, a) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= img.w || y >= img.h) return; const k = img.i(x, y), pa = img.d[k + 3] / 255, oa = a + pa * (1 - a); if (oa <= 0) return; for (let i = 0; i < 3; i++) img.d[k + i] = Math.round((c[i] * a + img.d[k + i] * pa * (1 - a)) / oa); img.d[k + 3] = Math.round(oa * 255); }
/** Gritty finish: desaturate toward luminance, darken, add wear specks. Applies to opaque pixels only. */
export function grit(img, { desat = .3, dark = .1, seed = 1 } = {}) {
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { const k = img.i(x, y); if (img.d[k + 3] < 255) continue;
    const l = img.d[k] * .3 + img.d[k + 1] * .55 + img.d[k + 2] * .15, w = noise(x, y, seed);
    const dk = 1 - dark - (w > .955 ? .22 : 0) + (w < .012 ? .18 : 0);
    for (let i = 0; i < 3; i++) img.d[k + i] = Math.max(0, Math.min(255, Math.round((img.d[k + i] + (l - img.d[k + i]) * desat) * dk))); }
}
/** Jagged dark cracks / cloth tears running mostly downward; only paints where img already has pixels. */
export function cracks(img, { n = 6, seed = 1, x0, y0, x1, y1, col = hex('#120a18'), len = 12, drift = 1 }) {
  for (let i = 0; i < n; i++) { let x = x0 + noise(i, 1, seed) * (x1 - x0), y = y0 + noise(i, 2, seed) * (y1 - y0); const L = len * (.5 + noise(i, 3, seed));
    for (let k = 0; k < L; k++) { if (img.has(Math.round(x), Math.round(y))) img.set(x, y, col); y += 1; x += (noise(i, k, seed + 5) - .5) * 2.4 * drift; } }
}
