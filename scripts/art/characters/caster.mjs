// Caster: hovering violet robed mage, pointed hood, glowing eyes, gold-tipped staff. Faces right.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { frameParams, finish, tex, RUST, lerp } from './_rig.mjs';

const VI = ramp('#8d6fb0', { shadow: '#1e1538' }), VID = ramp('#5d4478', { shadow: '#140e28' }), WOOD = ramp('#6a4a34'), GOLD = ramp('#f2c77a', { shadow: '#3a2030', light: '#fffbe0' });
const BRASS = ramp('#c89051', { light: '#fff3b0' }), EYE = hex('#eaf6ff');

export function paintCaster(img, row, f, n) {
  const fx = [], p = frameParams(row, f, n), { ph, wind, strike, slump, d } = p, W = img.w, H = img.h, body = new Img(W, H), fy = 58, cx = 28;
  let bob = Math.sin(ph) * 1.2, flow = Math.sin(ph + 1) * 1.5, th = -90, hup = 0, glow = 1, tipR = 2.4, lean = 0, hood = 0;
  if (row === 'walk') { bob = -Math.abs(Math.sin(ph)) * 1.6; flow = -4 + Math.sin(ph * 2) * 1.3; lean = 2; th = -86; }
  if (row === 'telegraph') { hup = wind * 8; tipR = 2.4 + wind * 2; lean = -wind * 2; th = -90; flow = -1 + Math.sin(ph * 3) * 1.2; }
  if (row === 'active') { th = lerp(-90, -8, strike); lean = strike * 3; tipR = 2.6 + strike * 1; }
  if (row === 'recover') { th = -90 + slump * 38; glow = .35; tipR = 2; hood = slump * 3; bob = -slump * 0; lean = slump * 2; }
  if (row === 'death') { th = -90 + d * 62; glow = 1 - d * .7; hood = d * 18; }
  const sY = fy - 27 + hood + (row === 'death' ? 0 : 0) + bob, X = cx + lean, hemY = fy - 4 + (row === 'death' ? d * 3 : 0) + bob * .4;
  const m = {}; for (const k of ['robe', 'robeD', 'hood', 'face', 'sleeve', 'staff', 'orb', 'prong', 'belt']) m[k] = new Mask(W, H);
  const rs = row === 'death' ? 1 - d * .35 : 1;
  m.robeD.poly([[X - 8, sY], [X + 4, sY], [X - 2, hemY - 2], [X - 17 + flow * 1.2, hemY + 1], [X - 12 + flow * .6, sY + 12]]);
  m.robe.poly([[X - 7, sY], [X + 8, sY], [X + 10 * rs, sY + 11], [X + 14 * rs, hemY], [X - 13 * rs + flow, hemY], [X - 10, sY + 11]]);
  for (let i = 0; i < 6; i++) m.robe.rect(X - 13 + flow + i * 4.6, hemY - 1, X - 11 + flow + i * 4.6, hemY + 2 + (i % 2) * 2 + (i === 2 ? 1 : 0));
  m.belt.rect(X - 6, sY + 9, X + 8, sY + 11);
  const hy = sY - 5, hx = X + 1;
  m.hood.ellipse(hx, hy, 8.5 - hood * .1, 8 - hood * .15);
  m.hood.poly([[hx - 3, hy - 6], [hx - 9 - flow * .3 - hood * .3, hy - 17 + hood * .6], [hx + 4, hy - 6]]);
  m.hood.poly([[hx - 8, hy + 2], [hx + 8, hy + 2], [hx + 9, sY + 4], [hx - 9, sY + 4]]);
  m.face.ellipse(hx + 4, hy + 1, 4, 4.6);
  // staff through hand H at angle th
  const hxp = X + 9, hyp = sY + 9 - hup * .6 + (row === 'death' ? d * 3 : 0), a = th * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const tip = [hxp + c * (22 - strike * 9 - d * 9), hyp + s * (22 - strike * 9 - d * 9)], butt = [hxp - c * 14, hyp - s * 14];
  m.staff.limb(butt[0], butt[1], .9, tip[0], tip[1], 1.1);
  m.prong.limb(tip[0] - c * 1, tip[1] - s * 1, 2, tip[0] + c * 2, tip[1] + s * 2, 2.2);
  m.orb.ellipse(tip[0] + c * 2.5, tip[1] + s * 2.5, tipR, tipR);
  m.sleeve.limb(X + 4, sY + 3, 3.2, hxp, hyp, 2.4);
  shade(body, m.robeD, VID, tex(3));
  const fold = (x, y) => ((x - Math.round(X) + 30 + (y >> 2)) % 5 === 0 ? -1 : 0) + (y > hemY - 6 && noise(x, y, 8) > .8 ? -1 : 0) + tex(2)(x, y);
  shade(body, m.robe, VI, fold); shade(body, m.belt, BRASS); body.set(X + 1, sY + 10, hex('#fff3b0'));
  shade(body, m.staff, WOOD, tex(5));
  shade(body, m.hood, VI, (x, y) => tex(4)(x, y) + (x < hx - 4 ? -1 : 0));
  fill(body, m.face, hex('#0a0816'));
  const ec = wind > .3 || row === 'active' ? RUST : EYE, ey = hy, bl = row === 'idle' && f === 7;
  if (d < .5 && !bl) for (const ex of [hx + 4, hx + 7]) { body.set(ex, ey, ec); body.set(ex + 1, ey, ec); body.set(ex, ey + 1, [...ec.slice(0, 3), 110]); body.set(ex - 1, ey, [...ec.slice(0, 3), 90]); }
  shade(body, m.sleeve, VI, tex(6));
  body.set(hxp + 1, hyp + 1, ramp('#c8a98c')[2]); body.set(hxp, hyp + 1, ramp('#c8a98c')[1]);
  shade(body, m.prong, BRASS);
  // orb: glow halo then core
  const og = [tip[0] + c * 2.5, tip[1] + s * 2.5], oc = row === 'telegraph' ? [255, 150, 122, 255].map((v, i) => i < 3 ? Math.round(lerp(GOLD[2][i], v, Math.min(1, wind * 1.2))) : 255) : GOLD[2];
  for (let r = tipR + 3; r > tipR; r--) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) fx.push([og[0] + x, og[1] + y, oc, .14 * glow]);
  const orbR = [GOLD[0], GOLD[1], oc, GOLD[3], GOLD[4]].map((q, i) => i === 2 ? oc : (row === 'telegraph' ? q.map((v, j) => j < 3 ? Math.round(lerp(v, RUST[j] * (i / 4 + .5) | 0 || v, wind * .6)) : 255) : q));
  { const hot = [hex('#b87a30'), hex('#e6a850'), hex('#f2c77a'), hex('#ffe9a8'), hex('#fffbe0')], red = [hex('#a04030'), hex('#d86a50'), hex('#ff967a'), hex('#ffc0a0'), hex('#ffe8d8')], w = Math.min(1, wind * 1.3); shade(body, m.orb, glow < .5 ? ramp('#8a6a50') : hot.map((q, i) => q.map((v, j) => j < 3 ? Math.round(lerp(v, red[i][j], w)) : 255))); }
  if (glow > .5) body.set(og[0] - 1, og[1] - 1, hex('#fffbe0'));
  if (row === 'telegraph') for (let k = 0; k < 3; k++) { const q = ph * 2 + k * 2.094, r = 5 + tipR * .6; body.set(og[0] + Math.cos(q) * r, og[1] + Math.sin(q) * r * .8, k === 0 ? hex('#fff1cd') : RUST); }
  if (row === 'active' && strike > .25) { for (let k = 1; k < 5; k++) body.set(og[0] + 3 + k * 2.2 * strike + 1, og[1] + (k % 2) * .5, k < 3 ? hex('#fffbe0') : GOLD[3]); body.set(og[0] + 2, og[1] - 2, hex('#fff1cd')); }
  if (row === 'death') for (let k = 0; k < 9; k++) { const y = hy - d * 12 * (.4 + k * .1) - (k % 3) * 2, x = hx + Math.sin(k * 2.3 + d * 4) * (3 + d * 5); for (const [ox, oy] of [[0, 0], [1, 0], [0, 1]]) fx.push([x + ox, y + oy, [183, 159, 208, 255], .75 * (1 - d * .4)]); }
  finish(img, body, p, cx, fy, { shadow: 13, flatten: false, fx });
}
