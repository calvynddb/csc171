// Boss intro busts, 128x128, single frame. Dark vignette glow behind, rim light from upper left.
import { Img, Mask, ramp, shade, fill, outline, hex, noise } from '../paint.mjs';
import { glow, over, ring, grit, cracks, TAU, PALE } from './boss-util.mjs';
import { head } from './choir.mjs';

const DARK = hex('#0b0912');
const BR = ramp('#b58852', { light: '#ecd49a', shadow: '#150e24' }), BRD = ramp('#8a5a2e', { shadow: '#1a1224' }), GOLD = ramp('#f2c77a', { light: '#fffbe0', shadow: '#3a2030' });
const CL = ramp('#7a6a92', { shadow: '#0e0a1e', light: '#cfc4e0' }), HOOD = ramp('#3d2c58', { shadow: '#0a0818' }), ROSE = ramp('#c58c8c', { shadow: '#2a1230', light: '#ffe4d8' });
const TL = ramp('#4a8078', { shadow: '#080e1a', light: '#a8d4c4' });
const lit = (cx, a = 18, b = 22) => (x, y) => (x < cx - a ? 1 : x > cx + b ? -1 : 0);

function backdrop(img, col) { glow(img, 64, 66, 62, col, .5, 62); glow(img, 64, 60, 38, col, .3, 40); }

