// node scripts/art/review-sheet.mjs <id> [--out <review.png>]
import { readFileSync, realpathSync, lstatSync, readlinkSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { resolve, relative, sep, isAbsolute, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Img, hex, savePng, upscale } from './paint.mjs';
import { root, manifest, loadActor, renderActor } from './build-actor.mjs';

// Existing sheets use 8-bit RGBA PNGs; support all PNG scanline filters.
export function readPng(path) {
  const data = readFileSync(path), chunks = []; let w, h;
  if (!data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) throw new Error(`Invalid PNG: ${path}`);
  for (let pos = 8; pos < data.length;) {
    const n = data.readUInt32BE(pos), type = data.toString('ascii', pos + 4, pos + 8), body = data.subarray(pos + 8, pos + 8 + n);
    if (type === 'IHDR') {
      w = body.readUInt32BE(0); h = body.readUInt32BE(4);
      if (body[8] !== 8 || body[9] !== 6 || body[12] !== 0) throw new Error(`Expected noninterlaced 8-bit RGBA PNG: ${path}`);
    }
    if (type === 'IDAT') chunks.push(body);
    pos += n + 12;
  }
  const img = new Img(w, h), raw = inflateSync(Buffer.concat(chunks)), stride = w * 4;
  const paeth = (a, b, c) => { const p = a + b - c, da = Math.abs(p - a), db = Math.abs(p - b), dc = Math.abs(p - c); return da <= db && da <= dc ? a : db <= dc ? b : c; };
  if (raw.length !== (stride + 1) * h) throw new Error(`Unexpected PNG data length: ${path}`);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw new Error(`Unsupported PNG filter: ${filter}`);
    for (let x = 0; x < stride; x++) {
      const i = y * stride + x, a = x >= 4 ? img.d[i - 4] : 0, b = y ? img.d[i - stride] : 0, c = y && x >= 4 ? img.d[i - stride - 4] : 0;
      img.d[i] = (raw[y * (stride + 1) + 1 + x] + [0, a, b, Math.floor((a + b) / 2), paeth(a, b, c)][filter]) & 255;
    }
  }
  return img;
}
const glyphs = {
  A:'010101111101101', B:'110101110101110', C:'011100100100011', D:'110101101101110', E:'111100110100111', F:'111100110100100', G:'011100101101011', H:'101101111101101', I:'111010010010111', J:'001001001101010', K:'101101110101101', L:'100100100100111', M:'101111111101101', N:'101111111111101', O:'010101101101010', P:'110101110100100', Q:'010101101111011', R:'110101110101101', S:'011100010001110', T:'111010010010010', U:'101101101101111', V:'101101101101010', W:'101101111111101', X:'101101010101101', Y:'101101010010010', Z:'111001010100111',
  '0':'111101101101111', '1':'010110010010111', '2':'110001010100111', '3':'110001010001110', '4':'101101111001001', '5':'111100110001110', '6':'011100111101111', '7':'111001010010010', '8':'111101111101111', '9':'111101111001110', '-':'000000111000000', '/':'001001010100100', ':':'000010000010000', '.':'000000000000010',
};
function label(img, text, x, y) {
  for (const letter of text.toUpperCase()) {
    const glyph = glyphs[letter];
    if (glyph) for (let i = 0; i < glyph.length; i++) if (glyph[i] === '1') img.set(x + i % 3, y + Math.floor(i / 3), hex('#d8cbad'));
    x += 4;
  }
}
function crop(img, x, y, w, h) { const out = new Img(w, h); for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) out.set(px, py, img.get(x + px, y + py)); return out; }
function silhouette(img) { const out = new Img(img.w, img.h); for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) if (img.get(x, y)?.[3] === 255) out.set(x, y, hex('#000000')); return out; }

// Theme hues match art.ts; preview-only floor motifs and three light bands.
const themes = {
  market: ['#594135', '#624938', 96, 16], archive: ['#504966', '#5b506f', 64, 64],
  cistern: ['#28565d', '#2d6065', 16, 16], foundry: ['#49322f', '#523832', 96, 72],
  crypt: ['#414e3e', '#495940', 80, 80], boiler: ['#3e4c5b', '#465565', 80, 32],
};
function litFloor(theme, idle, dark) {
  const [a, b, tw, th] = themes[theme], w = Math.max(112, idle.w + 16), h = Math.max(112, idle.h + 16), img = new Img(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) img.set(x, y, hex(x % tw < 2 || y % th < 2 ? a : b));
  img.blit(idle, Math.floor((w - idle.w) / 2), h - idle.h - 8);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const distance = Math.hypot(x - 12, y - 12), band = distance < 40 ? 1 : distance < 75 ? .72 : .46;
    const c = img.get(x, y), strength = band * (dark ? .55 : 1);
    img.set(x, y, [Math.round(c[0] * strength), Math.round(c[1] * strength * .94), Math.round(c[2] * strength * .82), 255]);
  }
  return img;
}

