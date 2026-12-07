// The Matron: veiled violet matriarch, four slender arms, hem fringed with hooks. Faces right.
import { Img, Mask, ramp, shade, fill, outline, hex, noise } from '../paint.mjs';
import { pose, warp, tint, glow, motes, shadowOval, rows, over, grit, cracks, lerp, clamp, ease, RUST, PALE } from './boss-util.mjs';

const CL = ramp('#7a6a92', { shadow: '#0e0a1e', light: '#cfc4e0' }), CLD = ramp('#5d4478', { shadow: '#0e0a20' }), HOOD = ramp('#3d2c58', { shadow: '#0a0818' });
const ROSE = ramp('#c58c8c', { shadow: '#2a1230', light: '#ffe4d8' }), SLV = ramp('#6d5390', { shadow: '#120c26' });
const DARK = hex('#0b0912'), VEIL = hex('#d9cbee'), EYE = hex('#f4f0ff');

export function paintMatron(img, row, f, n) {
  const P = pose(row, f, n), W = img.w, H = img.h, cx = 48, fy = 88, ph = P.ph;
  const body = new Img(W, H);
  const sag = P.drop * 3 + (row === 'death' ? P.fall * 10 : 0), sway = Math.sin(ph) * (row === 'walk' ? 2.5 : 1.2);
  const hw = (y) => 10 + 21 * ((y - 36) / 52) ** 1.25 + Math.sin(y * .35 + ph) * .8 * ((y - 36) / 52);
  const cloak = new Mask(W, H), hood = new Mask(W, H), veil = new Mask(W, H), hooks = new Mask(W, H), face = new Mask(W, H);
  rows(cloak, cx, 36, 85, hw, (y) => sway * ((y - 36) / 52) * (row === 'walk' ? -1 : 1));
  // hem hooks
  for (let x = cx - 32; x <= cx + 32; x += 3) { const hwid = hw(85) + 1; if (Math.abs(x - cx) > hwid) continue; const l = 2 + ((x / 3) & 1) * 2; hooks.rect(x, 85, x + 1, 85 + l); hooks.put(x + 1, 85 + l - 1); }
  // head + hood
  const hy = 24 + sag * .5, hx = cx + 2;
  hood.ellipse(hx, hy + 1, 8.5, 10).poly([[hx - 9, hy + 4], [hx + 9, hy + 4], [cx + 11, 40], [cx - 11, 40]]);
  face.ellipse(hx + 3, hy + 2, 5, 6.5);
  veil.poly([[hx - 1, hy - 3], [hx + 9, hy - 3], [hx + 9, hy + 12 + P.drop * 7 + (P.e || 0) * 0], [hx - 1, hy + 11 + P.drop * 7]]);
  // arms: [shoulder x,y, rest hand, fan hand, forward hand, back?]
  const A = [[-9, 40, -17, 62, -26, 14, 12, 30, true], [9, 40, 20, 62, 20, 14, 36, 28, false], [-10, 46, -24, 70, -37, 32, 8, 48, true], [11, 46, 26, 70, 38, 30, 40, 46, false]];
  const arms = [], hands = [];
  for (const a of A) {
    const [sx0, sy0, rx, ry, fx0, fy0, wx, wy, back] = a;
    let t = ease(P.raise) * (row === 'death' ? 0 : 1);
    let hx2 = lerp(rx, fx0, t), hy2 = lerp(ry, fy0, t);
    if (row === 'active') { hx2 = lerp(fx0, wx * .8 + (back ? 0 : 6), P.act); hy2 = lerp(fy0, wy, P.act); }
    if (row === 'walk' || row === 'idle') { hx2 += Math.sin(ph + sx0) * 1.8; hy2 += Math.cos(ph * 1 + sx0 * .3) * 1.5; }
    if (row === 'recover') { hy2 += P.drop * 3; }
    if (row === 'death') { hx2 = rx * (1 - P.fall) * 1.1; hy2 = ry + P.fall * 16; }
    const shx = cx + sx0, shy = sy0 + sag * .5, hxx = cx + hx2, hyy = Math.min(fy - 4 + sag, hy2 + sag * .5), ex = (shx + hxx) / 2 + (sx0 < 0 ? -2 : 2), ey = (shy + hyy) / 2 + 4;
    const m = new Mask(W, H); m.limb(shx, shy, 3.2, ex, ey, 2.6).limb(ex, ey, 2.6, hxx, hyy, 1.8);
    const hm = new Mask(W, H); hm.ellipse(hxx, hyy, 2.4, 2.4); for (let k = -1; k <= 1; k++) hm.put(hxx + (sx0 < 0 ? -1 : 1) * 3, hyy + k * 1.5);
    arms.push([m, back]); hands.push([hm, back]);
  }
  const tex = (x, y) => { const u = (x - cx) / (hw(y) + 1); const fo = Math.sin(u * 15 + (y - 36) * .05); return fo > .72 ? -1 : fo < -.86 ? 1 : noise(x, y, 7) > .97 ? -1 : 0; };
  for (let i = 0; i < 4; i++) if (arms[i][1]) { shade(body, arms[i][0], SLV); shade(body, hands[i][0], ROSE); }
  shade(body, cloak, CL, tex);
  // dark under-hem band + trim
  for (let y = 80; y <= 85; y++) for (let x = cx - 36; x <= cx + 36; x++) if (cloak.on(x, y)) body.set(x, y, y > 83 ? HOOD[0] : y > 81 ? HOOD[1] : CLD[2]);
  // rose trim down centre front
  for (let y = 42; y < 80; y++) { const tx = cx + 6 + Math.round(sway * ((y - 36) / 52)); if (cloak.on(tx, y)) { body.set(tx, y, ROSE[y & 1 ? 2 : 1]); body.set(tx + 1, y, ROSE[0]); } }
  shade(body, hooks, ROSE);
  shade(body, hood, HOOD, (x, y) => noise(x, y, 2) > .9 ? 1 : 0);
  fill(body, face, hex('#0c0916'));
  if (row !== 'death' || P.fall < .6) for (const ex of [hx + 3, hx + 7]) { body.set(ex, hy + 1, EYE); body.set(ex, hy + 2, hex('#b9a8e8')); body.set(ex - 1, hy + 1, hex('#8d6fb0')); }
  // veil gauze (checker translucency over face and hanging)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (veil.on(x, y)) { const edge = !veil.on(x, y + 1); if ((x + y) % 2 === 0 || edge) body.blend(x, y, VEIL, edge ? .9 : .5); }
  // hood crown trim
  for (let x = hx - 6; x <= hx + 6; x++) { const y = Math.round(hy - 9 + Math.abs(x - hx) * .25); if (hood.on(x, y)) body.set(x, y, ROSE[1]); }
  for (let i = 0; i < 4; i++) if (!arms[i][1]) { shade(body, arms[i][0], SLV); shade(body, hands[i][0], ROSE); }
  cracks(body, { n: 10, seed: 41, x0: cx - 22, y0: 62, x1: cx + 22, y1: 74, len: 14, drift: .6 });
  outline(body, DARK, true); grit(body, { desat: .25, dark: .1, seed: 9 });

  let out;
  if (row === 'death') out = warp(body, { fy, cx, sy: 1 - .72 * P.fall, sx: 1 + .38 * P.fall });
  else out = warp(body, { fy, cx, tilt: P.tilt, dy: P.bob });
  const fx = new Img(W, H);
  if (row === 'telegraph') { motes(fx, { seed: 3, n: 22, cx: cx + 2, cy: 38, rx: 30, ry: 28, t: P.t * 2, col: hex('#c7a8ff'), mode: 'in', a: .95 }); glow(fx, hx, hy + 2, 12 * P.e, hex('#c7a8ff'), .35 * P.e); }
  if (row === 'active') { const u = clamp((f - 2) / 8); for (let i = 0; i < 3; i++) { const r = clamp(u * 1.2 - i * .2); if (r > 0 && r < 1) for (let k = -5; k <= 5; k++) fx.blend(cx + 28 + r * 14 + Math.abs(k) * .6, 46 + k * 4, hex('#c7a8ff'), (1 - r) * .8); } }
  if (row === 'idle' || row === 'walk') motes(fx, { seed: 5, n: 5, cx: cx, cy: 46, rx: 20, ry: 20, t: P.t, col: hex('#c7a8ff'), a: .6 });
  if (row === 'death') motes(fx, { seed: 8, n: 18, cx, cy: 68, rx: 20, ry: 24, t: P.t * 1.2 + .1, col: hex('#c7a8ff'), a: Math.min(1, P.fall * 1.5) });
  const o2 = new Img(W, H); shadowOval(o2, cx, fy - 1, 30 + P.fall * 8, 4); o2.blit(out);
  if (P.flash > 0) tint(o2, RUST, P.flash * .7);
  over(o2, fx); img.blit(o2);
}
