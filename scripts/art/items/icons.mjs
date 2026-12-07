import { Img, Mask, ramp, shade, part, px, line, disc, ring, arc, star, polyFill, rotPts, PAL, hex, noise, edge } from './common.mjs';
const G = PAL.gold, T = PAL.teal, R = PAL.rust, C = PAL.coral, S = PAL.smoke;
const brass = '#c8923c', wood = '#8a5a36', iron = '#667078', teal = '#4fb3a6';
const sector = (cx, cy, r, a0, a1, n = 10) => [[cx, cy], ...Array.from({ length: n + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; })];
const sub = (m, f) => { const h = new Mask(m.w, m.h); f(h); m.subtract(h); };
function bellV(i, cx, cy, s = 1, base = brass) {
  part(i, m => { m.ellipse(cx, cy - 3 * s, 4.6 * s, 5.2 * s); m.poly([[cx - 4.4 * s, cy - 3 * s], [cx + 4.4 * s, cy - 3 * s], [cx + 7.4 * s, cy + 5 * s], [cx - 7.4 * s, cy + 5 * s]]); m.rect(cx - 8.2 * s, cy + 4 * s, cx + 8.2 * s, cy + 6.4 * s); }, base);
  part(i, m => m.rect(cx - 1, cy - 9.5 * s, cx + 1.2, cy - 6.5 * s), base); part(i, m => m.ellipse(cx, cy + 7.6 * s, 2, 1.9), G[2]);
}
function lantern(i, cx, cy, glow = G) {
  arc(i, cx, cy - 8, 3.5, Math.PI, 2 * Math.PI, G[1], 1);
  part(i, m => m.rect(cx - 5, cy - 7, cx + 5, cy - 4), brass); part(i, m => m.rect(cx - 5.5, cy + 6, cx + 5.5, cy + 9), brass);
  part(i, m => m.rect(cx - 4, cy - 4, cx + 4, cy + 6), '#e0a040', { ramp: { light: '#fff3c0' } });
  for (const x of [cx - 4, cx + 3]) for (let y = cy - 4; y < cy + 6; y++) px(i, x, y, hex('#6b3f26'));
  disc(i, cx, cy + 1, 3, [glow[2], glow[3], glow[4]]);
}
function heart(i, cx, cy, s, pal = R) { const m = new Mask(i.w, i.h); m.ellipse(cx - 2 * s, cy - 1 * s, 2.6 * s, 2.6 * s); m.ellipse(cx + 2 * s, cy - 1 * s, 2.6 * s, 2.6 * s); m.poly([[cx - 4.6 * s, cy], [cx + 4.6 * s, cy], [cx, cy + 5 * s]]);
  const t = new Img(i.w, i.h); shade(t, m, ramp('#e0584f', { light: '#ffd0c0' })); i.blit(t); px(i, cx - 3 * s, cy - 2 * s, hex('#fff0e2')); }
const bubble = (i, x, y, r) => { ring(i, x, y, r, 1.2, [T[1], T[3], T[4]]); px(i, x - r + 1, y - r + 1, T[4]); };

