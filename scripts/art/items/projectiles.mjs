import { part, px, line, disc, ring, arc, star, polyFill, rotPts, PAL, hex, noise, edge } from './common.mjs';
const G = PAL.gold, T = PAL.teal, R = PAL.rust, C = PAL.coral;
const ROWS = ['echoShot', 'reedBolt', 'fanPellet', 'brineLance', 'mortarShell', 'chakram', 'enemyBolt', 'enemyLob', 'casterBolt'];
const P = {
  echoShot(i, f) { // golden sound arcs sweeping forward from a bright core
    for (let x = 0; x < 6; x++) px(i, x + 1, 12, G[Math.min(2, 1 + (x >> 2))], 100 + x * 25), px(i, x + 1, 11 + (x & 1), G[0], 90);
    for (let k = 0; k < 3; k++) { const rr = 3 + ((f * 2.7 + k * 4.6) % 13.8); const c = rr < 6 ? G[3] : rr < 9.5 ? G[2] : rr < 12 ? T[2] : T[1];
      arc(i, 7, 12, rr, -.62, .62, c, rr < 9 ? 2 : 1); }
    disc(i, 8, 12, 3.6, [G[0], G[1], G[2], G[3], G[4]]); px(i, 7, 11, G[4]);
  },
  reedBolt(i, f) { // dart + teal glow trail
    for (let x = 0; x < 8; x++) { const a = 40 + x * 22; px(i, x, 12, T[x < 4 ? 1 : 2], a); if ((x + f) % 3 === 0) px(i, x, 11 + ((x + f) % 2) * 2, T[1], a * .6); }
    line(i, 8, 11, 17, 11, hex('#fff0c8')); line(i, 8, 12, 17, 12, hex('#c9a85a'));
    px(i, 8, 10, T[3]); px(i, 9, 9, T[2]); px(i, 8, 13, T[3]); px(i, 9, 14, T[2]); px(i, 10, 10, T[2]); px(i, 10, 13, T[2]); // fletching
    polyFill(i, [[17, 10], [21, 12], [17, 14]], T[3]); px(i, 20, 12, T[4]); px(i, 19, 12, T[4]); px(i, 18, 11, T[4]);
    px(i, 21, 12 + (f % 2 ? 1 : -1), T[2], 150); px(i, 20 - f % 2, 9 - (f >> 1), T[3], 120); px(i, 19, 15 + (f >> 1), T[2], 110);
  },
  fanPellet(i, f) { // spinning shell splinter
    const a = f * Math.PI / 4;
    polyFill(i, rotPts([[-5, 0], [-1, -3], [5, 0], [-1, 3]], a, 12, 12), C[1]);
    polyFill(i, rotPts([[-3, 0], [-.5, -1.8], [4, 0], [-.5, 1.8]], a, 12, 12), C[2]);
    polyFill(i, rotPts([[-1, 0], [1, -.8], [3.2, 0], [1, .8]], a, 12, 12), C[4]);
    for (let k = 0; k < 4; k++) px(i, 3 - k + (f & 1), 12 + ((k * 2 + f) % 3) - 1, C[1 + (k < 2 ? 1 : 0)], 190 - k * 40);
  },
  brineLance(i, f) { // 0 = tail half, 1 = head half; shaft at y 10..13 joins at the seam
    const y0 = 10;
    for (let x = 0; x < 24; x++) { if (f === 1 && x > 11) break;
      px(i, x, y0, T[3]); px(i, x, y0 + 1, T[4]); px(i, x, y0 + 2, T[3]); px(i, x, y0 + 3, T[1]); px(i, x, y0 - 1, T[1], 150); px(i, x, y0 + 4, T[0], 130); }
    if (f === 0) for (let x = 0; x < 20; x += 1) { const w = Math.round(Math.sin(x * .9) * 1.4); px(i, x, 7 + w, T[2], 60 + x * 5); px(i, x, 16 - w, T[1], 50 + x * 5); if (x % 5 === 2) { px(i, x, 5, T[3]); px(i, x + 2, 18, T[2]); } }
    else { for (let x = 0; x < 8; x++) { const h = Math.round(5 - x * .65); for (let y = 0; y <= h * 2; y++) px(i, 11 + x, 11.5 - h + y, y === h ? T[4] : y < h ? T[3] : T[2]); }
      line(i, 11, 6, 15, 9, T[2]); line(i, 11, 17, 15, 14, T[1]); px(i, 23, 11, T[4]); px(i, 23, 12, T[3]); px(i, 20, 8, G[3]); px(i, 20, 15, G[3]); }
  },
  mortarShell(i, f) {
    for (let k = 0; k < 7; k++) { const x = 1 + k * 1.2, y = 14 + (k % 2) - (k >> 2); disc(i, x + 1, y + (f & 1), 1.3 + (6 - k) * .1, [PAL.smoke[0], PAL.smoke[1], PAL.smoke[2]], { keep: .85 - k * .08, seed: f + k }); }
    part(i, m => m.ellipse(14, 13, 5.5, 5.5), '#a8624a', { ramp: { light: '#ffd9a8' }, tex: (x, y) => (noise(x, y, 3) > .88 ? -1 : 0) });
    part(i, m => m.rect(13, 7.5, 14.6, 18.5).clip((() => { const q = new m.constructor(m.w, m.h); q.ellipse(14, 13, 5.5, 5.5); return q; })()), '#c8923c');
    px(i, 11, 11, G[4]); px(i, 12, 10, G[3]);
    line(i, 10, 8, 8, 6, hex('#6b4a35')); star(i, 7 + (f % 2), 5 - (f >> 1 & 1), 2 + (f & 1), [G[0], G[2], G[3], G[4]], false); px(i, 6, 4, R[2]);
  },
  chakram(i, f) {
    const cx = 12, cy = 12, rot = f * Math.PI / 12;
    part(i, m => { m.ellipse(cx, cy, 6.5, 6.5); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + rot; m.poly(rotPts([[0, -2.2], [3.6, 0], [0, 2.2]], a, cx + Math.cos(a) * 6, cy + Math.sin(a) * 6)); }
      const h = new m.constructor(m.w, m.h); h.ellipse(cx, cy, 3.5, 3.5); m.subtract(h); }, '#8fb0b0', { ramp: { light: '#f4fffb' } });
    for (let a = 0; a < 6.3; a += .12) px(i, cx + Math.cos(a) * 4.1, cy + Math.sin(a) * 4.1, T[a > 3.2 + f * .3 && a < 4.6 + f * .3 ? 4 : 2]);
    px(i, 5, 6, T[3]); px(i, 19, 18, T[2]);
  },
  enemyBolt(i, f) {
    for (let x = 0; x < 11; x++) { const w = Math.round((x / 11) * 2.4 + (f % 2) * (x > 4 ? .4 : 0)); for (let y = -w; y <= w; y++) px(i, 2 + x, 12 + y, y === 0 ? R[x > 6 ? 3 : 2] : R[x > 5 ? 2 : 1], 90 + x * 15); }
    disc(i, 16, 12, 4.2, [R[0], R[1], R[2], R[3], R[4]]); px(i, 15, 11, R[4]); px(i, 14, 12, R[4]);
    px(i, 8 + f, 8 + (f & 1) * 8, R[3]); px(i, 20, 12, R[4]);
  },
  enemyLob(i, f) {
    const pulse = f % 2 ? 7 : 6.4; disc(i, 12, 12, pulse, [R[0], R[1], R[2]], { keep: .9, seed: f });
    disc(i, 12, 12, 5, [PAL.dark, hex('#2a1a22'), hex('#4a2530')]);
    ring(i, 12, 12, 5.2, 1.6, [R[1], R[2], R[3]]); px(i, 10, 10, R[4]); px(i, 11, 9, R[3]);
    px(i, 5 - (f >> 1), 15 + (f & 1), R[1]); px(i, 4, 11 + (f % 3), R[0]); px(i, 19, 7 + f, R[2]);
  },
  casterBolt(i, f) {
    const a = f * Math.PI / 8;
    polyFill(i, rotPts([[-6, 0], [0, -5], [6, 0], [0, 5]], a, 12, 12), R[1]);
    polyFill(i, rotPts([[-4, 0], [0, -3.4], [4, 0], [0, 3.4]], a, 12, 12), R[2]);
    polyFill(i, rotPts([[-2, 0], [0, -1.8], [2, 0], [0, 1.8]], a, 12, 12), R[4]);
    for (let k = 0; k < 3; k++) { const t = a * 2 + k * 2.09; px(i, 12 + Math.cos(t) * 9, 12 + Math.sin(t) * 9, R[3]); }
    for (let k = 0; k < 4; k++) px(i, 1 + k, 12 + (k & 1), R[1 + (k > 1 ? 1 : 0)], 60 + k * 40);
  },
};
export function paintProjectile(cell, r, f) { P[ROWS[r]](cell, f); const d = cell.copy(); /* thin dark under-edge keeps bolts legible on bright floors */
  for (let y = 0; y < 24; y++) for (let x = 0; x < 24; x++) if (!d.has(x, y) && (d.has(x, y - 1) || d.has(x, y + 1)) && ['fanPellet','mortarShell','chakram','casterBolt'].includes(ROWS[r])) px(cell, x, y, PAL.dark, 120); }
