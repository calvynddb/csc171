// Shared enemy rig: per-row animation parameters + finishing (squash/hop/dissolve/flash/outline/shadow).
import { Img, hex, noise, outline } from '../paint.mjs';
export const RUST = hex('#ff967a');
export const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const tex = (s = 3) => (x, y) => (noise(x, y, s) > .87 ? -1 : noise(x, y, s + 1) > .94 ? 1 : 0);

/** Row timing. All curves loop-safe over n frames (sin of integer multiples of ph). */
export function frameParams(row, f, n) {
  const t = f / n, ph = t * Math.PI * 2, e = f / (n - 1);
  const p = { row, f, n, t, ph, e, wind: 0, flash: 0, strike: 0, slump: 0, d: 0, lift: 0, sx: 1, sy: 1 };
  if (row === 'telegraph') { p.wind = sm(t / .7); p.flash = p.wind * (.5 + .5 * Math.sin(ph * 4 - 1)); }
  else if (row === 'active') p.strike = t < .3 ? Math.sin(t / .3 * Math.PI / 2) : Math.cos((t - .3) / .7 * Math.PI / 2) ** 1.5;
  else if (row === 'recover') p.slump = sm(t * 4) * (.88 + .12 * Math.sin(ph * 2));
  else if (row === 'death') { p.d = sm(e); p.sy = 1 - .5 * p.d * p.d; p.sx = 1 + .22 * p.d; }
  else if (row === 'hop') { p.lift = 16 * Math.sin(Math.PI * e); const c = Math.max(0, 1 - e / .18); p.sy = 1 - .16 * c + .1 * Math.sin(Math.PI * e); p.sx = 1 + .12 * c - .05 * Math.sin(Math.PI * e); }
  else if (row === 'land') { const q = Math.max(0, 1 - e) ** 1.5; p.sy = 1 - .26 * q + .04 * Math.sin(e * Math.PI * 3) * (1 - e); p.sx = 1 + .2 * q; }
  return p;
}

/** Transform body about feet (cx,fy), dissolve on death, warning flash, outline, shadow, blit to cell. */
export function finish(img, body, p, cx, fy, { shadow = 12, flatten = true, outl = '#0b0912', fx = [], pixelMap = false, paletteColor } = {}) {
  let top = 99; for (let y = 0; y < img.h && top === 99; y++) for (let x = 0; x < img.w; x++) if (body.has(x, y)) { top = y; break; }
  const lift = Math.min(p.lift, Math.max(0, fy + (top - fy) * (flatten ? p.sy : 1) - 3));
  const sx = flatten ? p.sx : 1, sy = flatten ? p.sy : 1, W = img.w, H = img.h, out = new Img(W, H);
  const thr = p.d > .45 ? ((p.d - .45) / .55) ** 1.2 * 1.02 : 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ox = Math.round(cx + (x - cx) / sx), oy = Math.round(fy + (y - (fy - lift)) / sy);
    const c = body.get(ox, oy); if (!c) continue;
    if (thr && noise(x, y, 7) < thr) continue;
    out.set(x, y, c);
  }
  if (!pixelMap && p.flash > .02) for (let k = 0; k < out.d.length; k += 4) if (out.d[k + 3]) for (let j = 0; j < 3; j++) out.d[k + j] += (RUST[j] - out.d[k + j]) * p.flash * .3;
  const rim = []; if (!pixelMap) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (out.has(x, y) && (!out.has(x - 1, y) || !out.has(x, y - 1))) rim.push([x, y]);
  for (const [x, y] of rim) { const c = out.get(x, y); out.set(x, y, c.map((v, j) => j < 3 ? Math.round(v + ([255, 240, 200][j] - v) * .38) : 255)); }
  if (!pixelMap) outline(out, hex(outl), false);
  for (const [x, y, c, a] of fx) if (y < fy + 3 && p.d < .95 && x > 0 && x < W - 1 && !out.has(Math.round(x), Math.round(y - lift))) out.blend(x, y - lift, c, a * (1 - p.d));
  const sh = new Img(W, H), r = shadow * (1 - lift / 40) * (1 + .15 * p.d), a = Math.round(95 * (1 - p.d * .85));
  for (let y = -3; y <= 3; y++) for (let x = -Math.ceil(r); x <= Math.ceil(r); x++) if ((x / r) ** 2 + (y / 3) ** 2 <= 1) sh.set(cx + x, fy + y, pixelMap ? paletteColor([8, 6, 16, 255]) : [8, 6, 16, a]);
  if (pixelMap) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const c = out.get(x, y); if (c) out.set(x, y, paletteColor(c)); }
  // Letter maps keep their opaque authored body; the warning occupies one exterior pixel only.
  if (pixelMap && p.flash > .02) outline(out, hex('#ffb18a'), false);
  for (let i = 0; i < W; i++) for (const [x, y] of [[i, 0], [i, H - 1], [0, i], [W - 1, i]]) out.d[out.i(x, y) + 3] = 0;
  img.blit(sh); img.blit(out);
}