const ICON = {
  secondEcho(i) { bellV(i, 11, 16, .8); for (const [r, c] of [[9, G[3]], [12.5, T[2]], [16, T[1]]]) arc(i, 11, 14, r, -.7, .7, c, 2); },
  quickRecovery(i) {
    part(i, m => { m.poly([[10, 7], [22, 7], [17, 16], [22, 25], [10, 25], [15, 16]]); }, '#9ad8d0', { ramp: { light: '#f4fffb' } });
    polyFill(i, [[12, 24], [20, 24], [16.5, 19]], G[2]); polyFill(i, [[12, 8], [20, 8], [16.5, 11.5]], G[1]); line(i, 16, 14, 16, 19, G[3]);
    part(i, m => { m.rect(8, 4, 24, 7); m.rect(8, 25, 24, 28); }, brass); px(i, 12, 9, T[4]); px(i, 12, 11, T[4]);
  },
  wakeStep(i) {
    ring(i, 16, 23, 12, 1.6, T.slice(1), { ry: 4.5 }); ring(i, 16, 23, 7, 1.4, T.slice(2), { ry: 2.8 });
    part(i, m => m.poly([[6, 5], [11, 5], [18, 13], [11, 21], [6, 21], [13, 13]]), '#e8b050'); part(i, m => m.poly([[14, 5], [19, 5], [26, 13], [19, 21], [14, 21], [21, 13]]), '#7ad1bf', { ramp: { light: '#f4fffb' } });
  },
  piercing(i) {
    for (const x of [12, 19]) part(i, m => m.ellipse(x, 16, 2.6, 9.5), '#e8a090', { ramp: { light: '#fff0e0' } });
    part(i, m => m.rect(2, 15, 24, 18), '#b98a52', { ramp: { light: '#fff0c8' } });
    part(i, m => m.poly([[22, 11], [30, 16.5], [22, 22]]), '#c8d8d8', { ramp: { light: '#ffffff' } });
    for (const [x, y, c] of [[3, 12, T[3]], [4, 13, T[3]], [5, 14, T[3]], [3, 21, T[2]], [4, 20, T[2]], [5, 19, T[2]]]) px(i, x, y, c); star(i, 26, 9, 2, G, false);
  },
  heavyShell(i) {
    part(i, m => m.poly(sector(16, 26, 13, Math.PI, 2 * Math.PI, 14)), '#e0877a', { ramp: { light: '#fff0e0' } });
    for (let k = 1; k < 6; k++) { const a = Math.PI + k * Math.PI / 6; for (let r = 4; r < 13; r++) px(i, 16 + Math.cos(a) * r, 26 + Math.sin(a) * r, k % 2 ? C[1] : C[3]); }
    part(i, m => m.rect(11, 25, 21, 28), brass); part(i, m => m.rect(14, 28, 18, 29.5), '#6b3f26'); for (let k = 0; k < 7; k++) px(i, 5 + k * 3.5, 13 + Math.abs(k - 3) * 1.2 - (k % 2), k % 2 ? C[3] : C[2]);
  },
  lanternHeart(i) { lantern(i, 16, 15, R); heart(i, 16, 15, .8); px(i, 11, 24, G[3]); },
  undertow(i) {
    const pts = []; for (let a = 0; a < 11; a += .25) { const r = 1.5 + a * .9; pts.push([16 + Math.cos(a) * r * 1, 14 + Math.sin(a) * r * .95]); }
    for (let k = 0; k < pts.length - 1; k++) { const w = k > 16 ? 1.7 : 1.2; part(i, m => m.line(pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1], w), teal, { ramp: { light: '#f4fffb' } }); }
    polyFill(i, [[24, 17], [30, 22], [24, 26]], T[3]); polyFill(i, [[16, 6], [22, 9], [16, 12]], T[2]);
  },
  riptide(i) {
    part(i, m => { m.ellipse(13, 15, 10, 10); sub(m, h => h.ellipse(17, 17, 8, 8)); m.rect(3, 22, 25, 27); }, teal, { ramp: { light: '#f4fffb' } });
    for (let x = 4; x < 25; x += 4) { px(i, x, 24, T[3]); px(i, x + 1, 23, T[4]); }
    part(i, m => m.poly([[22, 8], [30, 14], [22, 20]]), '#e8b050');
  },
  brineSkin(i) {
    part(i, m => m.poly([[6, 6], [26, 6], [26, 16], [16, 28], [6, 16]]), '#3f9fa8', { ramp: { light: '#e0fff6' }, tex: (x, y) => (((x + ((y >> 1) & 1) * 2) % 4 === 0) && y % 2 === 0 ? 1 : (y % 4 === 3 ? -1 : 0)) });
    part(i, m => m.rect(6, 6, 26, 8), '#e8b050'); px(i, 11, 11, T[4]); px(i, 12, 10, T[4]);
    polyFill(i, [[16, 11], [19, 16], [16, 20], [13, 16]], T[4]); polyFill(i, [[16, 13], [18, 16], [16, 18], [14, 16]], T[1]);
  },
  echoMark(i) {
    ring(i, 16, 16, 11, 2.2, G.slice(1)); ring(i, 16, 16, 5.5, 1.8, G.slice(1)); disc(i, 16, 16, 2, [G[2], G[4]]);
    for (const [x0, y0, x1, y1] of [[16, 1, 16, 6], [16, 26, 16, 31], [1, 16, 6, 16], [26, 16, 31, 16]]) line(i, x0, y0, x1, y1, T[3]);
  },
  bellToll(i) { bellV(i, 16, 15, 1); for (const s of [-1, 1]) { arc(i, 16 + s * 1, 14, 12, s > 0 ? -.5 : Math.PI - .5, s > 0 ? .5 : Math.PI + .5, G[3], 1); arc(i, 16 + s * 1, 14, 14.5, s > 0 ? -.45 : Math.PI - .45, s > 0 ? .45 : Math.PI + .45, T[2], 1); } },
  stillWater(i) {
    for (const [rx, ry, c] of [[13, 6.5, T.slice(0, 3)], [9, 4.5, T.slice(1, 4)], [5, 2.5, T.slice(2, 5)]]) ring(i, 16, 21, rx, 1.6, c, { ry });
    part(i, m => { m.ellipse(16, 11, 2.6, 3); m.poly([[16, 3], [13.6, 10], [18.4, 10]]); }, '#7ad1bf', { ramp: { light: '#f4fffb' } });
  },
  // ---- items
  smokeLantern(i) {
    lantern(i, 16, 21, G); for (const [x, y, r, c] of [[13, 10, 4.5, S[1]], [19, 8, 4, S[2]], [16, 4.5, 3.6, S[3]], [22, 13, 3, S[1]]]) disc(i, x, y, r, [S[0], c, S[Math.min(3, S.indexOf(c) + 1)]]);
  },
  tideWard(i) {
    ring(i, 16, 16, 12.5, 2, T.slice(1), { a: 255 }); disc(i, 16, 16, 10.5, [T[0], T[0]], { a: 170 });
    for (const y of [12, 16, 20]) for (let x = 8; x < 25; x++) { const yy = y + Math.round(Math.sin(x * .9 + y) * 1.2); px(i, x, yy, y === 16 ? G[3] : T[2]); }
    star(i, 23, 8, 2, T, false);
  },
  anchorMine(i) {
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8; part(i, m => m.poly(rotPts([[6, -2], [11.5, 0], [6, 2]], a, 16, 18)), '#8a8a90'); }
    part(i, m => m.ellipse(16, 18, 8.5, 8.5), iron, { ramp: { light: '#e0f0f0' }, tex: (x, y) => (noise(x, y, 2) > .9 ? -1 : 0) });
    part(i, m => m.rect(7.5, 17, 24.5, 19), '#4a5058'); for (const [x, y] of [[11, 14], [21, 14], [11, 22], [21, 22]]) px(i, x, y, G[3]);
    ring(i, 16, 5.5, 3.6, 1.6, G.slice(1)); line(i, 16, 9, 16, 11, G[1]); px(i, 16, 18, R[2]);
  },
  blinkShell(i) {
    for (const [x, a] of [[6, 70], [12, 130]]) { ring(i, x, 16, 5, 1.5, T.slice(1), { keep: a / 255, seed: x }); }
    part(i, m => { m.ellipse(21, 16, 8.5, 8.5); m.poly([[13, 14], [9, 16], [13, 18]]); }, '#e8b4a1', { ramp: { light: '#fffaf0' } });
    for (let a = 0; a < 11; a += .18) px(i, 21 + Math.cos(a) * (1 + a * .62), 16 + Math.sin(a) * (1 + a * .62), a > 6 ? C[1] : C[0]);
    px(i, 25, 11, PAL.coral[4]); px(i, 24, 10, PAL.coral[4]); star(i, 4, 7, 2, T, false);
  },
  drowningBell(i) {
    bellV(i, 16, 15, 1.2, '#7f9a68'); for (const [x, y] of [[10, 14], [21, 18], [16, 8], [12, 21]]) px(i, x, y, G[3]);
    bubble(i, 25, 7, 2.6); bubble(i, 7, 6, 2); px(i, 27, 3, T[4]);
    for (let x = 3; x < 30; x++) { px(i, x, 27 + Math.round(Math.sin(x * .7)), T[2]); px(i, x, 29 + Math.round(Math.sin(x * .7 + 2)), T[1]); }
  },
  tideDraught(i) {
    part(i, m => { m.ellipse(16, 20, 8.5, 8); m.rect(13.5, 8, 18.5, 14); }, '#9ad8d0', { ramp: { light: '#f4fffb' } });
    part(i, m => { m.ellipse(16, 21.5, 6.8, 5.8); m.rect(1, 1, 1, 1); }, teal, { ramp: { light: '#f4fffb' } });
    part(i, m => m.rect(14, 4, 18, 8), '#8a5a36'); part(i, m => m.rect(12.5, 7.5, 19.5, 9.5), brass);
    px(i, 11, 17, PAL.teal[4]); px(i, 11, 18, T[4]); px(i, 14, 21, T[4]); px(i, 20, 19, T[3]); px(i, 19, 22, T[3]);
  },
  barnaclePair(i) {
    for (const [x, y] of [[10, 25], [22, 21]]) {
      part(i, m => { m.poly([[x - 7, y], [x + 7, y], [x + 3.4, y - 11], [x - 3.4, y - 11]]); m.ellipse(x, y, 7, 2.6); }, '#9a9484', { ramp: { light: '#fffbe8' }, tex: (xx, yy) => ((xx + yy) % 4 === 0 ? -1 : noise(xx, yy, 6) > .85 ? 1 : 0) });
      part(i, m => m.ellipse(x, y - 11, 3.6, 1.7), '#1e1a22'); px(i, x, y - 11, R[1]); px(i, x - 4, y - 5, PAL.dust[3]);
    }
    px(i, 4, 7, T[3]); px(i, 27, 9, T[2]);
  },
  pearl(i) { part(i, m => m.ellipse(16, 16, 8, 8), '#e8e4e0', { ramp: { light: '#ffffff', shadow: '#5a5a8a' } }); px(i, 12, 12, hex('#ffffff')); px(i, 13, 11, hex('#ffffff')); px(i, 20, 21, T[3]); },
};
const badge = (i) => { disc(i, 16, 16, 15, [hex('#1a1c24'), hex('#1f2a30'), hex('#25353b')]); ring(i, 16, 16, 15, 1.2, [hex('#4a3a28'), hex('#7a5a32')]); };
const ids = { perks: [['secondEcho', 'quickRecovery', 'wakeStep', 'piercing'], ['heavyShell', 'lanternHeart', 'undertow', 'riptide'], ['brineSkin', 'echoMark', 'bellToll', 'stillWater']],
  items: [['smokeLantern', 'tideWard', 'anchorMine', 'blinkShell'], ['drowningBell', 'tideDraught', 'barnaclePair', 'pearl']] };
