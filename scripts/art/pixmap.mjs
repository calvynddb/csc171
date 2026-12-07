import { Img } from './paint.mjs';
import { palette, darkest, isPaletteColor } from './palette.mjs';

export function parseMap(map) {
  if (typeof map !== 'string') throw new Error('Part map must be a letter-grid string');
  const rows = map.trim().split(/\r?\n/).map(row => [...row.trim()]);
  if (!rows[0].length || rows.some(row => row.length !== rows[0].length)) throw new Error('Part map must be a nonempty rectangle');
  const img = new Img(rows[0].length, rows.length);
  rows.forEach((row, y) => row.forEach((letter, x) => {
    if (!Object.hasOwn(palette, letter)) throw new Error(`Unknown palette letter ${JSON.stringify(letter)} at ${x},${y}`);
    img.set(x, y, palette[letter]);
  }));
  return img;
}

// Outline the assembled silhouette only; no shading or lines between parts.
export function selectiveOutline(img) {
  const source = img.copy();
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    if (source.has(x, y)) continue;
    const above = source.get(x, y - 1), left = source.get(x - 1, y);
    const below = source.get(x, y + 1), right = source.get(x + 1, y);
    const adjacent = above || left || below || right;
    if (adjacent) img.set(x, y, above || left ? palette.A : darkest.get(adjacent.join(',')));
  }
  return img;
}

export function composeParts(w, h, parts, layers) {
  if (!Array.isArray(layers) || !layers.length) throw new Error('Pose needs a nonempty layers array');
  const img = new Img(w, h);
  for (const { part, x = 0, y = 0, mirror = false } of layers) {
    if (!Number.isInteger(x) || !Number.isInteger(y) || typeof mirror !== 'boolean') throw new Error('Layer offsets must be integers and mirror must be boolean');
    if (!Object.hasOwn(parts, part)) throw new Error(`Unknown part: ${part}`);
    const src = parseMap(parts[part]);
    // Leave one pixel around maps for the exterior outline.
    for (let py = 0; py < src.h; py++) for (let px = 0; px < src.w; px++) {
      const tx = x + (mirror ? src.w - 1 - px : px);
      if (src.has(px, py) && (tx < 1 || y + py < 1 || tx >= w - 1 || y + py >= h - 1)) throw new Error(`Part ${part} clips the cell or its outline`);
    }
    img.blit(src, x, y, mirror);
  }
  return img;
}

// An orphan is a visible pixel with no visible neighbour in its 8-pixel ring.
export function validateFrame(img, label = 'frame') {
  let orphans = 0;
  for (let y = 0; y < img.h; y++) for (let x = 0; x < img.w; x++) {
    const c = img.get(x, y); if (!c) continue;
    if (!isPaletteColor(c)) throw new Error(`${label}: off-palette pixel at ${x},${y}`);
    let neighbour = false;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && img.has(x + dx, y + dy)) neighbour = true;
    if (!neighbour) orphans++;
  }
  if (orphans > 3) throw new Error(`${label}: ${orphans} orphan pixels (maximum 3)`);
  return orphans;
}
