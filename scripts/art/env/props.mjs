// 16 dungeon props, 48x48 cells, ground contact at (24,42).
import { Img, Mask, ramp, shade, outline, noise, hex } from '../paint.mjs';
import { H } from './lib.mjs';

const R = {
  clay: ramp('#8a5236', { shadow: '#1d1018' }), stone: ramp('#6e6a66', { shadow: '#15141e' }), wood: ramp('#6f4a2c', { shadow: '#1a0f12' }),
  iron: ramp('#4e5258', { shadow: '#0c0d16' }), bronze: ramp('#a8742c', { shadow: '#24120e' }), bone: ramp('#c9bfa4', { shadow: '#2a2030' }),
  cloth: ramp('#7a2330', { shadow: '#160710' }), moss: ramp('#4a6a30', { shadow: '#0c1410' }), wax: ramp('#d8cdb0', { shadow: '#2a2028' }),
};
const OL = hex('#0d0a12');
const rock = (m, v) => (x, y) => (noise(x, y, v) > .84 ? 1 : noise(x, y, v + 1) < .1 ? -1 : 0);
function shadowUnder(img, cx, cy, rx, ry) {
  for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry; if (dx * dx + dy * dy <= 1 && !img.has(x, y)) img.set(x, y, [8, 6, 12, 105]);
  }
}
function flame(img, cx, by, h, w) { // layered flame: red -> orange -> yellow -> white core
  const cols = ['#b8321c', '#f0701c', '#ffb830', '#fff0a0'];
  cols.forEach((c, i) => { const m = new Mask(48, 48), hh = h * (1 - i * .22), ww = w * (1 - i * .24);
    m.poly([[cx - ww, by], [cx - ww * .8, by - hh * .45], [cx - ww * .1, by - hh], [cx + ww * .5, by - hh * .55], [cx + ww, by - hh * .2], [cx + ww * .8, by]]);
    m.ellipse(cx, by - 1, ww, ww * .6);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (m.on(x, y)) img.set(x, y, hex(c)); });
}
let late = [];
function glow(img, cx, cy, r, col, a) { late.push([img, cx, cy, r, col, a]); }
function glowNow(img, cx, cy, r, col, a) {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
    const d = Math.hypot(x - cx, (y - cy) * 1.1) / r; if (d > 1 || img.has(x, y)) continue;
    img.set(x, y, [col[0], col[1], col[2], Math.round(a * (1 - d) ** 2 * 255)]);
  }
}

