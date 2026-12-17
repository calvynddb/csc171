// Acolyte: stout moss-green hooded monk, parchment mask, swinging brass censer with smoke. Faces right.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { frameParams, finish, tex, RUST, lerp } from './_rig.mjs';

const ROBE = ramp('#58715f', { shadow: '#0e1a2a' }), ROBED = ramp('#3b4d40', { shadow: '#0a1220' }), PARCH = ramp('#d9d2b0', { shadow: '#3a3050' });
const BRASS = ramp('#c89051', { shadow: '#2a1a3a', light: '#fff3b0' }), DULL = ramp('#7a6a58', { shadow: '#1a1a2a' }), ROPE = ramp('#8a6a44'), BOOT = ramp('#3e2d29');
const GOLD = hex('#f2c77a'), SMOKE = [190, 200, 190, 255];

export function paintAcolyte(img, row, f, n) {
  const fx = [], p = frameParams(row, f, n), { ph, wind, strike, slump, d } = p, W = img.w, H = img.h, body = new Img(W, H), fy = 58, cx = 29;
  let bob = Math.round(Math.sin(ph) * .8), lean = 0, swing = Math.sin(ph) * .35, handUp = 0, lit = 1, sm2 = 1, step = 0, hood = 0, ang = null, fall = 0;
  if (row === 'walk') { bob = -Math.abs(Math.sin(ph)) * 1.3; step = Math.sin(ph); swing = Math.sin(ph) * .8; lean = 1; }
  if (row === 'telegraph') { handUp = wind * 25; swing = Math.sin(ph * 2) * .12 * (1 - wind); lit = 1 + wind; sm2 = 1 + wind * 1.5; lean = -wind * 1; bob = 0; }
  if (row === 'active') { ang = p.t * Math.PI * 2; lit = 2; handUp = 10 * (1 - strike * .3); lean = strike * 2; sm2 = 1.5; bob = 0; }
  if (row === 'recover') { handUp = -slump * 3; lit = .25; sm2 = .4; hood = slump * 3; swing = Math.sin(ph * 2) * .08; bob = slump * 1; lean = slump * 1.5; }
  if (row === 'death') { handUp = -d * 3; hood = d * 17; fall = d; lit = 1 - d * .7; bob = 0; sm2 = .5; }
  const X = cx + lean, sY = fy - 24 + hood + bob;
  const m = {}; for (const k of ['robe', 'robeD', 'hood', 'mask', 'arm', 'arm2', 'belt', 'boots', 'rope', 'cens', 'cap', 'chain']) m[k] = new Mask(W, H);
  const hemY = fy - 2, rs = 1 - fall * .3;
  m.boots.ellipse(X - 6 + step * 2, fy - 1.5, 4.2, 2.2); m.boots.ellipse(X + 7 - step * 2, fy - 1.5, 4.2, 2.2);
  m.robeD.poly([[X - 10, sY], [X + 2, sY], [X - 2, hemY], [X - 15 * rs, hemY], [X - 14 * rs, sY + 12]]);
  m.robe.poly([[X - 9, sY], [X + 10, sY], [X + 12 * rs, sY + 10], [X + 14 * rs, hemY], [X - 13 * rs, hemY], [X - 12, sY + 10]]);
  m.belt.rect(X - 10, sY + 11 + fall * 3, X + 12, sY + 13 + fall * 3);
  m.rope.poly([[X + 1, sY + 13 + fall * 3], [X + 3, sY + 13 + fall * 3], [X + 3, sY + 19 + fall * 2], [X + 1, sY + 18 + fall * 2]]);
  const hx = X + 1 + hood * .2, hy = sY - 6 + hood * .1;
  m.hood.ellipse(hx, hy, 8.2, 8.2 - hood * .1); m.hood.poly([[hx - 7, hy], [hx - 11, hy + 7], [hx - 6, sY + 4], [hx + 8, sY + 4], [hx + 9, hy + 2]]);
  m.hood.poly([[hx - 4, hy - 7], [hx - 7, hy - 12], [hx + 2, hy - 8]]);
  m.mask.ellipse(hx + 4, hy + 1, 4.2, 5.2);
  // right arm holds chain; hand position
  const hdx = X + 12 + (row === 'active' ? 3 : 0), hdy = sY + 10 - handUp;
  m.arm.limb(X + 7, sY + 3, 3.6, hdx, hdy, 2.6); m.arm2.limb(X - 8, sY + 3, 3.3, X - 10 + step * 2, sY + 14, 2.8);
  // censer on chain
  const L = row === 'telegraph' ? 8 : row === 'recover' ? 6 : 11;
  let cxp, cyp;
  if (row === 'death') { cxp = hdx + 4 + d * 12; cyp = lerp(hdy + L, fy - 3, Math.min(1, d * 1.6)); }
  else if (ang !== null) { cxp = hdx + Math.cos(ang) * 11; cyp = hdy + 3 + Math.sin(ang) * 8; }
  else { cxp = hdx + Math.sin(swing) * L; cyp = hdy + Math.cos(swing) * L; }
  cyp = Math.min(cyp, fy - 4); m.chain.line(hdx, hdy, cxp, cyp - 3, .4);
  m.cens.ellipse(cxp, cyp, 2.9, 2.8); m.cens.rect(cxp - 3, cyp - 1, cxp + 3, cyp + 1); m.cap.ellipse(cxp, cyp - 3, 2.2, 1.6);
  shade(body, m.arm2, ROBED, tex(41)); shade(body, m.boots, BOOT);
  const fold = (x, y) => ((x - Math.round(X) + 40 + (y >> 3)) % 4 === 0 ? -1 : 0) + (noise(x, y, 42) > .9 ? -1 : 0) + (noise(x, y, 43) > .96 ? 1 : 0);
  shade(body, m.robeD, ROBED, tex(44)); shade(body, m.robe, ROBE, fold);
  shade(body, m.belt, BRASS); shade(body, m.rope, ROPE, tex(45)); body.set(X + 6, sY + 12, hex('#fff3b0'));
  for (let i = 0; i < 4; i++) body.set(X - 8 + i * 4, hemY - 1 - (i % 2), ROBED[1]);
  shade(body, m.hood, ROBE, (x, y) => fold(x, y) + (x < hx - 4 ? -1 : 0));
  shade(body, m.mask, PARCH, tex(46));
  const ec = wind > .3 ? RUST : hex('#2a2030'), eg = wind > .3 ? RUST : GOLD;
  if (d < .5) { for (const ex of [hx + 3, hx + 6]) { body.set(ex, hy, ec); body.set(ex + 1, hy, ec); if (row !== 'idle' || f !== 6) body.set(ex, hy - 1, [...eg.slice(0, 3), 150]); } body.set(hx + 5, hy + 4, PARCH[0]); body.set(hx + 6, hy + 4, PARCH[0]); }
  body.set(hx + 5, hy - 2, PARCH[1]);
  shade(body, m.arm, ROBE, tex(47));
  body.set(hdx + 1, hdy, ramp('#c8a98c')[2]); body.set(hdx, hdy + 1, ramp('#c8a98c')[1]);
  fill(body, m.chain, BRASS[1]);
  // glow + censer body
  const cr = lit > 1 ? [255, 215, 140, 255] : GOLD;
  for (let r = 7; r > 3; r--) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) fx.push([cxp + x, cyp + y, cr, .035 * Math.max(0, lit - .2) * (lit > 1 ? 1.8 : 1) * (8 - r) / 4]);
  const cp = lit < .5 ? DULL : BRASS;
  shade(body, m.cens, cp, (x, y) => ((x + y) % 3 === 0 && y > cyp - 2 && y < cyp + 3 ? -1 : 0)); shade(body, m.cap, cp);
  if (lit > .3) { body.set(cxp - 1, cyp + 1, lit > 1 ? hex('#fff1cd') : GOLD); body.set(cxp + 1, cyp, GOLD); body.set(cxp, cyp + 2, RUST); }
  // smoke
  for (let k = 0; k < Math.round(5 * sm2); k++) { const tt = (k / 5 / Math.max(1, sm2) * 1 + ph / (Math.PI * 2)) % 1, y = cyp - 5 - tt * 14 * (row === 'telegraph' ? 1 + wind * .5 : 1), x = cxp + Math.sin(tt * 6 + k * 2 + ph) * (1.5 + tt * 2); fx.push([x, y, SMOKE, (1 - tt) * .7 * Math.min(1, sm2)], [x + 1, y, SMOKE, (1 - tt) * .35 * Math.min(1, sm2)]); }
  if (row === 'telegraph' && wind > .4) { const ry = cyp - 15, a = wind; for (const [ox, oy] of [[0, -3], [-2, -1], [2, -1], [-1, 1], [1, 1], [0, 2], [0, 0]]) body.set(cxp + ox, ry + oy, ox === 0 && oy === 0 ? [0, 0, 0, 0] : [...GOLD.slice(0, 3), Math.round(255 * a)]); }
  if (row === 'active' && strike > .15) { const r = 8 + strike * 16; for (let k = 0; k < 14; k++) { const q = k / 14 * Math.PI * 2 + ph; const x = X + 3 + Math.cos(q) * r, y = sY + 6 + Math.sin(q) * r * .65; body.set(x, y, k % 2 ? hex('#fff1cd') : GOLD); fx.push([x + 1, y, GOLD, .5]); } }
  if (row === 'death' && d > .3) for (let k = 0; k < 7; k++) body.set(cxp - 5 + k * 1.7 + (k % 2), fy - 1 - (k % 3), k % 2 ? RUST : GOLD);
  finish(img, body, p, cx, fy, { shadow: 16, flatten: false, fx });
}
