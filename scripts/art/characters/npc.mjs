// Shopkeeper, weapon rack, lobby bell, lobby boat, descent gate.
import { Img, Mask, ramp, shade, fill, outline, hex, noise } from '../paint.mjs';
import { glow, over, rotate, ring, lerp, clamp, ease, TAU, RUST, PALE, shadowOval, rows } from './boss-util.mjs';

const DARK = hex('#0b0912');
const WOOD = ramp('#7a5a3c', { shadow: '#1a1224', light: '#e0b080' }), WOODD = ramp('#4a3424', { shadow: '#100a1c' });
const BR = ramp('#d9a45a', { light: '#fff3b0', shadow: '#1c1230' }), BRD = ramp('#8a5a2e', { shadow: '#1a1224' });
const TEAL = ramp('#3f7f78', { shadow: '#0c1220' }), SHIRT = ramp('#7a5a44', { shadow: '#1a1224' }), SKIN = ramp('#b98660', { shadow: '#2a1230' });
const HAT = ramp('#c9a96a', { shadow: '#2a1c2c', light: '#fff0c0' }), HAIR = ramp('#c8ccd4', { shadow: '#1c2036' });
const STONE = ramp('#6d7479', { shadow: '#0f1424', light: '#d0dcdc' }), IRON = ramp('#4a5560', { shadow: '#0a0e1a', light: '#b0c8d0' });
const brick = (x, y) => { const r = Math.floor(y / 6), off = (r & 1) * 5; return (y % 6 === 0 || (x + off) % 10 === 0) ? -1 : noise(x, y, 3) > .94 ? 1 : 0; };