export function paintPortrait(img, id) {
  const W = 128, H = 128, body = new Img(W, H), bg = new Img(W, H);
  if (id === 'keeper') {
    backdrop(bg, hex('#2f6f6c'));
    const shoulders = new Mask(W, H), dome = new Mask(W, H), crown = new Mask(W, H), brow = new Mask(W, H);
    shoulders.poly([[10, 128], [22, 96], [44, 84], [84, 84], [106, 96], [118, 128]]);
    dome.ellipse(64, 56, 34, 40).rect(30, 56, 98, 92);
    for (let i = -5; i <= 5; i++) { const bx = 64 + i * 6, h = 14 - Math.abs(i) * 2; crown.poly([[bx - 3, 24 + Math.abs(i) * 1.6], [bx, 24 + Math.abs(i) * 1.6 - h], [bx + 3, 24 + Math.abs(i) * 1.6]]); }
    crown.rect(32, 22, 97, 27); crown.subtract(new Mask(W, H));
    shade(body, shoulders, ramp('#8a5a2e', { shadow: '#120c24' }), (x, y) => lit(64, 30, 30)(x, y) + (noise(x, y, 2) > .95 ? -1 : 0));
    shade(body, dome, BR, (x, y) => lit(64, 16, 12)(x, y) + (x < 50 && x > 44 && y > 36 && y < 70 ? 1 : 0));
    shade(body, crown, GOLD);
    for (let x = 32; x < 97; x += 5) { body.set(x, 25, GOLD[4]); }
    for (const by of [34, 74, 86]) for (let x = 34; x < 96; x += 6) { body.set(x, by, BR[4]); body.set(x + 1, by, BR[3]); body.set(x, by + 1, BRD[0]); }
    for (let x = 30; x < 98; x++) if (dome.on(x, 80)) { body.set(x, 80, BRD[1]); body.set(x, 81, BRD[0]); }
    // visor
    for (let y = 40; y < 70; y++) for (let x = 36; x < 96; x++) { const dx = (x - 68) / 27, dy = (y - 54) / 13; if (dx * dx + dy * dy <= 1) body.set(x, y, hex('#07050c')); }
    for (let x = 40; x < 94; x++) { const y = Math.round(42 + ((x - 67) / 27) ** 2 * 8); body.set(x, y, BR[4]); body.set(x, y + 1, BRD[0]); }
    for (const ex of [54, 76]) { for (let y = 50; y < 57; y++) for (let x = ex; x < ex + 11; x++) if (((x - ex - 5) / 5.5) ** 2 + ((y - 53) / 3.3) ** 2 <= 1) body.set(x, y, y < 53 ? hex('#fff3c2') : hex('#f2c77a')); }
    for (let x = 52; x < 88; x += 3) { body.set(x, 64, BRD[1]); body.set(x, 65, BRD[2]); }
    for (let i = 0; i < 24; i++) { const sx = 34 + Math.floor(noise(i, 1, 9) * 60), sy = 66 + Math.floor(noise(i, 2, 9) * 14), len = 6 + Math.floor(noise(i, 3, 9) * 22); for (let k = 0; k < len; k++) if (body.has(sx, sy + k) && !(sx > 40 && sx < 94 && sy + k < 70 && sy + k > 40)) body.set(sx, sy + k, k & 1 ? hex('#5fb3a8') : hex('#2f6f6c')); }
    glow(bg, 65, 53, 30, hex('#f2c77a'), .3, 10);
  } else if (id === 'matron') {
    backdrop(bg, hex('#5d4478'));
    const cloak = new Mask(W, H), hood = new Mask(W, H), face = new Mask(W, H), veil = new Mask(W, H), hand = new Mask(W, H), hooks = new Mask(W, H);
    cloak.poly([[0, 128], [10, 100], [34, 84], [94, 84], [118, 100], [128, 128]]);
    for (let x = 6; x < 124; x += 6) hooks.poly([[x, 112], [x + 3, 112], [x + 3, 122 + (x % 12 ? 0 : 5)], [x + 5, 126 + (x % 12 ? 0 : 3)], [x + 2, 125 + (x % 12 ? 0 : 3)]]);
    hood.ellipse(64, 56, 36, 46).poly([[28, 70], [100, 70], [108, 100], [20, 100]]);
    face.ellipse(70, 56, 22, 28);
    veil.poly([[50, 40], [92, 40], [96, 100], [48, 96]]);
    hand.limb(90, 124, 7, 96, 98, 5).limb(96, 98, 5, 90, 78, 3.6);
    for (let k = 0; k < 4; k++) hand.limb(88 + k * 3.6, 96, 2.2, 84 + k * 4.6, 80 - k * 1.5, 1.4);
    shade(body, cloak, CL, (x, y) => (Math.sin((x - 64) * .22 + y * .04) > .6 ? -1 : 0) + lit(64, 30, 30)(x, y));
    shade(body, hood, HOOD, (x, y) => noise(x, y, 2) > .93 ? 1 : 0);
    for (let x = 30; x < 98; x++) { const y = Math.round(22 + ((x - 64) / 34) ** 2 * 12); if (hood.on(x, y + 3)) { body.set(x, y + 3, ROSE[1]); body.set(x, y + 4, ROSE[0]); } }
    fill(body, face, hex('#09060f'));
    for (const ex of [62, 80]) { for (let y = 50; y < 56; y++) for (let x = ex; x < ex + 10; x++) if (((x - ex - 5) / 5) ** 2 + ((y - 53) / 2.8) ** 2 <= 1) body.set(x, y, y < 53 ? hex('#ffffff') : hex('#c9b8f0')); }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (veil.on(x, y)) { const edge = !veil.on(x, y + 1); if ((x + y) % 2 === 0 || edge) body.blend(x, y, hex('#d9cbee'), edge ? .95 : .45); if (x % 7 === 0 && (y % 3)) body.blend(x, y, hex('#ffffff'), .35); }
    shade(body, hooks, ROSE);
    shade(body, hand, ROSE);
    glow(bg, 71, 54, 28, hex('#c7a8ff'), .35, 14);
  } else {
    backdrop(bg, hex('#3f8f85'));
    const pedestal = new Mask(W, H); pedestal.ellipse(64, 120, 62, 12).rect(2, 112, 126, 124);
    shade(body, pedestal, BRD);
    head(body, 24, 66, 2.3, .8, false); head(body, 104, 66, 2.3, .8, true);
    head(body, 64, 44, 3.1, .75, false);
    const chain = (x0, y0, x1, y1) => { for (let k = 0; k <= 14; k++) { const t = k / 14; body.set(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, BR[(k & 1) + 1]); } };
    chain(40, 80, 48, 90);
    for (const [px, py] of [[16, 22], [106, 20], [110, 40], [10, 40]]) { for (let k = 0; k < 7; k++) body.set(px + 2, py - k, PALE); body.set(px, py + 1, PALE); body.set(px + 1, py + 1, PALE); body.set(px + 3, py - 6, PALE); body.set(px + 4, py - 5, PALE); }
    for (let k = 0; k < 3; k++) ring(bg, 70, 52, 52 + k * 5, 46 + k * 5, hex('#a4ebce'), .35 - k * .1, [-.8, .8]);
  }
  cracks(body, { n: 14, seed: 61, x0: 20, y0: 30, x1: 108, y1: 100, len: 18, drift: .8 });
  outline(body, DARK, true); grit(body, { desat: id === 'choir' ? .2 : .28, dark: .1, seed: 13 });
  over(img, bg); img.blit(body);
}
export const portrait = (id) => (img) => paintPortrait(img, id);