const paint = (kind) => (cell, r, f) => { badge(cell); const t = new Img(32, 32); ICON[ids[kind][r][f]](t); edge(t); cell.blit(t); };
export const paintPerk = paint('perks'), paintItem = paint('items');

// ---- pickups, 24x24, anchor (12,18): base sits on y=18, bob/spin over 4 frames
const BOB = [0, -1, -2, -1], SPIN = [1, .72, .4, .72];
function crystal(i, f, h, w, lo = '#2f8590', hi = '#7ad1bf') {
  const sx = SPIN[f] * w, y1 = 18 + BOB[f] * (h > 14 ? .5 : 1), y0 = y1 - h, cx = 12;
  const pts = [[cx, y0], [cx + sx, y0 + h * .3], [cx + sx * .8, y1 - h * .2], [cx, y1], [cx - sx * .8, y1 - h * .2], [cx - sx, y0 + h * .3]];
  part(i, m => m.poly([pts[0], pts[1], pts[2], pts[3], [cx, y1 - h * .1], [cx, y0 + h * .3]]), lo, { ramp: { light: '#c2f4e6' } });
  part(i, m => m.poly([pts[0], [cx, y0 + h * .3], [cx, y1 - h * .1], pts[3], pts[4], pts[5]]), hi, { ramp: { light: '#f4fffb' } });
  line(i, cx, y0 + 1, cx, y1 - 2, T[4]); if (f === 2) star(i, cx - sx + 1, y0 + h * .3, 2, T, false);
}
const PICK = {
  heart(i, f) { heart(i, 12, 11 + BOB[f], 1.35); if (f === 2) star(i, 7, 6, 2, PAL.coral, false); },
  shard(i, f) { crystal(i, f, 12, 4.5); },
  smallShard(i, f) { crystal(i, f, 8, 3); },
  largeShard(i, f) { crystal(i, f, 17, 6); },
  bellToken(i, f) {
    const w = 7.5 * SPIN[f], y = 11 + BOB[f];
    part(i, m => m.ellipse(12, y, Math.max(1.5, w), 7.5), '#d9a24a', { ramp: { light: '#fff3c0' } });
    if (w > 5) { ring(i, 12, y, 6.2 * SPIN[f], 1, [G[1], G[3]], { ry: 6.2 }); part(i, m => { m.ellipse(12, y - .5, 2.8 * SPIN[f], 2.6); m.rect(9.5, y + 1.5, 14.5, y + 3); }, '#8a5a1e'); px(i, 12, y + 4, G[4]); }
    else line(i, 12, y - 6, 12, y + 6, G[3]); if (f === 1) star(i, 17, 5, 2, G, false);
  },
};
const PR = ['heart', 'shard', 'smallShard', 'largeShard', 'bellToken'];
export const paintPickup = (cell, r, f) => { const t = new Img(24, 24); PICK[PR[r]](t, f); edge(t); cell.blit(t); };