export function paintShopkeeper(img, row, f, n) {
  const W = 64, H = 64, t = f / n, ph = t * TAU, body = new Img(W, H), cx = 30, fy = 58;
  const sway = Math.sin(ph) * .8;
  const counter = new Mask(W, H), barrel = new Mask(W, H), torso = new Mask(W, H), apron = new Mask(W, H), head = new Mask(W, H), hat = new Mask(W, H), hair = new Mask(W, H), arm = new Mask(W, H), jar = new Mask(W, H), post = new Mask(W, H), lantern = new Mask(W, H), hand = new Mask(W, H);
  const happy = row === 'happy', talk = row === 'talk';
  const by = 44 + sway * .5 + (happy ? -Math.abs(Math.sin(ph * 2)) * 1.2 : 0);
  torso.poly([[cx - 9, by - 8], [cx + 9, by - 8], [cx + 12, 46], [cx - 12, 46]]);
  apron.poly([[cx - 7, by - 5], [cx + 7, by - 5], [cx + 9, 46], [cx - 9, 46]]);
  const hy = by - 17;
  head.ellipse(cx + 1, hy, 6.5, 7.5); hair.ellipse(cx - 2, hy - 1, 6.5, 8).rect(cx - 8, hy, cx - 3, hy + 9);
  hat.poly([[cx - 18, hy - 5], [cx + 18, hy - 5], [cx + 7, hy - 14], [cx - 7, hy - 14]]); hat.poly([[cx - 8, hy - 14], [cx + 8, hy - 14], [cx, hy - 19]]);
  // right (front) arm toward counter; gesture varies by row
  let hx = cx + 12, hyy = 41;
  if (row === 'idle') { hx = cx + 12 + Math.sin(ph * 2) * 3; hyy = 40 + Math.cos(ph * 2) * .6; }
  if (talk) { hx = cx + 14 + Math.sin(ph * 2) * 1.5; hyy = 30 + Math.sin(ph * 3) * 3; }
  if (happy) { hx = cx + 14; hyy = 33 - Math.sin(ph) * 2; }
  arm.limb(cx + 8, by - 5, 3, (cx + 8 + hx) / 2 + 2, (by + hyy) / 2 + 2, 2.6).limb((cx + 8 + hx) / 2 + 2, (by + hyy) / 2 + 2, 2.6, hx, hyy, 2.2);
  hand.ellipse(hx, hyy, 2.3, 2.3);
  counter.rect(14, 42, 60, 58); barrel.ellipse(9, 49, 6.5, 9).rect(3, 40, 15, 58);
  jar.ellipse(48, 37, 3.4, 4).rect(46, 32, 50, 34); jar.ellipse(55, 38, 2.8, 3.2);
  post.rect(58, 6, 60, 24); post.rect(52, 6, 60, 8); lantern.rect(51, 14, 56, 22);
  const fl = row === 'idle' && (f === 2 || f === 7) ? .6 : 1, bright = happy ? 1.4 : 1;
  glow(body, 53.5, 18, 15 * bright, hex('#f2c77a'), .38 * fl * bright, 15 * bright);
  shade(body, post, WOODD); shade(body, lantern, BR); for (let y = 15; y < 21; y++) for (let x = 52; x < 55; x++) body.set(x, y, hex(fl < 1 ? '#f2c77a' : '#fff3c2'));
  shade(body, barrel, WOOD, (x, y) => (y === 44 || y === 53 ? -1 : 0)); for (const y of [43, 54]) for (let x = 4; x < 15; x++) if (barrel.on(x, y)) body.set(x, y, hex('#3a4a53'));
  shade(body, hair, HAIR);
  shade(body, torso, SHIRT); shade(body, apron, TEAL, (x, y) => (x === cx - 2 || x === cx + 3 ? -1 : 0));
  body.set(cx + 5, by - 3, BR[3]); body.set(cx + 5, by - 2, BR[2]); // bell necklace
  shade(body, head, SKIN);
  // face: eyes (dark), brows, mouth by row
  const ey = hy - 1; body.set(cx + 3, ey, DARK); body.set(cx + 6, ey, DARK); body.set(cx + 3, ey - 2, HAIR[2]); body.set(cx + 4, ey - 2, HAIR[2]); body.set(cx + 6, ey - 2, HAIR[2]);
  body.set(cx + 7, hy + 1, SKIN[1]);
  const mo = talk ? Math.abs(Math.sin(ph * 3)) : 0;
  if (talk && mo > .4) { body.set(cx + 4, hy + 4, hex('#3a1420')); body.set(cx + 5, hy + 4, hex('#3a1420')); body.set(cx + 4, hy + 5, hex('#3a1420')); }
  else if (happy) { body.set(cx + 3, hy + 3, DARK); body.set(cx + 4, hy + 4, DARK); body.set(cx + 5, hy + 4, DARK); body.set(cx + 6, hy + 3, DARK); }
  else { body.set(cx + 4, hy + 4, DARK); body.set(cx + 5, hy + 4, DARK); }
  shade(body, hat, HAT, (x, y) => ((x + y * 2) % 4 === 0 ? -1 : 0));
  for (let x = cx - 16; x < cx + 17; x++) if (hat.on(x, hy - 5)) body.set(x, hy - 5, HAT[0]);
  shade(body, counter, WOOD, (x, y) => ((x - 14) % 11 === 0 ? -1 : y === 42 || y === 43 ? 1 : 0));
  for (let x = 14; x < 60; x++) { body.set(x, 44, WOODD[2]); body.set(x, 57, WOODD[0]); }
  for (let x = 20; x < 60; x += 11) { body.set(x, 52, BR[1]); body.set(x, 51, BR[3]); }
  shade(body, jar, ramp('#a86a48', { shadow: '#1a1224' }));
  shade(body, arm, SHIRT); shade(body, hand, SKIN);
  if (happy) { const k = (f / n * 1.4) % 1, cy = 30 - Math.sin(k * Math.PI) * 18, w = Math.abs(Math.cos(k * TAU * 2)) * 3 + .5; const m = new Mask(W, H); m.ellipse(cx + 14, cy, w, 3); shade(body, m, BR); body.set(cx + 14, cy, PALE); }
  outline(body, DARK, false);
  shadowOval(img, 32, fy, 26, 3); img.blit(body);
}

