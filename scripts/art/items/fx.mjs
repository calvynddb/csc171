import { part, px, line, disc, ring, arc, star, polyFill, rotPts, PAL, hex, noise, Img } from './common.mjs';
const G = PAL.gold, T = PAL.teal, R = PAL.rust, C = PAL.coral, S = PAL.smoke, D = PAL.dust, W = hex('#fffbe8');
const dot = (i, x, y, c, big) => { px(i, x, y, c); if (big) { px(i, x + 1, y, c); px(i, x, y + 1, c); } };
export const fx = {
  'fx-splash'(i, r, f, n) { const t = f / (n - 1), cx = 24, cy = 40, rx = 5 + t * 16;
    disc(i, cx, cy, rx, [T[0], T[1]], { sy: 2, a: Math.round(130 * (1 - t) ** 1.5) });
    ring(i, cx, cy, rx, 3.4 - t * 1.4, [T[1], T[2], T[3], T[4]], { ry: rx * .5, keep: 1 - t * .15, seed: f });
    if (f < 4) ring(i, cx, cy, rx * .55, 2, [T[2], T[3], T[4]], { ry: rx * .2, keep: 1, seed: f + 9 });
    const h = Math.sin(Math.PI * Math.min(1, t * 1.25)) * 17; // crown column
    if (t < .8) for (let k = -2; k <= 2; k++) { const hh = Math.round(h * (1 - Math.abs(k) * .28)); for (let y = 0; y < hh; y++) px(i, cx + k * 2 + (y > hh - 4 ? Math.sign(k) : 0), cy - 2 - y, T[y > hh - 3 ? 4 : k === 0 ? 3 : 2]); }
    for (let k = 0; k < 9; k++) { const a = -Math.PI * (.12 + .76 * k / 8), v = 12 + noise(k, 1) * 10, up = .8 + noise(k, 2) * .7;
      const x = cx + Math.cos(a) * v * t * 1.5, y = cy - 4 - (up * 28 * t - 30 * t * t); if (t < .08) continue; dot(i, x, y, k % 3 ? T[3] : W, t < .55 && k % 2); }
  },
  'fx-hop-shadow'(i, r, f) { const rr = [11, 9, 7, 9, 11][f], a = [150, 130, 105, 130, 150][f];
    for (let y = 0; y < 24; y++) for (let x = 0; x < 48; x++) { const d = Math.hypot((x + .5 - 24) / rr, (y + .5 - 12) / (rr * .42)); if (d > 1.9) continue; if (d < 1.3) px(i, x, y, PAL.dark, a); else if (d < 1.9 && (x + y) % 2 === 0) px(i, x, y, PAL.dark, a * .6); } },
  'fx-landing-dust'(i, r, f, n) { const t = f / (n - 1), cx = 24, cy = 34, pal = [D[0], D[1], D[2], D[3]];
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) { const d = (5 + k * 4 + t * (14 - k * 2)) * s, y = cy - (k === 1 ? 4 : 2) * Math.sin(Math.PI * Math.min(1, t * 1.1 + .1)) - k * (1 - t);
      const rad = (5.4 - k * .9) * (1 + t * .5) * (1 - Math.max(0, t - .6) * 1.6); if (rad > .8) disc(i, cx + d, y, rad, pal, { keep: 1 - t * .3, seed: k + s }); }
    ring(i, cx, cy + 1, 4 + t * 16, 2.4, [D[1], D[2], D[3]], { ry: (4 + t * 16) * .4, keep: 1 - t * .6, seed: f });
    for (let k = 0; k < 6; k++) if (t < .8) dot(i, cx + (noise(k, 7) - .5) * 30 * (t + .2), cy - 3 - noise(k, 8) * 12 * t, D[3]); },
  'fx-hit-spark'(i, r, f) { const L = [2, 5, 7, 4][f]; if (f < 3) { star(i, 12, 12, L, G); if (f === 1) disc(i, 12, 12, 3, [G[2], G[3], W]); }
    if (f === 0) disc(i, 12, 12, 2.2, [G[3], W]);
    if (f >= 2) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + .3, d = (f === 2 ? 6 : 9) + noise(k, 3) * 2; dot(i, 12 + Math.cos(a) * d, 12 + Math.sin(a) * d, k % 2 ? G[3] : T[2], f === 2 && k % 2); } },
  'fx-hit-player'(i, r, f) { const c = 24;
    if (f === 0) { disc(i, c, c, 9, [R[1], R[2], R[4], W, W]); star(i, c, c, 15, [R[1], R[2], R[3], W]); }
    if (f === 1) { ring(i, c, c, 15, 4, [R[0], R[1], R[2], R[3]]); star(i, c, c, 11, [R[1], R[2], R[3], W]); disc(i, c, c, 5, [R[2], R[3], W]); }
    if (f === 2) { ring(i, c, c, 19, 4, [R[0], R[1], R[2], R[3]], { keep: 1 }); for (let k = 0; k < 10; k++) { const a = k * .628 + .2, d = 11 + noise(k, 4) * 7; polyFill(i, rotPts([[-2.5, -1], [3, 0], [-2.5, 1]], a, c + Math.cos(a) * d, c + Math.sin(a) * d), k % 2 ? R[2] : R[3]); } }
    if (f === 3) for (let k = 0; k < 12; k++) { const a = k * .524 + .1, d = 17 + noise(k, 5) * 6; dot(i, c + Math.cos(a) * d, c + Math.sin(a) * d, k % 3 ? R[1] : R[2]); } },
  'fx-muzzle'(i, r, f) { const e = f / 2, y = 12;
    if (r === 0) { for (let k = 0; k < 3; k++) { const x = 8 + k * 4 + f * 2.2, ra = 3 + k * 2 + f * 1.4; if (x > 22) continue; arc(i, x - ra, y, ra, -.75, .75, k === 0 ? G[3] : k === 1 ? G[2] : T[2], k === 0 ? 2 : 1); } disc(i, 6, y, 4 - f, [G[1], G[2], G[3], W]); }
    if (r === 1) { for (let k = 0; k < 4; k++) { const x = 8 + (k + 1) * (f + 1) * 1.4, yy = y + (noise(k, f, 3) - .5) * 5 * e; disc(i, x, yy, 2.4 - f * .5 + k * .2, [S[1], S[2], S[3]], { keep: 1 - e * .4 }); } px(i, 7, y, W); for (let k = 0; k < 3; k++) dot(i, 10 + k * 3 * (f + .5), y + (k - 1) * 4 * e, D[3]); }
    if (r === 2) { disc(i, 6, y, 3 - f * .8, [C[2], C[3], W]); for (let k = -2; k <= 2; k++) { const a = k * .3, d = 6 + f * 4 + noise(k, 9) * 3; polyFill(i, rotPts([[-2.4, -.9], [2.2, 0], [-2.4, .9]], a, 6 + Math.cos(a) * d, y + Math.sin(a) * d), k % 2 ? C[2] : C[3]); } }
    if (r === 3) { const len = [8, 14, 11][f]; for (let x = 0; x < len; x++) { const w = Math.max(0, Math.round((1 - x / len) * (2.5 - f * .3) + (x < 3 ? 1 : 0))); for (let yy = -w; yy <= w; yy++) px(i, 6 + x, y + yy, Math.abs(yy) === w && w > 0 ? T[1 + (x > len / 2 ? 0 : 1)] : T[3 + (yy === 0 ? 1 : 0)] ); } for (let k = 0; k < 4; k++) dot(i, 10 + k * 3 * (f + 1) % 14, y + (k % 2 ? -1 : 1) * (3 + k), T[3]); disc(i, 5, y, 2.5, [T[2], T[4]]); }
    if (r === 4) { if (f === 0) { disc(i, 8, y, 4, [R[1], G[1], G[2], G[3], W]); } for (let k = 0; k < 4; k++) disc(i, 7 + k * 3.2 * (f + 1) * .7, y - k * (f + .3) * .7 + (k & 1), 2.3 + f * .8 + k * .25, [S[1], S[2], S[3]], { keep: 1 - f * .15, seed: k }); if (f < 2) dot(i, 11 + f * 3, y + 2, G[3]); }
    if (r === 5) { for (let k = 0; k < 3; k++) { const rr = 4 + k * 3 + f * 2; if (rr + 4 < 24) arc(i, 8 - 2, y, rr, -.9 + k * .1, .9 - k * .1, k === 0 ? T[4] : k === 1 ? T[2] : T[1], 2 - (k > 1 ? 1 : 0)); } for (let k = 0; k < 3; k++) line(i, 3, y - 5 + k * 5, 8 + f * 3, y - 5 + k * 5, T[2 + (k & 1)]); disc(i, 5, y, 2, [T[3], W]); } },
  'fx-bell-toll'(i, r, f, n) { const t = f / (n - 1), c = 48, rad = [9, 19, 29, 37, 43, 47][f], th = [8, 8, 7, 6, 5, 4][f], keep = [1, 1, 1, 1, .92, .8][f];
    ring(i, c, c, Math.max(4, rad - 7 - f * 1.5), 3 - Math.min(2, f * .4), [T[1], T[2], T[3]], { keep: keep * .8, seed: 1 });
    ring(i, c, c, rad, th, [G[0], G[1], G[2], G[3], W], { keep, seed: f });
    if (f < 3) disc(i, c, c, 10 - f * 3, [G[2], G[3], W]);
    for (let k = 0; k < 14; k++) { const a = k * .449 + noise(k, 2) * .3, d = rad + 3 + noise(k, f) * 6; if (d < 47 && f > 0) dot(i, c + Math.cos(a) * d, c + Math.sin(a) * d, k % 3 ? G[3] : T[3], f < 4 && k % 2); }
    for (let k = 0; k < 4; k++) if (f > 0 && f < 5) star(i, c + Math.cos(k * 1.57 + .8) * (rad - 2), c + Math.sin(k * 1.57 + .8) * (rad - 2), 2, G, false); },
  'fx-tide-front'(i, r, f) { const ph = f * 8, TAU = Math.PI * 2;
    for (let x = 0; x < 32; x++) { const u = (x + ph) % 32, cr = Math.round(18 + 2.5 * Math.sin(TAU * u / 32) + 1.4 * Math.sin(TAU * 2 * u / 32 + 1));
      for (let y = cr; y < 48; y++) { const d = y - cr; px(i, x, y, d < 1 ? T[4] : d < 3 ? T[3] : d < 8 ? T[2] : d < 18 ? T[1] : T[0], d < 3 ? 235 : d < 8 ? 200 : 170); }
      if (noise(u, 1, 4) > .72) px(i, x, cr - 1, T[3], 230); if (noise(u, 2, 4) > .9) px(i, x, cr - 3, W);
      const s = Math.round(34 + 3 * Math.sin(TAU * (u * 2 + 5) / 32)); if (noise(u, 3, 4) > .6) px(i, x, s, T[2], 190); } },
  'fx-dissolve'(i, r, f, n) { const t = f / (n - 1), c = 24, y0 = 36;
    if (f < 2) disc(i, c, y0 - 10, 9 - f * 3, [T[1], T[2], T[3], W], { keep: 1 - f * .3, seed: f });
    for (let k = 0; k < 26; k++) { const a = noise(k, 1) * Math.PI * 2, d = (3 + noise(k, 2) * 12) * (.5 + t), up = (4 + noise(k, 3) * 22) * t; if (noise(k, 4) < t * .85 && t > .3) continue;
      dot(i, c + Math.cos(a) * d * .8, y0 - 8 - up + Math.sin(a) * 4, k % 4 === 0 ? W : k % 3 ? T[2] : G[2], t < .5 && k % 3 === 0); }
    ring(i, c, y0 + 1, 6 + t * 14, 1.4, [T[0], T[1], T[2]], { ry: (6 + t * 14) * .3, keep: 1 - t * .9, seed: f }); },
  'fx-pickup'(i, r, f, n) { const t = f / (n - 1), c = 24;
    ring(i, c, c, 5 + t * 17, 3.2 - t * 1.4, [G[1], G[2], G[3], W], { keep: 1 - t * .3, seed: f });
    if (f < 3) disc(i, c, c, 6 - f * 1.8, [G[2], G[3], W]);
    for (let k = 0; k < 6; k++) { const a = k * 1.047 + .3, d = 5 + t * 15 + noise(k, 1) * 3; star(i, c + Math.cos(a) * d, c + Math.sin(a) * d - t * 4, f < 2 ? 2 : 1, k % 2 ? G : T, false); }
    for (let k = 0; k < 5; k++) if (f > 0) dot(i, c - 12 + k * 6, c + 12 - t * 18 - noise(k, 6) * 6, G[3]); },
  'fx-gate-open'(i, r, f, n) { const t = f / (n - 1), cx = 32, cy = 36, h = [10, 26, 35, 33, 24][f], w = [5, 10, 14, 15, 12][f];
    ring(i, cx, cy, 10 + t * 12, 2.4, [T[0], T[1], T[2], T[3]], { ry: (10 + t * 12) * .3, keep: 1 - Math.max(0, t - .75) * 2, seed: f });
    for (let x = -w; x <= w; x++) { const e = Math.abs(x) / w, hh = Math.round(h * (1 - e * e * .55)); for (let y = 0; y < hh; y++) { const fade = y / hh, idx = e < .25 ? 4 : e < .5 ? 3 : e < .8 ? 2 : 1; const ci = Math.max(1, idx - (fade > .75 ? 1 : 0) - (fade > .9 ? 1 : 0)); if (fade > .8 && noise(x, y, f) > 1.55 - fade) continue; px(i, cx + x, cy - 1 - y, e < .5 && ci > 2 ? (ci > 3 ? W : G[3]) : T[ci], 255 - Math.round(fade * 110)); } }
    for (let k = 0; k < 9; k++) { const x = cx + (noise(k, 1) - .5) * w * 2.2, y = cy - 4 - ((noise(k, 2) * 30 + t * 20) % (h + 4)); dot(i, x, y, k % 3 ? G[3] : T[3]); }
    for (const s of [-1, 1]) for (let y = 0; y < 5; y++) px(i, cx + s * (w + 3), cy - 2 - y - (f > 1 ? 2 : 0), G[2]); },
};
