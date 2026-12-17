// node scripts/art/items/build-new-icons.mjs -> public/icons/<id>.png
// Fixed geometry, five-tone cel ramps and top-left torchlight; no random input.
import { Img, Mask, ramp, shade, fill, outline, hex, noise, savePng } from '../paint.mjs';
import { fileURLToPath } from 'node:url';

const DARK = hex('#0d0a14');
const brass = '#b88743', iron = '#68767a', bone = '#c5b58e';
const teal = '#4caaa2', shell = '#b78379', pearl = '#c5d3cf';
const mask = () => new Mask(32, 32);
function part(img, draw, base, options = {}, tex) {
  const m = mask(); draw(m);
  const layer = new Img(32, 32);
  shade(layer, m, ramp(base, options), tex);
  outline(layer, DARK); img.blit(layer);
}
function ink(img, draw, color) { const m = mask(); draw(m); fill(img, m, typeof color === 'string' ? hex(color) : color); }
function stroke(img, pts, color, width = .65) {
  ink(img, m => { for (let k = 1; k < pts.length; k++) m.line(...pts[k - 1], ...pts[k], width); }, color);
}
function arcMask(m, cx, cy, rx, ry, start, end, width = .8) {
  const n = Math.ceil(Math.abs(end - start) * Math.max(rx, ry) * 2);
  for (let k = 1; k <= n; k++) {
    const a = start + (end - start) * (k - 1) / n, b = start + (end - start) * k / n;
    m.line(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, cx + Math.cos(b) * rx, cy + Math.sin(b) * ry, width);
  }
}
function arc(img, cx, cy, rx, ry, start, end, color, width = .8) {
  part(img, m => arcMask(m, cx, cy, rx, ry, start, end, width), color);
}
function gem(img, cx, top, width, bottom) {
  part(img, m => m.poly([[cx, top], [cx + width, top + 4], [cx + width - 1, bottom - 2], [cx, bottom], [cx - width, bottom - 3], [cx - width, top + 4]]), '#a9bcb3');
  ink(img, m => m.poly([[cx, top + 1], [cx, bottom - 2], [cx - width + 1, bottom - 4], [cx - width + 1, top + 4]]), '#e3e2c9');
  stroke(img, [[cx, top + 2], [cx, bottom - 2]], '#f6edcf');
}
function orb(img, cx, cy, radius, base, options = {}) {
  part(img, m => m.ellipse(cx, cy, radius, radius), base, options,
    (x, y) => x + y < cx + cy - radius / 2 ? 1 : x + y > cx + cy + radius / 2 ? -1 : 0);
}

