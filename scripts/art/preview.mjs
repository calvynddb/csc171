// Contact-sheet preview: node scripts/art/preview.mjs <module> <exportName> <cw> <ch> <rows,comma> <frames,comma> <out.png> [scale]
import { sheet, savePng, upscale, Img, hex } from './paint.mjs';
const [mod, name, cw, ch, rows, frames, out, k = '3'] = process.argv.slice(2);
const m = await import('file:///' + process.cwd().replace(/\\/g, '/') + '/' + mod);
const rowNames = rows.split(','), fr = frames.split(',').map(Number);
const s = sheet(+cw, +ch, rowNames.map((_, i) => fr[i] ?? fr[0]), (cell, r, f, n) => m[name](cell, rowNames[r], f, n));
const bg = new Img(s.w, s.h); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) bg.set(x, y, ((x >> 3) + (y >> 3)) & 1 ? hex('#4a4640') : hex('#423e39'));
bg.blit(s); savePng(upscale(bg, +k), out);
