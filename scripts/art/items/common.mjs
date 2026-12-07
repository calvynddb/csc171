// Shared helpers for item / weapon / FX painters. Palettes run dark -> light (last = hot core).
import { Img, Mask, ramp, shade, hex, noise } from '../paint.mjs';
export { Img, Mask, ramp, shade, hex, noise };
const H = (a) => a.map(hex);
export const PAL = {
  gold: H(['#6b3f26', '#b8742f', '#f2c77a', '#ffe9b0', '#fffbe8']),
  teal: H(['#173f4d', '#2f8590', '#7ad1bf', '#c2f4e6', '#f4fffb']),
  rust: H(['#4e1a28', '#a83f3c', '#ff967a', '#ffcaa6', '#fff1e2']),
  coral: H(['#7a3a52', '#c06070', '#ff9a8a', '#ffd2c0', '#fff4ea']),
  smoke: H(['#3c3a44', '#6f6c78', '#a7a5ae', '#d8d6dc']),
  dust: H(['#6e5d50', '#a08c76', '#d3bf9f', '#f0e2c6']),
  dark: hex('#0d0a14'),
};
export const px = (img, x, y, c, a = 255) => img.set(x, y, [c[0], c[1], c[2], a]);
/** Paint a shaded part: build(mask) draws shapes; colour from `base` via 5-tone ramp. Returns the mask. */
export function part(img, build, base, o = {}) {
  const m = new Mask(img.w, img.h); build(m);
  const t = new Img(img.w, img.h); shade(t, m, ramp(base, o.ramp), o.tex); img.blit(t); return m;
}
export const line = (img, x0, y0, x1, y1, c, a = 255) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let s = 0; s <= n; s++) { const t = n ? s / n : 0; px(img, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, c, a); } };
/** Stepped radial disc: crisp bands, outer = pal[0], core = last. */
export function disc(img, cx, cy, r, pal, o = {}) {
  for (let y = Math.floor(cy - r); y <= Math.ceil(cy + r); y++) for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
    const d = Math.hypot(x + .5 - cx, (y + .5 - cy) * (o.sy ?? 1)); if (d > r) continue;
    if (o.keep !== undefined && noise(x, y, o.seed ?? 0) > o.keep) continue;
    px(img, x, y, pal[Math.min(pal.length - 1, Math.floor((1 - d / r) * pal.length))], o.a ?? 255);
  }
}
/** Ring band; outer edge brightest. ry squashes to an ellipse. */
export function ring(img, cx, cy, r, th, pal, o = {}) {
  const ry = o.ry ?? r;
  for (let y = Math.floor(cy - ry - 1); y <= Math.ceil(cy + ry + 1); y++) for (let x = Math.floor(cx - r - 1); x <= Math.ceil(cx + r + 1); x++) {
    const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy * r / ry); if (d > r || d < r - th) continue;
    if (o.keep !== undefined && noise(x, y, o.seed ?? 0) > o.keep) continue;
    let i = Math.round((1 - (r - d) / th) * (pal.length - 1)); if (dx + dy < 0) i++;
    px(img, x, y, pal[Math.max(0, Math.min(pal.length - 1, i))], o.a ?? 255);
  }
}
export function arc(img, cx, cy, r, a0, a1, c, th = 1) {
  const n = Math.ceil(Math.abs(a1 - a0) * r * 2) + 1;
  for (let s = 0; s <= n; s++) { const a = a0 + (a1 - a0) * s / n; for (let k = 0; k < th; k++) px(img, cx + Math.cos(a) * (r + k), cy + Math.sin(a) * (r + k), c); }
}
/** 4-point sparkle star with bright core. */
export function star(img, cx, cy, len, pal, diag = true) {
  px(img, cx, cy, pal[pal.length - 1]);
  for (let i = 1; i <= len; i++) { const c = pal[Math.max(0, pal.length - 1 - Math.ceil(i * (pal.length - 1) / len))];
    px(img, cx + i, cy, c); px(img, cx - i, cy, c); px(img, cx, cy + i, c); px(img, cx, cy - i, c); }
  if (diag) for (let i = 1; i <= Math.floor(len / 2); i++) { const c = pal[Math.max(0, pal.length - 2 - i)];
    px(img, cx + i, cy + i, c); px(img, cx - i, cy + i, c); px(img, cx + i, cy - i, c); px(img, cx - i, cy - i, c); }
}
export const rotPts = (pts, a, ox = 0, oy = 0) => pts.map(([x, y]) => [ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a)]);
/** Fill polygon with a flat colour (no shading). */
export function polyFill(img, pts, c, a = 255) { const m = new Mask(img.w, img.h); m.poly(pts); for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (m.on(x, y)) px(img, x, y, c, a); }
/** Nearest-neighbour rotate (deg) + uniform scale, then centre content bbox in the cell. */
export function rotateCentered(src, deg, sc = 1) {
  const a = deg * Math.PI / 180, cx = src.w / 2, cy = src.h / 2, o = new Img(src.w, src.h);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) {
    const dx = (x + .5 - cx) / sc, dy = (y + .5 - cy) / sc, sx = dx * Math.cos(-a) - dy * Math.sin(-a) + cx, sy = dx * Math.sin(-a) + dy * Math.cos(-a) + cy;
    const c = src.get(Math.floor(sx), Math.floor(sy)); if (c) o.set(x, y, c);
  }
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1; for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) if (o.has(x, y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const r = new Img(o.w, o.h); r.blit(o, Math.round(o.w / 2 - (x0 + x1 + 1) / 2), Math.round(o.h / 2 - (y0 + y1 + 1) / 2)); return r;
}
/** Dark outline, 4-neighbour. */
export function edge(img, diag = false) { const add = []; for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) { if (img.has(x, y)) continue;
  if ([[1, 0], [-1, 0], [0, 1], [0, -1], ...(diag ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [])].some(([dx, dy]) => img.has(x + dx, y + dy))) add.push([x, y]); }
  for (const [x, y] of add) img.set(x, y, PAL.dark); return img; }