export function createReview(id, rendered) {
  const { spec, cells, bodies } = rendered, [cw, ch] = spec.cell;
  const actors = Object.entries(manifest).filter(([, m]) => m.baked && m.rows.includes('idle'));
  const cols = Math.max(...Object.values(spec.frames)), width = Math.max(cols * cw * 4 + 24, 800);
  const rowsHeight = spec.rows.length * (ch * 4 + 20) + 40;
  const lineupColumns = Math.floor((width - 24) / 116), lineupHeight = Math.ceil(actors.length / lineupColumns) * 122;
  const out = new Img(width, rowsHeight + 290 + lineupHeight + ch * 4 + 80);
  for (let y = 0; y < out.h; y++) for (let x = 0; x < out.w; x++) out.set(x, y, hex('#17151f'));
  label(out, `${id} / ALL ROWS AT 4X`, 12, 12);
  let y = 30;
  for (const row of spec.rows) {
    label(out, `${row} / ${cells[row].length} FRAMES`, 12, y);
    cells[row].forEach((cell, f) => out.blit(upscale(cell, 4), 12 + f * cw * 4, y + 10));
    y += ch * 4 + 20;
  }
  label(out, 'IDLE AT 1X / SIX THEME FLOORS / LIT AND DARK QUIRK STUDIES', 12, y); y += 14;
  const idle = cells.idle[0];
  Object.keys(themes).forEach((theme, i) => {
    const x = 12 + i * 126;
    label(out, theme, x, y); out.blit(litFloor(theme, idle, false), x, y + 9);
    out.blit(litFloor(theme, idle, true), x, y + 125);
  }); y += 254;
  label(out, 'BLACK SILHOUETTES / SAME 1X SCALE / IDLE / CURRENT SHIPPED PEERS', 12, y); y += 14;
  actors.forEach(([peer, m], i) => {
    const x = 12 + (i % lineupColumns) * 116, py = y + Math.floor(i / lineupColumns) * 122;
    const img = peer === id ? bodies.idle[0] : crop(readPng(resolve(root, 'public/sprites', m.file)), 0, m.rows.indexOf('idle') * m.cell[1], ...m.cell);
    for (let by = 0; by < 104; by++) for (let bx = 0; bx < 108; bx++) out.set(x + bx, py + by, hex('#a3a8b0'));
    out.blit(silhouette(img), x + Math.floor((108 - img.w) / 2), py + 100 - img.h);
    label(out, peer, x, py + 108);
  }); y += lineupHeight;
  label(out, 'IDLE VS FINAL TELEGRAPH AT 4X', 12, y); y += 12;
  out.blit(upscale(bodies.idle[0], 4), 12, y);
  if (bodies.telegraph) out.blit(upscale(bodies.telegraph.at(-1), 4), 24 + cw * 4, y);
  else label(out, 'NO TELEGRAPH ROW IN MANIFEST', 24 + cw * 4, y + 12);
  return out;
}
// Resolve existing aliases even when the output or some parent directories do
// not exist yet. Follow dangling links too: writing would follow their target.
function canonicalDestination(path, links = 0) {
  if (links > 40) throw new Error('Too many symlinks in review output path');
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat?.isSymbolicLink()) return canonicalDestination(resolve(dirname(path), readlinkSync(path)), links + 1);
  if (stat) return realpathSync(path);
  const parent = dirname(path);
  if (parent === path) throw new Error(`Cannot resolve review output path: ${path}`);
  return resolve(canonicalDestination(parent, links), basename(path));
}
export function writeReview(id, rendered, out = resolve(root, 'production/qa/evidence/sprites', `${id}-review.png`)) {
  const path = resolve(out), publicPath = relative(realpathSync(resolve(root, 'public/sprites')), canonicalDestination(path));
  if (publicPath === '' || (!publicPath.startsWith(`..${sep}`) && publicPath !== '..' && !isAbsolute(publicPath))) throw new Error('Review output must be outside public/sprites');
  savePng(createReview(id, rendered), path);
  return path;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [id, flag, out, ...extra] = process.argv.slice(2);
    if (!id || extra.length || (flag && (flag !== '--out' || !out))) throw new Error('Usage: node scripts/art/review-sheet.mjs <id> [--out <review.png>]');
    const rendered = renderActor(id, await loadActor(id));
    console.log(writeReview(id, rendered, out));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
