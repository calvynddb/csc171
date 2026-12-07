import { Img, part, px, line, disc, star, PAL, hex, noise, rotateCentered, edge, ramp } from './common.mjs';
const wood = '#8a5a36', brass = '#c8923c', leather = '#5a3a2e';
const grain = (s) => (x, y) => (noise(x, y, s) > .8 ? -1 : noise(x, y, s + 3) > .9 ? 1 : 0);
const Z = (n) => n; // keeps intent explicit

/** Each painter draws the weapon pointing RIGHT, grip around x=10..18, y=24, unoutlined, on 48x48. */
const W = {
  echo(img) {
    part(img, m => { m.rect(3, 23, 18, 27); m.ellipse(3.5, 25, 2, 2.2); }, wood, { tex: (x, y) => (x % 4 === 0 ? -1 : y === 23 ? 1 : 0) });
    part(img, m => m.rect(5, 22, 7, 28), brass); part(img, m => m.rect(15, 21, 19, 29), brass);
    // bell body: dome + flare, mouth faces right
    part(img, m => { m.ellipse(23, 25, 5, 8); m.poly([[22, 17], [31, 16], [36, 12.5], [42, 8.5], [42, 41.5], [36, 37.5], [31, 34], [22, 33]]); },
      brass, { tex: (x, y) => (x > 30 && x < 40 && Math.abs(y - 25) < 2 && (x + y) % 5 === 0 ? 1 : 0) });
    part(img, m => m.rect(39, 8, 43, 42), '#e0b050'); // lip band
    part(img, m => m.ellipse(42, 25, 2.2, 16.5), '#241a22'); // dark mouth
    part(img, m => m.ellipse(39, 25, 2.6, 2.6), '#f2c77a'); // clapper
    px(img, 38, 24, PAL.gold[4]);
    for (const [x, y, c] of [[28, 25, 3], [33, 21, 2], [33, 29, 2], [36, 25, 2]]) px(img, x, y, PAL.teal[c]); // runes
    px(img, 24, 20, PAL.gold[4]); px(img, 25, 19, PAL.gold[3]);
  },
  reed(img) {
    // long hollow reed tube with nodes, twine and a brass mouthpiece
    part(img, m => m.rect(5, 22, 46, 27), '#a9a45a', { ramp: { light: '#f6efb0' }, tex: (x, y) => ((x - 5) % 11 === 0 ? -2 : (x - 5) % 11 === 1 ? -1 : y === 22 ? 1 : noise(x, y, 4) > .86 ? -1 : 0) });
    for (const x of [14, 31]) part(img, m => m.rect(x, 21, x + 3, 28), '#b0603f', { tex: (xx, y) => ((xx + y) % 2 ? -1 : 0) });
    part(img, m => { m.rect(2, 21, 8, 28); m.rect(1, 22, 3, 27); }, brass);
    px(img, 4, 24, PAL.gold[4]); px(img, 5, 23, PAL.gold[3]);
    part(img, m => m.ellipse(46.5, 24.5, 1.4, 2.6), '#1d1a1c'); // bore
    px(img, 45, 24, PAL.teal[3]);
    // tassel with teal beads
    line(img, 22, 28, 22, 33, hex('#7a5a3a')); px(img, 22, 31, PAL.teal[2]); px(img, 22, 34, PAL.teal[3]);
    px(img, 21, 35, PAL.coral[2]); px(img, 22, 35, PAL.coral[1]); px(img, 23, 35, PAL.coral[2]);
    for (let y = 20; y < 22; y++) px(img, 25 + (y - 20) * 2, y, PAL.gold[3]);
  },
  fan(img) {
    const px0 = 18, py0 = 25, L = 29, cols = ['#d9697a', '#f0b8a6', '#e0877a', '#f0b8a6', '#d9697a'], order = [0, 4, 1, 3, 2];
    for (const i of order) {
      const a = (-50 + i * 25) * Math.PI / 180, w = 13.5 * Math.PI / 180, pts = [[px0, py0]];
      for (let k = 0; k <= 6; k++) { const t = a - w + (2 * w) * k / 6; pts.push([px0 + Math.cos(t) * (L - 3 * Math.abs(k - 3) * .3), py0 + Math.sin(t) * (L - 3 * Math.abs(k - 3) * .3)]); }
      part(img, m => m.poly(pts), cols[i], { ramp: { light: '#fff0e0' } });
      for (let r = 7; r < L - 1; r++) px(img, px0 + Math.cos(a) * r, py0 + Math.sin(a) * r, i % 2 ? PAL.coral[1] : PAL.coral[3]); // rib
      px(img, px0 + Math.cos(a) * (L - 1), py0 + Math.sin(a) * (L - 1), PAL.gold[3]);
    }
    part(img, m => m.rect(3, 23, 17, 27), wood, { tex: grain(2) });
    part(img, m => m.ellipse(18, 25, 3.3, 3.8), brass); px(img, 17, 24, PAL.gold[4]);
    px(img, 4, 25, PAL.teal[2]);
  },
  lance(img) {
    part(img, m => m.rect(1, 23, 36, 27), '#6b4a35', { tex: grain(7) });
    part(img, m => m.rect(9, 22, 21, 28), leather, { tex: (x, y) => ((x + y) % 3 === 0 ? 1 : 0) });
    part(img, m => m.rect(0, 22, 4, 28), brass); part(img, m => m.rect(28, 21.5, 31, 28.5), brass);
    part(img, m => m.rect(34, 21, 38, 29), brass);
    part(img, m => m.poly([[37, 25], [40, 19], [47, 25], [40, 31]]), '#7ad1bf', { ramp: { light: '#f4fffb' } });
    for (let x = 39; x < 46; x++) px(img, x, 25, PAL.teal[4]); px(img, 40, 21, PAL.teal[3]); px(img, 41, 22, PAL.teal[3]);
    // brine pennant
    part(img, m => m.poly([[31, 22.5], [25, 17], [21, 18.5], [24, 21], [17, 20], [22, 23.5], [31, 24]]), '#2f8590', { ramp: { light: '#c2f4e6' } });
    px(img, 20, 20, PAL.teal[3]);
  },
  mortar(img) {
    part(img, m => { m.rect(9, 17, 38, 33); m.ellipse(9, 25, 3, 8); }, '#b0654a', { ramp: { light: '#ffd9a8' }, tex: (x, y) => (noise(x, y, 9) > .88 ? -1 : noise(x, y, 5) > .92 ? 1 : (x + y * 3) % 17 === 0 ? -2 : 0) });
    for (const x of [14, 26]) part(img, m => m.rect(x, 16, x + 2, 34), brass);
    part(img, m => m.rect(35, 13, 41, 37), brass); // collar
    part(img, m => m.ellipse(41.2, 25, 2.6, 11), '#1a1218');
    px(img, 41, 25, PAL.gold[3]); px(img, 41, 24, PAL.gold[2]); px(img, 41, 26, PAL.gold[1]);
    part(img, m => m.rect(14, 32, 21, 40), wood, { tex: grain(11) }); part(img, m => m.rect(13, 31, 22, 34), brass);
    for (const [x, y] of [[36, 16], [36, 33], [14, 18], [26, 18]]) px(img, x, y, PAL.gold[4]);
    px(img, 4, 25, PAL.gold[1]);
  },
  chakram(img) {
    const cx = 29, cy = 25, R = 15, r = 8.5;
    part(img, m => m.rect(4, 23, 15, 27), wood, { tex: grain(4) }); part(img, m => m.rect(11, 22, 15, 28), brass);
    part(img, m => {
      m.ellipse(cx, cy, R, R); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .2; m.poly([[cx + Math.cos(a - .26) * (R - 1), cy + Math.sin(a - .26) * (R - 1)], [cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4)], [cx + Math.cos(a + .26) * (R - 1), cy + Math.sin(a + .26) * (R - 1)]]); }
      const hole = new (m.constructor)(m.w, m.h); hole.ellipse(cx, cy, r, r); m.subtract(hole);
    }, '#7f9fa0', { ramp: { light: '#f4fffb' } });
    for (let a = 0; a < 6.3; a += .05) { px(img, cx + Math.cos(a) * (r + .6), cy + Math.sin(a) * (r + .6), PAL.teal[a > 3.4 && a < 5.2 ? 4 : 2]); }
    for (const a of [3.9, 4.4]) px(img, cx + Math.cos(a) * 12, cy + Math.sin(a) * 12, PAL.teal[4]);
  },
};
const ORDER = ['echo', 'reed', 'fan', 'lance', 'mortar', 'chakram'];
/** held row: pointing right, outlined. */
export function held(cell, f) { W[ORDER[f]](cell); edge(cell, true); }
const ICON_ROT = { echo: -42, reed: -40, fan: -28, lance: -40, mortar: -32, chakram: 12 };
/** icon row: diagonal showcase art, bbox-centred. */
export function icon(cell, f) {
  const t = new Img(48, 48); W[ORDER[f]](t); const id = ORDER[f];
  const r = rotateCentered(t, ICON_ROT[id], id === 'lance' || id === 'reed' ? .92 : .98);
  edge(r); cell.blit(r);
  star(cell, id === 'chakram' ? 36 : 38, 10, 2, PAL.gold, false);
}
export const paintWeapons = (cell, r, f) => (r ? icon : held)(cell, f);
