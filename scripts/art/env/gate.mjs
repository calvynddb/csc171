// Descent gate: arched stone doorway with a portcullis. 64x48 cells, 6 frames:
// 0 closed, 1-2 rising, 3 open, 4 locked (red seal), 5 open with warm light. Anchor (32,44).
import { Img, Mask, ramp, shade, outline, noise, hex } from '../paint.mjs';
import { H, mix, mul, cl } from './lib.mjs';

const ST = ramp('#6a655f', { shadow: '#14121c', light: '#e8d8b8' }), IR = ramp('#4a4e55', { shadow: '#0a0b14', light: '#b8c4c8' });
const BRZ = ramp('#b8802c', { shadow: '#1c1020', light: '#fff0b0' }), DARK = hex('#0b0910');
const CX = 32, CY = 19, RX = 21, RY = 13;               // opening arch
const inOpen = (x, y) => { if (x < 11 || x > 52) return false; if (y >= CY) return y < 43; const dx = (x + .5 - CX) / RX, dy = (y + .5 - CY) / RY; return dx * dx + dy * dy <= 1; };
const inOuter = (x, y) => { if (y >= CY) return x >= 4 && x < 60 && y < 44; const dx = (x + .5 - CX) / (RX + 7), dy = (y + .5 - CY) / (RY + 6); return dx * dx + dy * dy <= 1; };

export function paintGate(img, row, f) {
  const W = 64, body = new Img(W, 48), lift = [0, 9, 18, 27, 0, 27][f], locked = f === 4, warm = f === 5, open = f === 3 || f === 5;
  // interior: deep void, teal damp glow low when open, warm when f5
  for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) if (inOpen(x, y)) {
    const g = (y - 6) / 38; let c = [Math.round(12 - g * 4), Math.round(16 - g * 4), Math.round(26 - g * 6), 255];
    if (warm) c = [cl(70 + 120 * (1 - Math.abs(g - .55) * 1.4)), cl(44 + 76 * (1 - Math.abs(g - .55) * 1.4)), cl(30 + 30 * g), 255];
    else if (open && y > 30) c = mix(c, H('#2f8c86'), (y - 30) / 24 * .55);
    body.set(x, y, c);
  }
  if (open) for (let y = 36; y < 43; y++) for (let x = 12; x < 52; x++) if ((y - 36) % 2 === 0) body.set(x, y, mix(body.get(x, y), warm ? H('#a0703a') : H('#1c5558'), .5)); // steps
  // stone surround
  const st = new Mask(W, 48);
  for (let y = 0; y < 46; y++) for (let x = 0; x < W; x++) if ((inOuter(x, y) && !inOpen(x, y)) || (y >= 43 && y < 47 && x >= 1 && x < 63)) st.put(x, y);
  const tex = (x, y) => {
    let jt = 0;
    if (y < CY) { const a = Math.atan2(y - CY, x - CX), r = Math.hypot((x - CX) / (RX + 3.5), (y - CY) / (RY + 3)); if (((a + 3.1416) * 7) % 1 < .14) jt = -1; if (Math.abs(r - 1) < .06 && jt === 0 && false) jt = -1; }
    else { const r = Math.floor((y - CY) / 6), off = (r & 1) * 4; if ((y - CY) % 6 === 0 || (x + off) % 8 === 0) jt = -1; }
    if (y >= 43 && y % 4 === 3) jt = -1;
    return jt || (noise(x, y, 3) > .93 ? 1 : noise(x, y, 4) < .07 ? -1 : 0);
  };
  shade(body, st, ST, tex);
  // keystone + bell relief
  for (let y = 0; y < 9; y++) for (let x = 27; x < 38; x++) if (st.on(x, y)) { const e = Math.min(x - 27, 37 - x); body.set(x, y, mul(ST[e === 0 ? 1 : y < 1 ? 4 : 3], 1)); }
  for (const [dx, dy] of [[0, 2], [-1, 3], [0, 3], [1, 3], [-2, 5], [-1, 5], [0, 5], [1, 5], [2, 5], [0, 6]]) body.set(CX + dx, dy + 1, dx === -1 || dy === 2 ? BRZ[4] : BRZ[2]);
  // portcullis (clipped to opening)
  const bars = new Mask(W, 48), tips = new Mask(W, 48), bands = new Mask(W, 48), op = new Mask(W, 48);
  for (let y = 0; y < 44; y++) for (let x = 0; x < W; x++) if (inOpen(x, y)) op.put(x, y);
  for (let x = 14; x < 52; x += 5) { bars.rect(x, 0, x + 2, 43 - lift); tips.poly([[x, 43 - lift], [x + 2, 43 - lift], [x + 1, 47 - lift]]); }
  for (const y of [14, 27, 39]) bands.rect(11, y - lift, 53, y + 2 - lift);
  bars.clip(op); bands.clip(op); tips.clip(op);
  const bi = new Img(W, 48); shade(bi, bars, IR, (x, y) => (noise(x, y, 5) > .9 ? 1 : 0)); shade(bi, tips, IR); shade(bi, bands, IR);
  if (lift < 40) body.blit(bi);
  if (locked) { // red seal plaque with chains, not floating glow
    const pl = new Mask(W, 48).rect(24, 21, 40, 33); shade(body, pl, ramp('#7a2a2a', { shadow: '#18080e', light: '#ffb0a0' }));
    for (let k = -3; k <= 3; k++) { body.set(32 + k, 27, BRZ[3]); body.set(32, 27 + k, BRZ[3]); } body.set(32, 27, BRZ[4]);
    for (const x of [26, 38]) for (let y = 21; y < 33; y += 2) { /* rivets */ } for (const [x, y] of [[25, 22], [39, 22], [25, 32], [39, 32]]) body.set(x, y, BRZ[4]);
  }
  // moss grounded on the base and creeping up the pillars from the floor
  for (let y = 0; y < 48; y++) for (let x = 0; x < W; x++) if (st.on(x, y)) {
    const h = 46 - y, n = noise(x, y, 8) * .55 + noise(x >> 1, y >> 1, 9) * .45, p = h < 6 ? .62 : h < 16 ? .62 - (h - 6) * .05 : .1 + (x < 14 || x > 50 ? .0 : 0);
    if (n < p * (noise(x >> 3, 5, 3) > .35 ? 1 : .35) && h < 22) body.set(x, y, noise(x, y, 10) > .6 ? H('#5a7a38') : H('#3a5428'));
  }
  if (f === 1 || f === 2) for (let i = 0; i < 6; i++) body.set(14 + Math.floor(noise(i, f, 2) * 36), 36 + Math.floor(noise(i, f, 3) * 6), H('#a9a496')); // dust
  outline(body, DARK, false);
  for (let y = 43; y < 47; y++) for (let x = 6; x < 58; x++) if (!body.has(x, y)) body.set(x, y, [8, 6, 12, 90]);
  img.blit(body);
}