const icons = {
  lodestone(i) {
    part(i, m => { m.ellipse(16, 18, 10, 10); m.rect(6, 7, 26, 18); m.subtract(mask().ellipse(16, 18, 4.5, 4.5).rect(11.5, 4, 20.5, 18)); }, '#8e5148');
    for (const x of [6, 21]) part(i, m => m.rect(x, 5, x + 5, 12), iron);
    stroke(i, [[8, 15], [8, 20], [11, 24], [15, 25]], '#c58d69');
    for (const x of [8, 23]) { i.set(x, 2, hex('#b9d6bf')); i.set(x - 1, 3, hex('#73a99f')); }
  },
  pressureShell(i) {
    part(i, m => m.poly([[4, 21], [5, 14], [9, 8], [15, 6], [21, 8], [26, 15], [27, 22], [17, 27], [12, 27]]), shell);
    for (const [x, y] of [[7, 15], [11, 10], [16, 9], [21, 12]]) stroke(i, [[x, y], [15, 24]], '#754c53');
    part(i, m => m.rect(11, 25, 20, 28), brass);
    orb(i, 24, 21, 5.5, brass);
    ink(i, m => m.ellipse(24, 21, 3.8, 3.8), '#d3d4b6');
    stroke(i, [[21, 21], [22, 19]], '#6b6253');
    stroke(i, [[24, 22], [26, 19]], '#863e3e'); i.set(24, 22, DARK);
  },
  huntersTally(i) {
    part(i, m => { m.poly([[11, 6], [18, 5], [22, 25], [15, 27]]); m.ellipse(11, 5, 3, 3); m.ellipse(17, 4, 3, 3); m.ellipse(16, 27, 3, 2); m.ellipse(22, 26, 3, 3); }, bone);
    for (const y of [10, 14, 18, 22]) { stroke(i, [[13 + (y > 16 ? 1 : 0), y], [19, y - 1]], '#514343', .85); i.set(14, y + 1, hex('#e7d5ac')); }
    stroke(i, [[10, 25], [22, 9]], '#8a513d', .85);
  },
  saltCrust(i) {
    part(i, m => m.poly([[4, 23], [9, 20], [23, 20], [28, 24], [26, 28], [8, 28]]), '#707b70', {}, (x, y) => noise(x, y, 7) > .8 ? -1 : 0);
    gem(i, 9, 12, 4, 25); gem(i, 22, 11, 4, 25); gem(i, 16, 4, 4, 26);
    for (const [x, y] of [[4, 18], [26, 8], [27, 26], [7, 28]]) ink(i, m => m.rect(x, y, x + 2, y + 2), '#d9dbc3');
  },
  secondTide(i) {
    for (const [dx, dy, color] of [[7, -6, '#377b89'], [0, 5, teal]]) {
      part(i, m => { m.ellipse(13 + dx, 13 + dy, 7, 7); m.subtract(mask().ellipse(16 + dx, 13 + dy, 4.5, 4.5)); m.poly([[6 + dx, 13 + dy], [10 + dx, 18 + dy], [22 + dx, 20 + dy], [23 + dx, 23 + dy], [3 + dx, 23 + dy], [3 + dx, 18 + dy]]); }, color);
      stroke(i, [[7 + dx, 12 + dy], [9 + dx, 9 + dy], [12 + dx, 8 + dy], [15 + dx, 9 + dy]], '#bbd9c3', .8);
    }
  },
  barnaclePlate(i) {
    part(i, m => m.poly([[8, 4], [24, 4], [27, 8], [25, 24], [16, 29], [6, 24], [5, 8]]), iron, {}, (x, y) => noise(x, y, 12) > .9 ? -1 : 0);
    stroke(i, [[9, 7], [22, 7], [23, 16]], '#a6b5a5');
    for (const [x, y] of [[9, 9], [22, 10], [12, 24]]) orb(i, x, y, 1.6, brass);
    for (const [x, y, r] of [[8, 20, 4], [21, 23, 5], [25, 16, 3]]) {
      part(i, m => m.poly([[x - r, y + 2], [x - r + 1, y - 3], [x, y - 5], [x + r - 1, y - 2], [x + r, y + 2]]), '#a79b83');
      ink(i, m => m.ellipse(x, y - 2, r / 2, 1.5), '#3a3037'); i.set(x - r + 1, y, hex('#d5c5a0'));
    }
  },
  undercurrent(i) {
    part(i, m => {
      let last = [16, 16];
      for (let k = 1; k <= 100; k++) { const a = k * .13, r = .5 + k * .105, p = [16 + Math.cos(a) * r, 16 + Math.sin(a) * r * .9]; m.line(...last, ...p, .85 + k * .008); last = p; }
      m.poly([[25, 15], [29, 20], [23, 22]]);
    }, teal);
    stroke(i, [[7, 12], [9, 9], [13, 7], [18, 7], [22, 9]], '#b6d8bd');
    stroke(i, [[12, 16], [13, 13], [16, 12], [19, 13]], '#86c6b2');
  },
  skippingStone(i) {
    for (const [x, y, r] of [[7, 24, 4], [17, 21, 5], [24, 17, 5]]) arc(i, x, y, r, 2, 0, Math.PI, '#4d9297', .65);
    arc(i, 16, 17, 10, 11, Math.PI + .25, Math.PI * 1.8, '#98bdb0', .65);
    part(i, m => m.poly([[13, 12], [18, 9], [26, 10], [29, 13], [26, 17], [17, 18], [12, 16]]), '#8b9288');
    stroke(i, [[15, 12], [19, 11], [25, 12]], '#d0cfad');
    stroke(i, [[17, 16], [25, 15]], '#535d65');
  },
  bellDebt(i) {
    arc(i, 14, 6, 3, 3, Math.PI, Math.PI * 2, brass, 1);
    part(i, m => { m.ellipse(14, 14, 7, 8); m.poly([[7, 13], [21, 13], [25, 24], [3, 24]]); m.rect(3, 23, 25, 26); }, brass);
    orb(i, 14, 27, 2, '#755039');
    stroke(i, [[16, 7], [14, 13], [17, 16], [14, 20], [16, 24]], '#332331', .8);
    orb(i, 24, 24, 5.5, '#cf9a48');
    arc(i, 24, 24, 3.5, 3.5, 0, Math.PI * 2, '#896031', .5);
    stroke(i, [[24, 21], [24, 26]], '#f7d997', .9);
  },
  lanternFish(i) {
    part(i, m => m.poly([[11, 17], [3, 12], [4, 23], [12, 21]]), '#377d80');
    part(i, m => m.poly([[12, 13], [15, 8], [21, 13], [23, 24], [16, 28], [15, 23]]), '#657e67');
    part(i, m => { m.ellipse(18, 19, 10, 7); m.subtract(mask().poly([[24, 17], [29, 15], [29, 22], [24, 21]])); }, '#518b85');
    stroke(i, [[19, 13], [18, 7], [21, 4], [25, 5], [26, 8]], '#a2a77c', 1);
    orb(i, 26, 9, 3, '#c3bc65', { light: '#fff2b1' }); i.set(25, 8, hex('#fff7cf'));
    ink(i, m => m.ellipse(21, 17, 2, 2), '#f5d599'); i.set(22, 17, DARK);
    ink(i, m => { m.poly([[25, 17], [27, 17], [26, 19]]); m.poly([[24, 22], [26, 21], [25, 20]]); }, '#e1d6b0');
    stroke(i, [[11, 19], [15, 20], [14, 23]], '#aac1a3');
  },
  pearlMagnet(i) {
    for (const side of [-1, 1]) {
      arc(i, 16, 16, 13, 9, side < 0 ? Math.PI * .65 : -.35 * Math.PI, side < 0 ? Math.PI * 1.35 : .35 * Math.PI, '#679e9b', .8);
      arc(i, 16, 16, 10, 6, side < 0 ? Math.PI * .7 : -.3 * Math.PI, side < 0 ? Math.PI * 1.3 : .3 * Math.PI, brass, .65);
    }
    orb(i, 16, 16, 7, pearl, { shadow: '#3e455e', light: '#fff1cf' });
    ink(i, m => m.ellipse(13.5, 13, 2, 1.5), '#f7f1d9'); i.set(12, 15, hex('#e2e2cc'));
  },
  cursedPearl(i) {
    orb(i, 16, 17, 10.5, '#30303f', { shadow: '#110e22', light: '#746186' });
    stroke(i, [[10, 10], [14, 8], [18, 8]], '#817194');
    stroke(i, [[20, 23], [23, 20], [24, 17]], '#4b365c');
    ink(i, m => { m.rect(10, 10, 12, 16); m.rect(8, 12, 15, 14); }, '#ad79c8');
    i.set(11, 12, hex('#f1cef0')); i.set(11, 13, hex('#e1a6df')); i.set(25, 7, hex('#a379c0')); i.set(6, 23, hex('#765893'));
  },
};

for (const [id, paint] of Object.entries(icons)) {
  const img = new Img(32, 32); paint(img); outline(img, DARK);
  savePng(img, fileURLToPath(new URL(`../../../public/icons/${id}.png`, import.meta.url)));
  console.log(`${id}: 32x32`);
}
