// Shared enemy animation + finishing (squash, warning flash, outline, dissolve, shadow). Used by diver/siltMortar/mirrorCrab/netWeaver/swarmling.
import { Img, hex, outline, noise } from '../paint.mjs';
export const RUST = hex('#ff967a');
export const mixc = (a, b, t) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)).concat(255);
const sm = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

/** Normalised animation state for rows idle|walk|telegraph|active|recover|death|hop|land. */
export function pose(row, f, n) {
  const t = f / n, ph = t * Math.PI * 2;
  const p = { row, f, n, t, ph, bob: 0, step: 0, wind: 0, strike: 0, slump: 0, flash: 0, dead: 0, rise: 0, sx: 1, sy: 1, shake: 0, breath: Math.sin(ph) };
  if (row === 'idle') p.bob = Math.sin(ph) * 0.9;
  if (row === 'walk') { p.step = Math.sin(ph); p.bob = -Math.abs(Math.sin(ph)) * 1.4; }
  if (row === 'telegraph') { p.wind = sm(t * 1.7); p.flash = t > 0.2 ? (f % 2 ? 1 : 0.55) : 0.2; p.shake = Math.sin(f * 2.7) * p.wind; p.bob = -p.wind * 1.2; }
  if (row === 'active') { p.strike = t < 0.25 ? sm(t / 0.25) : sm(1 - (t - 0.25) / 0.75); p.wind = 0.3 * (1 - t); p.flash = Math.max(0, 0.5 - t * 1.5); }
  if (row === 'recover') { p.slump = 1 - 0.3 * sm(t); p.bob = Math.sin(ph) * 0.5; }
  if (row === 'death') { p.dead = f / (n - 1); }
  if (row === 'hop') { p.rise = Math.sin(Math.PI * t) * 16; p.sy = 1 + 0.1 * Math.sin(Math.PI * t); p.sx = 2 - p.sy; p.step = Math.sin(ph) * 0.6; }
  if (row === 'land') { const k = Math.pow(1 - t, 1.6); p.sy = 1 - 0.22 * k; p.sx = 1 + 0.16 * k; }
  return p;
}

/** Composite `body` onto `img` with squash, flash tint, outline, death dissolve, ground shadow. opt: cx, fy, shadowRx, riseScale. */
export function finish(img, body, p, opt = {}) {
  const { cx = 32, fy = 58, shadowRx = 14, riseScale = 1, flashAmt = 0.22 } = opt;
  let sx = p.sx, sy = p.sy;
  if (p.dead) { const d = p.dead; sy *= 1 - 0.55 * d * d; sx *= 1 + 0.18 * d; }
  let b = body;
  if (sx !== 1 || sy !== 1) {
    b = new Img(body.w, body.h);
    for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = body.get(Math.round(cx + (x - cx) / sx), Math.round(fy + (y - fy) / sy)); if (c) b.set(x, y, c); }
  }
  if (p.flash > 0) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.get(x, y); if (c) b.set(x, y, mixc(c, RUST, p.flash * flashAmt)); }
  const rim = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.has(x, y) && (!b.has(x, y - 1) || !b.has(x - 1, y))) rim.push([x, y]);
  for (const [x, y] of rim) b.set(x, y, mixc(b.get(x, y), hex('#e8f4ec'), 0.3));
  outline(b, hex('#0b0912'), false);
  if (p.dead) for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (b.has(x, y) && noise(x >> 1, y >> 1, 9) < p.dead * 0.985 + (fy - y) / 90 * p.dead * 0.1 - 0.02 * (1 - p.dead)) b.d[b.i(x, y) + 3] = 0;
  const rise = p.rise * riseScale, sh = new Img(img.w, img.h), rx = shadowRx * (1 - rise / 60) * (p.dead ? 1 - p.dead * 0.4 : 1);
  for (let y = -3; y <= 3; y++) for (let x = -Math.ceil(rx); x <= Math.ceil(rx); x++) if ((x / rx) ** 2 + (y / 3) ** 2 <= 1) sh.set(cx + x, fy + y, [8, 6, 16, Math.round((p.dead ? 95 * (1 - p.dead * 0.7) : 95))]);
  img.blit(sh); img.blit(b, 0, -Math.round(rise));
}

/** Rising bubbles (pale teal rings) around (x,y). */
export function bubbles(img, x, y, t, count, seed = 0, rise = 24) {
  for (let i = 0; i < count; i++) {
    const u = (t + i / count) % 1, bx = x + (noise(i, seed, 1) - 0.5) * 10 + Math.sin(u * 7 + i) * 1.5, by = y - u * rise, r = u < 0.5 ? 1 : 0, a = 1 - u;
    img.blend(bx, by, hex('#d6fff0'), 0.85 * a); if (r) { img.blend(bx + 1, by, hex('#a4ebce'), 0.5 * a); img.blend(bx, by - 1, hex('#a4ebce'), 0.5 * a); }
  }
}