export function paintRack(img, row, f, n) {
  const W = 64, cx = 32, t = f / n, ph = t * TAU, sel = row === 'selected', body = new Img(W, 64);
  const post = new Mask(W, 64), bar = new Mask(W, 64), back = new Mask(W, 64), foot = new Mask(W, 64), hooks = new Mask(W, 64), cap = new Mask(W, 64);
  back.rect(cx - 18, 14, cx + 18, 46);
  post.rect(cx - 22, 8, cx - 16, 56); post.rect(cx + 16, 8, cx + 22, 56);
  bar.rect(cx - 22, 12, cx + 22, 18); bar.rect(cx - 22, 40, cx + 22, 45);
  foot.rect(cx - 26, 54, cx - 12, 58); foot.rect(cx + 12, 54, cx + 26, 58);
  for (const hx of [-10, 10]) { hooks.rect(cx + hx - 1, 19, cx + hx + 1, 26); hooks.rect(cx + hx - 1, 25, cx + hx + 3, 27); hooks.rect(cx + hx - 1, 34, cx + hx + 1, 40); }
  cap.rect(cx - 23, 6, cx - 15, 9); cap.rect(cx + 15, 6, cx + 23, 9);
  shade(body, back, WOODD, (x, y) => ((x - cx) % 6 === 0 ? -1 : 0));
  shade(body, foot, WOODD); shade(body, post, WOOD, (x, y) => (noise(x, y, 4) > .85 ? -1 : 0)); shade(body, bar, WOOD, (x, y) => (noise(x, y, 5) > .88 ? -1 : 0));
  shade(body, hooks, BR); shade(body, cap, BR);
  for (const y of [14, 42]) for (const x of [cx - 19, cx + 19]) { body.set(x, y, BR[4]); body.set(x, y + 1, BRD[0]); }
  outline(body, DARK, false);
  if (sel) {
    const pulse = .55 + .45 * Math.sin(ph), g = new Img(W, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < W; x++) if (!body.has(x, y)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (body.has(x + dx, y + dy)) { g.set(x, y, [255, 232, 160, 255]); break; }
    glow(img, cx, 34, 34, hex('#f2c77a'), .22 * pulse, 30);
    img.blit(body); over(img, g);
    const ay = 1 + Math.round(Math.sin(ph) * 2), A = hex('#ffe8a0');
    for (let k = 0; k < 4; k++) for (let x = -3 + k; x <= 3 - k; x++) img.set(cx + x, ay + 1 + k, k === 0 ? hex('#fff8d0') : A);
    for (let x = -3; x <= 3; x++) img.set(cx + x, ay, hex('#8a6a30'));
  } else { shadowOval(img, cx, 58, 24, 2); img.blit(body); }
}

export function paintLobbyBell(img, row, f, n) {
  const W = 96, cx = 48, ph = f / n * TAU, ang = Math.sin(ph) * .07;
  const frame = new Img(W, 96), bell = new Img(W, 96);
  const fp = new Mask(W, 96), beam = new Mask(W, 96);
  fp.rect(cx - 42, 6, cx - 35, 90); fp.rect(cx + 35, 6, cx + 42, 90); fp.poly([[cx - 42, 40], [cx - 24, 8], [cx - 20, 8], [cx - 38, 44]]); fp.poly([[cx + 42, 40], [cx + 24, 8], [cx + 20, 8], [cx + 38, 44]]);
  beam.rect(cx - 46, 4, cx + 46, 12);
  shade(frame, fp, WOODD, (x, y) => (noise(x, y, 2) > .9 ? 1 : 0)); shade(frame, beam, WOOD, (x, y) => (noise(x, y, 6) > .9 ? -1 : 0));
  for (let y = 12; y < 18; y++) frame.set(cx - 1 + (y & 1), y, BRD[2 + (y & 1)]);
  const hw = (y) => y < 22 ? 5 + (y - 18) * .5 : y < 70 ? 7 + 15 * ((y - 22) / 48) ** 1.6 : 22 + (y - 70) * 1.15;
  const b = new Mask(W, 96), yoke = new Mask(W, 96), clap = new Mask(W, 96);
  rows(b, cx, 18, 83, hw); yoke.rect(cx - 5, 14, cx + 5, 20); clap.ellipse(cx, 84, 4, 4);
  shade(bell, b, BR, (x, y) => (x < cx - 8 ? 1 : x > cx + 10 ? -1 : 0) + (noise(x, y, 8) > .97 ? -1 : 0));
  for (let y = 70; y <= 83; y++) for (let x = cx - 28; x <= cx + 28; x++) if (b.on(x, y)) { const k = y - 70; if (k === 0) bell.set(x, y, BRD[0]); else if (k > 11) bell.set(x, y, BRD[0]); else if (k > 8) bell.set(x, y, BRD[1]); }
  for (const by of [38, 54]) for (let x = cx - 26; x <= cx + 26; x++) if (b.on(x, by) && b.on(x, by + 1)) { bell.set(x, by, BRD[1]); bell.set(x, by + 1, BRD[0]); if (x % 5 === 0) bell.set(x, by - 1, BR[4]); }
  for (let i = 0; i < 10; i++) { const sx = cx - 15 + Math.floor(noise(i, 1, 3) * 30), sy = 26 + Math.floor(noise(i, 2, 3) * 30), len = 4 + Math.floor(noise(i, 3, 3) * 14); for (let k = 0; k < len; k++) if (bell.has(sx, sy + k)) bell.set(sx, sy + k, k & 1 ? hex('#5fb3a8') : hex('#2f6f6c')); }
  // engraved band glyphs
  for (let x = cx - 18; x <= cx + 18; x += 6) { bell.set(x, 46, BRD[0]); bell.set(x + 1, 46, BRD[0]); bell.set(x, 47, BRD[0]); bell.set(x + 1, 45, BRD[0]); }
  shade(bell, yoke, GOLD_(), null); shade(bell, clap, BRD);
  outline(bell, DARK, false);
  const rb = rotate(bell, cx, 14, ang);
  if (f === 1) glow(rb, cx - 12, 60, 14, PALE, .18, 22);
  const out = new Img(W, 96); shadowOval(out, cx, 90, 40, 3); out.blit(frame); out.blit(rb); outline(out, DARK, false); img.blit(out);
}
function GOLD_() { return ramp('#f2c77a', { light: '#fffbe0', shadow: '#3a2030' }); }

export function paintLobbyBoat(img) {
  const W = 96, H = 64, body = new Img(W, H);
  const hull = new Mask(W, H), inner = new Mask(W, H), band = new Mask(W, H), pole = new Mask(W, H), oar = new Mask(W, H), lan = new Mask(W, H), rope = new Mask(W, H);
  hull.poly([[6, 27], [30, 33], [52, 34], [72, 32], [92, 24], [87, 40], [76, 48], [62, 51], [28, 51], [14, 46]]);
  inner.poly([[10, 28], [30, 32], [52, 33], [72, 31], [88, 25], [84, 31], [52, 38], [14, 33]]);
  band.poly([[6, 27], [30, 33], [52, 34], [72, 32], [92, 24], [91, 27], [72, 36], [52, 37], [30, 36], [8, 31]]);
  pole.rect(86, 10, 88, 28); lan.rect(83, 13, 91, 22); oar.line(26, 30, 62, 20, .9); oar.ellipse(64, 19.5, 5, 1.8);
  rope.ellipse(18, 32, 5, 2.5);
  glow(body, 87, 18, 16, hex('#f2c77a'), .4, 16);
  shade(body, hull, WOOD, (x, y) => ((y - 36) % 5 === 0 ? -1 : noise(x, y, 4) > .93 ? -1 : 0));
  shade(body, inner, WOODD); for (let x = 12; x < 88; x++) if (inner.on(x, 31) || inner.on(x, 32)) body.set(x, Math.round(32 + Math.sin(x * .1) * 0), hex('#0c0916'));
  shade(body, band, BR);
  for (let x = 14; x < 86; x += 8) body.set(x, Math.round(30 + (x < 30 ? (x - 14) * .0 : 0) + (x - 14) * .0 + (x > 52 ? -(x - 52) * .15 : 0) + 3), BRD[0]);
  shade(body, rope, ramp('#c9a96a', { shadow: '#1a1224' }));
  shade(body, oar, WOODD); shade(body, pole, WOODD); shade(body, lan, BR);
  for (let y = 15; y < 21; y++) for (let x = 85; x < 90; x++) body.set(x, y, y < 18 ? hex('#fff3c2') : hex('#f2c77a'));
  for (let x = 24; x < 76; x += 14) { body.set(x, 44, BRD[1]); body.set(x + 1, 44, BR[3]); }
  outline(body, DARK, false);
  // water: ripples + waterline shadow
  const wtr = new Img(W, H);
  for (let k = 0; k < 4; k++) { const y = 52 + k * 3; for (let x = 4 + k * 6; x < 92 - k * 6; x++) if (((x + k * 3) >> 2) % 3 !== 2) wtr.blend(x, y, k === 0 ? hex('#0c1a24') : hex('#3f8f85'), k === 0 ? .7 : .35); }
  over(img, wtr); img.blit(body);
}

import { paintGate as paintGateEnv } from '../env/gate.mjs';
export function paintGate(img, row, f) { return paintGateEnv(img, row, f); }
export function paintGateOld(img, row, f) {
  // frames: 0 closed, 1-2 rising, 3 open, 4 locked (rust seal), 5 open with warm light
  const W = 64, body = new Img(W, 48), lift = [0, 9, 18, 26, 0, 26][f] ?? 0, locked = f === 4, warm = f === 5, open = f === 3 || f === 5;
  const pl = new Mask(W, 48), pr = new Mask(W, 48), lin = new Mask(W, 48), sill = new Mask(W, 48), floor = new Mask(W, 48);
  pl.rect(0, 8, 9, 44); pr.rect(55, 8, 64, 44);
  lin.rect(0, 0, 64, 16); lin.subtract((() => { const m = new Mask(W, 48); m.poly([[9, 16], [9, 12], [14, 8], [50, 8], [55, 12], [55, 16]]); m.rect(9, 16, 55, 17); return m; })());
  const door = new Mask(W, 48); door.rect(9, 12, 55, 42); door.subtract((() => { const m = new Mask(W, 48); m.poly([[0, 0], [9, 0], [9, 12], [14, 8], [50, 8], [55, 12], [55, 0], [64, 0], [64, 12], [0, 12]]); return m; })());
  // interior
  for (let y = 8; y < 42; y++) for (let x = 9; x < 55; x++) if (door.on(x, y)) { const g = (y - 8) / 34; body.set(x, y, warm ? [Math.round(lerp(150, 46, g)), Math.round(lerp(96, 28, g)), Math.round(lerp(56, 28, g)), 255] : [Math.round(lerp(14, 8, g)), Math.round(lerp(24, 12, g)), Math.round(lerp(34, 20, g)), 255]); }
  if (warm) glow(body, 32, 30, 20, hex('#ffd890'), .5, 18);
  if (open && !warm) for (let y = 30; y < 42; y++) for (let x = 14; x < 50; x++) if ((x + y) % 5 === 0) body.blend(x, y, hex('#3f8f85'), .25);
  sill.rect(0, 42, 64, 46); floor.rect(9, 42, 55, 43);
  shade(body, pl, STONE, brick); shade(body, pr, STONE, brick); shade(body, lin, STONE, brick); shade(body, sill, STONE, brick);
  // arch voussoir seams
  for (let a = 0; a <= 8; a++) { const x = 9 + a * 5.75; for (let y = 8; y < 16; y++) if (lin.on(x, y) && !door.on(x, y)) body.set(Math.round(x), y, STONE[0]); }
  // bars
  const bar = new Mask(W, 48), band = new Mask(W, 48), plate = new Mask(W, 48), tips = new Mask(W, 48);
  for (let x = 12; x < 54; x += 5) { bar.rect(x, 8 - lift, x + 2, 42 - lift); tips.poly([[x, 42 - lift], [x + 2, 42 - lift], [x + 1, 46 - lift]]); }
  band.rect(10, 20 - lift, 54, 22 - lift); band.rect(10, 33 - lift, 54, 35 - lift);
  const win = new Mask(W, 48); win.poly([[9, 42], [9, 12], [14, 8], [50, 8], [55, 12], [55, 42]]);
  bar.clip(win); band.clip(win); tips.clip(win);
  for (let y = 8; y < 44; y++) for (let x = 9; x < 55; x++) if (win.on(x, y) && (y > 16 || (x > 14 && x < 50)) && !(y < 17 && lin.on(x, y) && !door.on(x, y))) { /* clip handled below */ }
  const barsImg = new Img(W, 48); shade(barsImg, bar, IRON); shade(barsImg, tips, IRON); shade(barsImg, band, IRON);
  const lockY = 25 - lift;
  plate.rect(26, lockY, 38, lockY + 8); plate.clip(win);
  const pimg = new Img(W, 48); shade(pimg, plate, BR); if (lockY + 4 > 8) { pimg.set(32, lockY + 3, DARK); pimg.set(32, lockY + 4, DARK); pimg.set(32, lockY + 5, DARK); pimg.set(31, lockY + 3, DARK); }
  // bars hide behind the lintel (draw only below it: lintel is drawn after)
  body.blit(barsImg); body.blit(pimg);
  if (locked) { glow(body, 32, 29, 12, RUST, .55, 10); for (let k = -3; k <= 3; k++) { body.set(32 + k, 29, RUST); body.set(32, 29 + k, RUST); } for (const [dx, dy] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) body.set(32 + dx, 29 + dy, hex('#ffd0c0')); ring(body, 32, 29, 5, 5, RUST, .9); }
  if (f === 1 || f === 2) for (let i = 0; i < 9; i++) { const y = 18 + ((noise(i, f, 2) * 24 + f * 7) % 24); body.set(11 + noise(i, 1, f) * 42, y, hex('#b6b0a0')); }
  // redraw lintel over bars
  const top = new Img(W, 48); shade(top, lin, STONE, brick);
  for (let x = 0; x < 64; x++) for (let y = 0; y < 17; y++) if (lin.on(x, y)) { const c = top.get(x, y); if (c) body.set(x, y, c); }
  // keystone: brass bell
  const bell = new Mask(W, 48); bell.ellipse(32, 6, 5, 4.5).poly([[27, 6], [37, 6], [40, 13], [24, 13]]); bell.ellipse(32, 14, 2, 1.5);
  shade(body, bell, BR); body.set(32, 14, BRD[0]);
  if (!locked && !open) body.set(32, 3, BR[4]);
  if (locked) glow(body, 32, 8, 8, RUST, .35, 8);
  outline(body, DARK, false);
  shadowOval(img, 32, 44, 28, 2, 80); img.blit(body);
}