export function paintProp(img, i) {
  late = [];
  const m = new Mask(48, 48); let tex = null, rp = R.stone, done = false;
  const fin = (sh = [24, 42, 12, 3]) => { outline(img, OL, true); shadowUnder(img, ...sh); };
  switch (i) {
    case 0: { rp = R.clay; m.ellipse(24, 31, 10, 11).rect(19, 15, 29, 22).ellipse(24, 16, 7, 2.6).ellipse(24, 15, 6, 2); shade(img, m, rp, rock(m, 3));
      for (let x = 15; x < 33; x++) { img.set(x, 25, R.clay[1]); img.set(x, 26, R.clay[3]); } for (let x = 20; x < 28; x++) img.set(x, 15, hex('#1b0d0c')); fin(); break; }
    case 1: { m.ellipse(24, 29, 12.5, 13.5).rect(12, 22, 36, 37); shade(img, m, R.wood, (x, y) => (x % 5 === 0 ? -1 : 0) + (noise(x, y, 8) > .88 ? 1 : 0));
      for (const y of [21, 36]) for (let x = 12; x < 37; x++) if (m.on(x, y)) { img.set(x, y, R.iron[3]); img.set(x, y + 1, R.iron[1]); }
      const t = new Mask(48, 48).ellipse(24, 17, 11, 4); shade(img, t, R.wood, rock(t, 4)); fin([24, 42, 13, 3]); break; }
    case 2: { // chain pile on floor
      const pts = []; for (let k = 0; k < 11; k++) { const t = k / 10; pts.push([9 + t * 30, 34 + Math.sin(t * 6.2) * 4 + t * 2]); }
      pts.forEach(([x, y], k) => { const a = new Mask(48, 48); if (k % 2) a.ellipse(x, y, 2.4, 3.6); else a.ellipse(x, y, 3.8, 2.4); shade(img, a, R.iron, null); });
      for (const [x, y] of pts) { img.set(x, y, [0, 0, 0, 0]); } outline(img, OL, false); shadowUnder(img, 24, 40, 17, 2); break; }
    case 3: { // lit brazier
      glow(img, 24, 20, 22, [255, 150, 50], .38);
      const b = new Mask(48, 48).poly([[10, 22], [38, 22], [32, 33], [16, 33]]).ellipse(24, 22, 14, 3.5); shade(img, b, R.iron, rock(b, 5));
      const l = new Mask(48, 48); for (const x of [17, 24, 31]) l.line(x - (x - 24) * .0, 32, x + (x - 24) * .35, 41, .9); shade(img, l, R.iron, null);
      const c = new Mask(48, 48).ellipse(24, 22, 11.5, 2.6); for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (c.on(x, y)) img.set(x, y, hex('#d65a1c'));
      flame(img, 24, 21, 17, 8); for (let k = 0; k < 7; k++) { const x = 15 + Math.floor(noise(k, 1, 2) * 18), y = 18 - Math.floor(noise(k, 2, 2) * 17); img.set(x, y, hex('#ffd060')); }
      fin(); break; }
    case 4: { const f = new Mask(48, 48).rect(11, 24, 37, 42), t = new Mask(48, 48).rect(11, 14, 37, 24);
      shade(img, f, R.wood, (x, y) => (y % 6 === 5 ? -1 : 0) + (noise(x, y, 6) > .9 ? 1 : 0)); shade(img, t, R.wood, (x, y) => ((x % 7 === 3) ? -1 : 0));
      for (let k = 0; k < 26; k++) { img.set(11 + k, 24, R.wood[4]); img.set(11 + k, 25, R.wood[3]); }
      for (let y = 14; y < 42; y++) for (const x of [12, 13, 34, 35]) img.set(x, y, y < 24 ? R.iron[2] : R.iron[1]);
      for (const [x, y] of [[13, 27], [35, 27], [13, 39], [35, 39]]) img.set(x, y, R.bronze[4]); fin([24, 42, 14, 3]); break; }
    case 5: { // glowing floor rune (flat)
      for (let y = 22; y <= 42; y++) for (let x = 5; x <= 43; x++) { const dx = (x - 24) / 19, dy = (y - 32) / 9.5, d = dx * dx + dy * dy; if (d <= 1) img.set(x, y, d > .8 ? hex('#2a2828') : mixc(hex('#222024'), hex('#38343a'), noise(x, y, 5))); }
      const rr = (rx, ry, c, a) => { for (let t = 0; t < 360; t += 2) { const x = 24 + Math.cos(t * Math.PI / 180) * rx, y = 32 + Math.sin(t * Math.PI / 180) * ry; img.set(x, y, c); } };
      rr(14, 6.8, hex('#4fd6c4')); rr(10, 4.8, hex('#2c8f8c'));
      for (const [x, y, w, h] of [[24, 28, 0, 8], [19, 31, 10, 0], [21, 29, 2, 2], [27, 33, 2, 2]]) for (let k = 0; k <= Math.max(w, h); k++) img.set(x + (w ? k : 0) - (w ? 0 : 0), y + (h ? k : 0), hex('#8ff5e3'));
      glow(img, 24, 32, 22, [60, 220, 200], .22); break; }
    case 6: { // floor grate (flat)
      const m2 = new Mask(48, 48).rect(8, 25, 40, 41); shade(img, m2, R.stone, rock(m2, 7));
      for (let y = 28; y < 39; y++) for (let x = 12; x < 37; x++) img.set(x, y, hex('#07060a'));
      for (let x = 14; x < 36; x += 4) for (let y = 28; y < 39; y++) { img.set(x, y, R.iron[3]); img.set(x + 1, y, R.iron[1]); }
      for (let x = 12; x < 37; x++) img.set(x, 33, R.iron[2]); outline(img, OL, true); break; }
    case 7: { // bone pile + skull
      const b = new Mask(48, 48).line(8, 38, 30, 35, 1.6).ellipse(8, 37.5, 2.6, 2.4).ellipse(9, 40, 2.4, 2).ellipse(31, 34.5, 2.4, 2.4).ellipse(31, 37, 2.2, 2)
        .line(20, 40, 41, 41, 1.5).ellipse(41, 40, 2.4, 2.2).ellipse(42, 42, 2, 1.8);
      shade(img, b, R.bone, null);
      const s = new Mask(48, 48).ellipse(24, 28, 8.5, 7.5).rect(19, 30, 29, 37); shade(img, s, R.bone, rock(s, 9));
      for (const x of [20, 26]) { for (let y = 26; y < 30; y++) for (let k = 0; k < 3; k++) img.set(x + k, y, hex('#0a0810')); }
      img.set(24, 31, hex('#0a0810')); for (let x = 20; x < 29; x += 2) img.set(x, 36, hex('#2a2230')); fin([24, 42, 18, 3]); break; }
    case 8: { const u = new Mask(48, 48).ellipse(24, 28, 11, 13).rect(18, 12, 30, 18).ellipse(24, 12, 9, 2.8);
      shade(img, u, R.stone, rock(u, 11)); for (const y of [22, 33]) for (let x = 14; x < 35; x++) if (u.on(x, y)) { img.set(x, y, R.stone[1]); img.set(x, y + 1, R.stone[3]); }
      for (let x = 20; x < 28; x++) img.set(x, 11, hex('#0e0c12'));
      for (let k = 0; k < 4; k++) img.set(20 + k * 2, 27 + (k % 2), R.bronze[3]); fin(); break; }
    case 9: { const p = new Mask(48, 48).rect(13, 20, 35, 42).rect(15, 14, 33, 20).poly([[15, 14], [20, 9], [25, 12], [30, 7], [33, 14]]).rect(11, 38, 37, 42);
      shade(img, p, R.stone, (x, y) => (x % 6 === 1 ? -1 : 0) + (noise(x, y, 12) > .86 ? 1 : 0) + (y === 21 ? -1 : 0)); fin([24, 42, 15, 3]); break; }
    case 10: { glow(img, 24, 12, 20, [255, 150, 50], .35);
      const s = new Mask(48, 48).rect(22, 18, 26, 40).ellipse(24, 41, 7, 2.2).poly([[15, 10], [33, 10], [28, 19], [20, 19]]); shade(img, s, R.iron, null);
      flame(img, 24, 11, 15, 6.5); for (let x = 15; x < 33; x++) { img.set(x, 10, hex('#e8671a')); } fin([24, 42, 8, 2]); break; }
    case 11: { const rs = [[14, 36, 9, 6], [28, 37, 8, 5], [22, 31, 7, 6], [35, 40, 4, 2.6], [8, 41, 4, 2.6]];
      rs.forEach(([x, y, rx, ry], k) => { const r = new Mask(48, 48).poly([[x - rx, y + ry * .4], [x - rx * .6, y - ry], [x + rx * .3, y - ry * 1.1], [x + rx, y - ry * .2], [x + rx * .8, y + ry]]); shade(img, r, R.stone, rock(r, 20 + k)); });
      outline(img, OL, true); shadowUnder(img, 24, 42, 17, 2); break; }
    case 12: { const base = new Mask(48, 48).rect(10, 26, 38, 41), lid = new Mask(48, 48).rect(10, 17, 38, 26).ellipse(24, 18, 14, 4);
      shade(img, base, R.wood, (x, y) => (y % 5 === 4 ? -1 : 0) + (noise(x, y, 13) > .9 ? 1 : 0)); shade(img, lid, R.wood, (x, y) => (x % 6 === 2 ? -1 : 0));
      for (const x of [13, 14, 33, 34]) for (let y = 15; y < 41; y++) img.set(x, y, y > 25 ? R.bronze[1] : R.bronze[2]);
      for (let x = 10; x < 38; x++) { img.set(x, 26, R.bronze[3]); img.set(x, 27, R.bronze[1]); }
      for (let y = 25; y < 31; y++) for (let x = 21; x < 28; x++) img.set(x, y, R.bronze[(y === 25 || x === 21) ? 4 : 2]); img.set(24, 28, hex('#1a0e08')); fin([24, 42, 15, 3]); break; }
    case 13: { const pole = new Mask(48, 48).rect(23, 4, 26, 41).rect(11, 4, 38, 7); shade(img, pole, R.wood, null);
      const cl = new Mask(48, 48).poly([[14, 7], [34, 7], [34, 30], [29, 34], [24, 29], [19, 35], [14, 29]]); shade(img, cl, R.cloth, (x, y) => (x % 5 === 0 ? -1 : 0));
      for (let y = 12; y < 26; y++) for (let x = 20; x < 29; x++) { const dx = (x - 24.5) / 4.2, dy = (y - 17) / 5; if (dx * dx + dy * dy < 1 && dy < .9) img.set(x, y, dy > .5 ? R.bronze[1] : R.bronze[3]); }
      for (let y = 22; y < 25; y++) img.set(24, y, R.bronze[3]);
      img.set(11, 4, R.bronze[4]); img.set(37, 4, R.bronze[4]); fin([24, 42, 9, 2]); break; }
    case 14: { const sh = new Mask(48, 48).poly([[10, 40], [13, 26], [20, 18], [30, 15], [35, 20], [32, 28], [29, 40]]).subtract(new Mask(48, 48).poly([[20, 40], [22, 31], [27, 24], [30, 31], [27, 40]]));
      shade(img, sh, R.bronze, (x, y) => (noise(x >> 1, y >> 1, 15) > .8 ? 1 : 0) + (y % 9 === 4 ? -1 : 0));
      for (let y = 27; y < 40; y++) for (let x = 13; x < 31; x++) if (sh.on(x, y) && noise(x, y, 16) > .82) img.set(x, y, hex('#3f7a6a')); // verdigris
      const c = new Mask(48, 48).poly([[33, 40], [35, 35], [41, 36], [42, 40]]); shade(img, c, R.bronze, null); fin([24, 42, 17, 3]); break; }
    case 15: { const wx = [[16, 32, 5, 9], [24, 28, 6, 13], [32, 34, 4, 7]];
      glow(img, 24, 20, 18, [255, 170, 70], .3);
      const pl = new Mask(48, 48).ellipse(24, 39, 14, 3.4); shade(img, pl, R.stone, null);
      for (const [x, y, w, h] of wx) { const c = new Mask(48, 48).rect(x - w / 2, 38 - h, x + w / 2, 39).ellipse(x, 38, w / 2 + 1.5, 1.5); shade(img, c, R.wax, null); flame(img, x, 38 - h - 1, 4.5, 1.8); }
      fin([24, 42, 15, 2]); break; }
  }
  for (const g of late) glowNow(...g);
  return img;
}
function mixc(a, b, t) { return a.map((v, i) => i === 3 ? 255 : Math.round(v + (b[i] - v) * t)); }
export function propSheet(cell, r, f) { paintProp(cell, (r === 1 || r === 'b' ? 8 : 0) + f); }
