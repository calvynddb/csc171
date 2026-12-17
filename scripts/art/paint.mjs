// Procedural pixel-art painter. No dependencies: writes PNG with node:zlib.
// Style: dark-fantasy, selective outline, 4-tone cel shading lit from the top-left (see design/art/direction.md).
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]; };
const mix = (a, b, t) => a.map((v, i) => i === 3 ? 255 : Math.round(v + (b[i] - v) * t));
/** Ramp of 5 tones (0 darkest outline-ish .. 4 highlight) from a base colour. Hue-shifts: shadows go cool, lights go warm. */
export function ramp(base, opt = {}) {
  const b = typeof base === 'string' ? hex(base) : base;
  const cool = hex(opt.shadow ?? '#1a1530'), warm = hex(opt.light ?? '#fff0c8');
  return [mix(b, cool, .78), mix(b, cool, .45), b, mix(b, warm, .28), mix(b, warm, .6)];
}

export class Img {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8ClampedArray(w * h * 4); }
  i(x, y) { return (y * this.w + x) * 4; }
  has(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.d[this.i(x, y) + 3] > 0; }
  get(x, y) { if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null; const k = this.i(x, y); return this.d[k + 3] ? [this.d[k], this.d[k + 1], this.d[k + 2], this.d[k + 3]] : null; }
  set(x, y, c) { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= this.w || y >= this.h || !c) return; const k = this.i(x, y); this.d[k] = c[0]; this.d[k + 1] = c[1]; this.d[k + 2] = c[2]; this.d[k + 3] = c[3] ?? 255; }
  /** Alpha-blend a colour with alpha a (0..1). */
  blend(x, y, c, a) { const p = this.get(Math.round(x), Math.round(y)); if (!p) return this.set(x, y, [c[0], c[1], c[2], Math.round(255 * a)]); this.set(x, y, [...mix(p, c, a).slice(0, 3), 255]); }
  copy() { const o = new Img(this.w, this.h); o.d.set(this.d); return o; }
  /** Draw another image on top at (ox,oy), optional mirror. */
  blit(src, ox = 0, oy = 0, flip = false) { for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) { const k = src.i(x, y); if (!src.d[k + 3]) continue; this.set(ox + (flip ? src.w - 1 - x : x), oy + y, [src.d[k], src.d[k + 1], src.d[k + 2], src.d[k + 3]]); } }
}

/** A mask layer: shapes are drawn into it, then `shade` paints it with a ramp. */
export class Mask {
  constructor(w, h) { this.w = w; this.h = h; this.m = new Uint8Array(w * h); }
  on(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h && this.m[y * this.w + x] === 1; }
  put(x, y, v = 1) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.m[y * this.w + x] = v; }
  ellipse(cx, cy, rx, ry, v = 1) { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) this.put(x, y, v); } return this; }
  rect(x0, y0, x1, y1, v = 1) { for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) this.put(x, y, v); return this; }
  poly(pts, v = 1) { let minY = 1e9, maxY = -1e9; for (const p of pts) { minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]); }
    for (let y = Math.floor(minY); y <= Math.ceil(maxY); y++) { const xs = []; const yc = y + .5;
      for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
      xs.sort((p, q) => p - q); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) this.put(x, y, v); }
    return this; }
  /** Thick line (round brush radius r). */
  line(x0, y0, x1, y1, r = .7, v = 1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1; for (let s = 0; s <= n; s++) { const t = s / n; this.ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, v); } return this; }
  /** Limb: tapered capsule from (x0,y0,r0) to (x1,y1,r1). */
  limb(x0, y0, r0, x1, y1, r1, v = 1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2) + 1; for (let s = 0; s <= n; s++) { const t = s / n, r = r0 + (r1 - r0) * t; this.ellipse(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, r, r, v); } return this; }
  subtract(o) { for (let k = 0; k < this.m.length; k++) if (o.m[k]) this.m[k] = 0; return this; }
  clip(o) { for (let k = 0; k < this.m.length; k++) if (!o.m[k]) this.m[k] = 0; return this; }
}

/**
 * Paint a mask onto img with 5-tone cel shading from a ramp. Light from top-left.
 * `tex(x,y)` may return -1/0/+1 to nudge tone (surface texture, stone cracks, cloth folds).
 */
export function shade(img, mask, rp, tex) {
  const { w, h } = mask;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!mask.on(x, y)) continue;
    let t = 2;
    const up = !mask.on(x, y - 1), left = !mask.on(x - 1, y), down = !mask.on(x, y + 1), right = !mask.on(x + 1, y);
    const up2 = !mask.on(x, y - 2) || !mask.on(x - 2, y) || !mask.on(x - 1, y - 1);
    if (up || left) t = 4; else if (up2) t = 3;
    if (down || right) t = 0; else if (!mask.on(x + 1, y + 1) || !mask.on(x, y + 2) || !mask.on(x + 2, y)) t = 1;
    if (tex) t = Math.max(0, Math.min(4, t + (tex(x, y) | 0)));
    img.set(x, y, rp[t]);
  }
}
/** Flat fill (no shading). */
export function fill(img, mask, c) { for (let y = 0; y < mask.h; y++) for (let x = 0; x < mask.w; x++) if (mask.on(x, y)) img.set(x, y, c); }

/** Dark selective outline round the whole sprite: colour = neighbour's darkest tone darkened. 8-neighbour, or 4 for thin. */
export function outline(img, col = hex('#0d0a14'), diag = false) {
  const add = [];
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (img.has(x, y)) continue;
    const n = [[1, 0], [-1, 0], [0, 1], [0, -1], ...(diag ? [[1, 1], [-1, 1], [1, -1], [-1, -1]] : [])].some(([dx, dy]) => img.has(x + dx, y + dy));
    if (n) add.push([x, y]);
  }
  for (const [x, y] of add) img.set(x, y, col);
}
/** Inner outline: darken pixels that touch a pixel of a notably different hue-group (used between parts). */

/** Cheap deterministic hash noise 0..1. */
export const noise = (x, y, s = 0) => { let n = (x * 374761393 + y * 668265263 + s * 1442695041) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967295; };

export function savePng(img, path) {
  mkdirSync(dirname(path), { recursive: true });
  const raw = Buffer.alloc((img.w * 4 + 1) * img.h);
  for (let y = 0; y < img.h; y++) { raw[y * (img.w * 4 + 1)] = 0; Buffer.from(img.d.buffer, y * img.w * 4, img.w * 4).copy(raw, y * (img.w * 4 + 1) + 1); }
  const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
  const crc = (b) => { let c = -1; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(img.w, 0); ihdr.writeUInt32BE(img.h, 4); ihdr[8] = 8; ihdr[9] = 6;
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

/** Sheet builder: rows[] each an array of cell painters (img) => void, or a function (frame)=>Img. */
export function sheet(cw, ch, rowFrames, paintFrame) {
  const cols = Math.max(...rowFrames); const s = new Img(cols * cw, rowFrames.length * ch);
  rowFrames.forEach((n, r) => { for (let f = 0; f < n; f++) { const cell = new Img(cw, ch); paintFrame(cell, r, f, n); s.blit(cell, f * cw, r * ch); } });
  return s;
}
/** Scale up for preview PNGs. */
export function upscale(img, k) { const o = new Img(img.w * k, img.h * k); for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) { const c = img.get((x / k) | 0, (y / k) | 0); if (c) o.set(x, y, c); } return o; }
