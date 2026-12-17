// Swarmling: tiny rust-red bug blob with translucent wings and an angry grin. Cell 32x32, feet anchor (16,28).
import { Img, Mask, ramp, shade, hex, noise } from '../paint.mjs';
import { pose, finish } from './enemy-common.mjs';

const BUG = ramp('#b5523f', { shadow: '#1e1030', light: '#ff967a' }), DARK = hex('#2a0e16'), PALE = hex('#fff1cd');

export function paintSwarmling(img, row, f, n) {
  const p = pose(row, f, n), W = img.w, H = img.h, fy = 28, { wind, strike: str, slump: sl } = p;
  if (row === 'telegraph') { p.sx = 1 + wind * 0.3; p.sy = 1 + wind * 0.22; }
  const cx = 15 + str * 4 + p.shake * 0.5, crouch = wind * 1.5 + sl * 2, cy = fy - 8 + p.bob * 0.8 + crouch + (row === 'walk' ? 0 : 0);
  const body = new Img(W, H), b = new Mask(W, H), feet = new Mask(W, H);
  b.ellipse(cx, cy, 6.6, 6.1 - crouch * 0.3); b.rect(cx - 5, cy + 2, cx + 5, cy + 5 - crouch * 0.4);
  const sw = row === 'walk' ? Math.sin(p.ph * 2) : row === 'hop' ? Math.sin(p.ph) * 0.5 : 0;
  feet.rect(cx - 4 + sw * 2, fy - 3, cx - 1 + sw * 2, fy); feet.rect(cx + 2 - sw * 2, fy - 3, cx + 5 - sw * 2, fy);
  shade(body, feet, ramp('#3a1a24'));
  shade(body, b, BUG, (x, y) => (noise(x, y, 3) > 0.9 ? -1 : (y === Math.round(cy) - 3 && x % 3 === 0 ? 1 : 0)));
  // eyes + angry brows
  const ex = cx + 1, ey = cy - 2 - (row === 'telegraph' ? 0 : 0);
  for (const dx of [0, 3.5]) { body.set(ex + dx, ey, PALE); body.set(ex + dx + 1, ey, PALE); body.set(ex + dx + 1, ey + 0, p.flash > 0.4 ? hex('#ffd0bc') : PALE); body.set(ex + dx + 1.4, ey, DARK); }
  body.set(ex - 1, ey - 2, DARK); body.set(ex, ey - 1, DARK); body.set(ex + 5, ey - 2, DARK); body.set(ex + 4, ey - 1, DARK); body.set(ex + 3, ey - 2, DARK);
  // grin: open wider while winding/striking
  const open = Math.round(Math.max(wind, str) * 2), my = cy + 2;
  for (let x = cx - 1; x <= cx + 6; x++) { body.set(x, my, DARK); for (let k = 1; k <= open; k++) body.set(x, my + k, k === open ? DARK : hex('#4a1020')); if (x % 2 === 0) body.set(x, my - 1 + (x === cx - 1 || x === cx + 6 ? -1 : 0), PALE); }
  finish(img, body, p, { cx, fy, shadowRx: 7, riseScale: 0.62, flashAmt: 0.6 });
  // wings: translucent, flapping (drawn after outline)
  const flap = row === 'walk' ? Math.sin(p.ph * 3) : row === 'hop' ? 1 : row === 'telegraph' ? 1.6 : row === 'recover' ? -0.6 : Math.sin(p.ph * 2), lift = p.rise * 0.62, wy = cy - 5 - lift - p.dead * 0 + (p.sy - 1) * 0;
  if (!p.dead || p.dead < 0.6) for (const [wx, rot, a] of [[cx - 1, -2.5 - (row === 'telegraph' ? 0.3 : 0), 0.7], [cx + 1, -2.0 + (row === 'telegraph' ? 1.6 : 0), 0.5]]) {
    const ang = rot + flap * 0.4, ux = Math.cos(ang), uy = Math.sin(ang), ax = wx, ay = wy - 1 + (1 - Math.abs(flap)) * 0.5;
    for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) { const u = x * ux + y * uy, v = -x * uy + y * ux; if ((u / 5) ** 2 + (v / 2.1) ** 2 <= 1) img.blend(ax + x + ux * 3, ay + y + uy * 3, (u / 5) ** 2 + (v / 2.1) ** 2 > 0.55 ? hex('#fff1ea') : hex('#ffb8a4'), a * (p.dead ? 1 - p.dead : 1)); }
  }
}
