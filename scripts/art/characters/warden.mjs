// Warden: hulking steel guard, barrel helm with visor slit, brass rivets, tower shield, teal moss at base. Faces right.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { frameParams, finish, tex, RUST, sm, lerp } from './_rig.mjs';

const ST = ramp('#7d868b', { shadow: '#161a2c' }), STD = ramp('#566067', { shadow: '#12162a' }), STL = ramp('#98a2a6', { shadow: '#1c2036' });
const BRASS = ramp('#c89051', { shadow: '#2a1a3a', light: '#fff3b0' }), MOSS = ramp('#3f8f85', { shadow: '#10222a' }), CLOTH = ramp('#3a4a52', { shadow: '#0c1220' });

export function paintWarden(img, row, f, n) {
  const p = frameParams(row, f, n), { ph, wind, slump, d } = p, W = img.w, H = img.h, body = new Img(W, H), fy = 58, cx = 29;
  let U = 0, hdx = 0, hdy = 0, raise = 0, sfw = 0, sw = 0, lean = 0, lift1 = 0, lift2 = 0, slam = 0, eyeRust = false;
  if (row === 'idle') { U = Math.round(Math.sin(ph) * .9); hdx = Math.sin(ph + 1) > .7 ? 1 : 0; }
  if (row === 'walk') { sw = Math.sin(ph) * 4; lift1 = Math.max(0, Math.sin(ph)) * 3; lift2 = Math.max(0, -Math.sin(ph)) * 3; U = Math.abs(Math.sin(ph)) > .85 ? 1 : 0; lean = 1; }
  if (row === 'telegraph') { raise = wind * 13; sfw = -wind * 3; lean = -wind * 2; U = Math.round(wind * 1); eyeRust = wind > .3; }
  if (row === 'active') { slam = f / (n - 1) < .3 ? sm(p.t / .3) : 1 - .22 * sm((p.t - .3) / .7); raise = 13 * (1 - slam); sfw = 5 * slam - 3 * (1 - slam); lean = 4 * slam - 2 * (1 - slam); U = Math.round(slam * 2); hdy = slam * 1; }
  if (row === 'recover') { U = slump * 3; lean = slump * 3; hdx = slump * 2; hdy = slump * 3; sfw = 4; }
  if (row === 'death') { U = d * 5; hdy = d * 10; hdx = d * 5; lean = d * 2; sfw = d * 3; raise = -d * 4; }
  const X = cx + lean, Y = (v) => fy + v + U;
  const m = {}; for (const k of ['legs2', 'legs', 'boots', 'torso', 'skirt', 'pa1', 'pa2', 'helm', 'visor', 'ridge', 'plate', 'shO', 'shI', 'boss', 'arm', 'belt']) m[k] = new Mask(W, H);
  m.legs2.limb(X + 6, Y(-14), 4.4, X + 6 - sw, fy - 3 - lift2, 3.6); m.legs.limb(X - 5, Y(-14), 4.6, X - 5 + sw, fy - 3 - lift1, 3.8);
  m.boots.rect(X - 10 + sw, fy - 5 - lift1, X - 0.5 + sw, fy - lift1); m.boots.rect(X + 2 - sw, fy - 5 - lift2, X + 12 - sw, fy - lift2);
  m.torso.poly([[X - 11, Y(-32)], [X + 12, Y(-32)], [X + 11, Y(-14)], [X - 10, Y(-14)]]);
  m.skirt.poly([[X - 10, Y(-16)], [X + 11, Y(-16)], [X + 13, Y(-7)], [X - 12, Y(-7)]]);
  m.belt.rect(X - 10, Y(-17), X + 11, Y(-14));
  m.plate.rect(X - 4, Y(-29), X + 6, Y(-19));
  m.pa1.ellipse(X - 10, Y(-30), 6.5, 5.5); m.pa2.ellipse(X + 11, Y(-30), 6.5, 5.5);
  const hy = Y(-37) + hdy, hx = X + 1 + hdx;
  m.helm.ellipse(hx, hy - 1, 9.5, 8.5); m.helm.rect(hx - 9, hy - 1, hx + 10, hy + 8);
  m.visor.rect(hx + 1, hy + 1, hx + 10, hy + 3); m.ridge.rect(hx - 1, hy - 9, hx + 1, hy + 8);
  // shield (side-on tower shield held out front); raise lifts and tilts it back
  const sx = X + 16 + sfw, up = raise, tb = raise * .45;
  const shPts = [[sx - 4 - tb, Y(-29) - up], [sx + 7 - tb * .3, Y(-28) - up], [sx + 7, Y(-12) - up * .5], [sx + 1, Y(-4) - up * .3], [sx - 5, Y(-11) - up * .5]];
  m.shO.poly(shPts); m.shI.poly(shPts.map(([x, y], i) => [x + (i === 0 || i === 4 ? 2 : -2), y + (i < 2 ? 2.5 : -2)])); m.boss.ellipse(sx, Y(-22) - up * .7, 2.4, 2.4);
  m.arm.limb(X + 9, Y(-27), 3.4, sx - 3, Y(-21) - up * .7, 2.8);
  const cl = tex(11), steel = (x, y) => cl(x, y) + ((x * 3 + y) % 11 === 0 ? -1 : 0);
  shade(body, m.legs2, STD, tex(2)); shade(body, m.boots, STD, tex(6)); shade(body, m.legs, ST, tex(2));
  // moss at boots
  for (let x = X - 10; x < X + 13; x++) for (let y = fy - 6; y < fy; y++) if (body.has(x, y) && noise(x, y, 21) > .45 - (y - fy + 6) * .06 && y > fy - 4) body.set(x, y, MOSS[(noise(x, y, 22) > .6 ? 1 : 2)]);
  shade(body, m.torso, ST, steel); shade(body, m.skirt, CLOTH, (x, y) => ((x + 2) % 4 === 0 ? -1 : 0) + tex(13)(x, y));
  shade(body, m.plate, STL, tex(14)); shade(body, m.belt, BRASS, tex(15)); body.set(X + 1, Y(-16), hex('#fff3b0'));
  shade(body, m.pa1, STD, steel); shade(body, m.pa2, ST, steel);
  for (const [px, py] of [[X - 12, Y(-31)], [X - 8, Y(-28)], [X + 9, Y(-31)], [X + 13, Y(-28)], [X - 8, Y(-26)]]) { body.set(px, py, BRASS[3]); body.set(px + 1, py, BRASS[1]); }
  shade(body, m.helm, ST, steel); shade(body, m.ridge, STL);
  fill(body, m.visor, hex('#07060c'));
  const ec = eyeRust ? RUST : hex('#a4ebce'), eo = row === 'idle' && f === 2 ? 1 : 0;
  if (d < .6) { body.set(hx + 5, hy + 2, ec); body.set(hx + 8, hy + 2, ec); if (eyeRust || eo) { body.set(hx + 4, hy + 2, ec); body.set(hx + 9, hy + 2, ec); } }
  for (let k = 0; k < 4; k++) { body.set(hx - 6 + k * 4, hy + 6, BRASS[3]); }
  body.set(hx + 11, hy + 1, STL[3]); body.set(hx + 11, hy + 2, STL[3]);
  shade(body, m.arm, STD, tex(9));
  shade(body, m.shO, BRASS, tex(16)); shade(body, m.shI, STD, (x, y) => steel(x, y) + (x === Math.round(sx) ? 0 : 0));
  for (let y = Math.round(Y(-33) - up); y < Math.round(Y(-6) - up * .4); y += 5) body.set(sx - 4 + (y % 2), y, STL[4]);
  shade(body, m.boss, BRASS); body.set(sx - 1, Y(-23) - up * .7, hex('#fff3b0'));
  if (row === 'telegraph' && wind > .6) { body.set(sx + 6, Y(-34) - up, RUST); body.set(sx + 7, Y(-35) - up, hex('#fff1cd')); body.set(sx + 5, Y(-36) - up, RUST); }
  if (row === 'active' && slam > .6) { const r = 3 + Math.round((slam - .6) * 14); for (let k = 0; k < 3; k++) for (let j = 0; j < 3; j++) body.set(sx + 7 + r + k * 2 + j, fy - 1 - (k % 2), hex('#e8dfc4')); }
  finish(img, body, p, cx, fy, { shadow: 18, flatten: true });
}
