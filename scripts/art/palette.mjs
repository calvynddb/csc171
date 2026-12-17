// Master ramps from design/art/sprite-direction.md section 3, dark to light.
import { hex } from './paint.mjs';

export const ramps = {
  ink: ['AB', '#0b0a12 #17151f'],
  slate: ['CDEFGH', '#1c1f2b #2b2f3d #3d4252 #565c6b #7a8090 #a3a8b0'],
  warm: ['IJKLMN', '#2a2018 #43321f #614a2c #85683d #a98c55 #d1b47a'],
  tide: ['OPQRSTU', '#071a20 #0c2d35 #134650 #1f6b6e #3a9a8f #7ad1bf #c6f0e0'],
  cloak: ['VWXYZ', '#10241f #1d3b33 #2c5a4b #427d66 #6aa88a'],
  brass: ['abcdef', '#3a2410 #6b4420 #9c6a30 #c89051 #f2c77a #fff1c4'],
  leather: ['ghijk', '#2e1a14 #4e2d1f #7a4a2e #a8714a #d4a27a'],
  bone: ['lmnop', '#3b3428 #6b604b #a39578 #d8cbad #f4ecd8'],
  rust: ['qrst', '#2a140c #552a16 #8a4524 #b86a3a'],
  violet: ['uvwxy', '#1e1030 #3a1d5a #5e2f8a #8a4cc0 #c08af0'],
  abyss: ['zαβγδ', '#0f1730 #1d2c55 #33508a #5a7fc0 #9bb8e8'],
  bio: ['εζηθ', '#1c3a10 #3e7a1c #7ccf2e #c6ff6a'],
  danger: ['ικλμν', '#3a0d0d #7a1a16 #c03a24 #ff6a3d #ffb18a'],
};
export const palette = { '.': null };
export const darkest = new Map();
for (const [letters, colors] of Object.values(ramps)) {
  const values = colors.split(' ').map(hex);
  [...letters].forEach((letter, i) => { palette[letter] = Object.freeze(values[i]); darkest.set(values[i].join(','), values[0]); });
}
Object.freeze(palette);
const colors = Object.values(palette).filter(Boolean);
const keys = new Set(colors.map(c => c.join(',')));
export const isPaletteColor = c => c === null || keys.has(c.join(','));
export function nearestColor(c) {
  if (!c || !c[3]) return null;
  let best = colors[0], distance = Infinity;
  for (const p of colors) {
    const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
    if (d < distance) { best = p; distance = d; }
  }
  return best;
}
