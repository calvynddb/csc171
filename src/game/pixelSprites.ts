import * as THREE from 'three';

export const SPRITE_SIZE = 18;

type PixelCanvas = HTMLCanvasElement;

function makeCanvas(w: number, h: number): [PixelCanvas, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  w = 1,
  h = 1
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// ---------------------------------------------------------------------------
// 1. Houses: 4 damage tiers (0=dry, 1=damp, 2=flooded, 3=severe) x 4 frames
// ---------------------------------------------------------------------------
const houseCache = new Map<string, PixelCanvas>();

export function getHouseSprite(tier: 0 | 1 | 2 | 3, frame: number): PixelCanvas {
  const f = ((frame % 4) + 4) % 4;
  const key = `${tier}:${f}`;
  const hit = houseCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);

  // Subtle dark contact shadow under plinth
  px(ctx, 3, 16, 'rgba(14, 16, 22, 0.55)', 12, 1);

  // Stone foundation plinth
  px(ctx, 4, 15, '#555b68', 10, 1);

  // Timber/plaster walls (tint slightly colder when flooded)
  const wallColor = tier === 0 ? '#ece0c6' : tier === 1 ? '#dce0dc' : '#b7c7d9';
  const wallShade = tier === 0 ? '#cbbd9f' : tier === 1 ? '#b2bac2' : '#8ea2ba';
  px(ctx, 4, 9, wallColor, 10, 6);
  px(ctx, 12, 9, wallShade, 2, 6);

  // Chimney stack (right-rear roof slope)
  px(ctx, 11, 3, '#6c6662', 2, 4);
  px(ctx, 11, 3, '#9a928a', 2, 1);

  // Pitched gabled roof palette per damage tier
  const roofMain =
    tier === 0 ? '#a85842' : tier === 1 ? '#c67c3a' : tier === 2 ? '#df7030' : '#d63e34';
  const roofHi =
    tier === 0 ? '#c97258' : tier === 1 ? '#e29e52' : tier === 2 ? '#f59848' : '#f26456';
  const roofEdge =
    tier === 0 ? '#6e3426' : tier === 1 ? '#7d4a1e' : tier === 2 ? '#8c3d18' : '#781f1b';

  // Triangle pitched roof pixel silhouette (rows 3..9)
  const roofRows: Array<[number, number, number]> = [
    [3, 8, 2],
    [4, 7, 4],
    [5, 6, 6],
    [6, 5, 8],
    [7, 4, 10],
    [8, 3, 12],
    [9, 2, 14],
  ];
  for (const [ry, rx, rw] of roofRows) {
    px(ctx, rx, ry, roofMain, rw, 1);
    px(ctx, rx, ry, roofHi, Math.max(1, Math.floor(rw / 2)), 1);
  }
  px(ctx, 2, 9, roofEdge, 14, 1);

  // Oak door & warm lantern window
  px(ctx, 7, 11, '#583b28', 2, 4);
  px(ctx, 8, 13, '#d7a85a', 1, 1); // doorknob
  const winGlow =
    tier === 0 ? (f === 1 ? '#ffe788' : '#f4c652') : tier === 1 ? '#c2b068' : '#4a627d';
  px(ctx, 10, 11, '#3b3330', 3, 2);
  px(ctx, 10, 11, winGlow, 2, 2);

  // Tier-specific animation detail
  if (tier === 0) {
    // Rising pixel chimney smoke puffs (frames 0..3)
    const puffOffsets: Array<[number, number, string]> = [
      [11, 2, 'rgba(225, 232, 242, 0.72)'],
      [12, 1, 'rgba(225, 232, 242, 0.56)'],
      [13, 0, 'rgba(225, 232, 242, 0.42)'],
      [12, 1, 'rgba(225, 232, 242, 0.30)'],
    ];
    const [sx, sy, sc] = puffOffsets[f];
    px(ctx, sx, sy, sc, 2, 1);
    if (f > 0) {
      const [px2, py2] = puffOffsets[f - 1];
      px(ctx, px2, py2, 'rgba(225, 232, 242, 0.35)', 1, 1);
    }
  } else {
    // Animated flood waterline & white splash foam across plinth/walls
    const waterH = tier === 1 ? 2 : tier === 2 ? 3 : 4;
    const wy = 16 - waterH;
    px(ctx, 3, wy, '#2a75c8', 12, waterH);
    px(ctx, 3, wy, '#64bdfc', 12, 1);
    const waveX1 = 4 + ((f * 3) % 9);
    const waveX2 = 3 + (((f + 2) * 3) % 10);
    px(ctx, waveX1, wy, '#e2f4ff', 2, 1);
    px(ctx, waveX2, Math.min(15, wy + 1), '#1a4991', 2, 1);
  }

  if (tier === 3) {
    // Structural jagged roof crack + alternating distress pixel glint
    px(ctx, 7, 5, '#2b1212', 1, 2);
    px(ctx, 8, 7, '#2b1212', 1, 2);
    if (f === 0 || f === 2) {
      px(ctx, 8, 2, '#ffdc6b', 2, 1);
      px(ctx, 8, 3, '#ff5f4d', 2, 1);
    }
  }

  houseCache.set(key, c);
  return c;
}

// ---------------------------------------------------------------------------
// 2. Auto-tiled Masonry Flood Barriers: 4-bit cardinal mask (N=1, E=2, S=4, W=8)
// ---------------------------------------------------------------------------
const barrierCache = new Map<number, PixelCanvas>();

export function getBarrierSprite(mask: number): PixelCanvas {
  const m = mask & 15;
  const hit = barrierCache.get(m);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const stoneDark = '#4e4840';
  const stoneMid = '#8e8577';
  const stoneLight = '#bab0a0';
  const crestStud = '#f0be5a';

  // Core fortified masonry post
  px(ctx, 4, 4, stoneDark, 10, 10);
  px(ctx, 5, 5, stoneMid, 8, 8);
  px(ctx, 5, 5, stoneLight, 8, 2);
  px(ctx, 5, 5, stoneLight, 2, 8);

  // Cardinal connecting wall spans (N=1, E=2, S=4, W=8)
  if (m & 1) {
    px(ctx, 5, 0, stoneDark, 8, 5);
    px(ctx, 6, 0, stoneMid, 6, 5);
    px(ctx, 6, 0, stoneLight, 2, 5);
  }
  if (m & 2) {
    px(ctx, 13, 5, stoneDark, 5, 8);
    px(ctx, 13, 6, stoneMid, 5, 6);
    px(ctx, 13, 6, stoneLight, 5, 2);
  }
  if (m & 4) {
    px(ctx, 5, 13, stoneDark, 8, 5);
    px(ctx, 6, 13, stoneMid, 6, 5);
    px(ctx, 6, 13, stoneLight, 2, 5);
  }
  if (m & 8) {
    px(ctx, 0, 5, stoneDark, 5, 8);
    px(ctx, 0, 6, stoneMid, 5, 6);
    px(ctx, 0, 6, stoneLight, 5, 2);
  }

  // Mortar stone seams & amber survey stud
  px(ctx, 5, 9, stoneDark, 8, 1);
  px(ctx, 9, 5, stoneDark, 1, 4);
  px(ctx, 8, 8, crestStud, 2, 2);

  barrierCache.set(m, c);
  return c;
}

// ---------------------------------------------------------------------------
// 3. Storm Drains: idle + 4 animated intake vortex frames
// ---------------------------------------------------------------------------
const drainCache = new Map<string, PixelCanvas>();

export function getDrainSprite(active: boolean, frame: number): PixelCanvas {
  const f = active ? ((frame % 4) + 4) % 4 : -1;
  const key = `${active ? 'on' : 'idle'}:${f}`;
  const hit = drainCache.get(key);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);

  // Octagonal concrete collar & sump well
  px(ctx, 4, 2, '#9aa2b0', 10, 14);
  px(ctx, 2, 4, '#9aa2b0', 14, 10);
  px(ctx, 5, 3, '#636a78', 8, 12);
  px(ctx, 3, 5, '#636a78', 12, 8);
  px(ctx, 5, 5, '#1d2129', 8, 8);

  if (active) {
    // Rotating cyan pixel spiral inside the sump
    const spiralCoords: Array<[number, number]> = [
      [6, 6],
      [9, 5],
      [11, 7],
      [11, 10],
      [9, 12],
      [6, 11],
      [5, 8],
      [7, 6],
    ];
    for (let k = 0; k < 4; k++) {
      const [sx, sy] = spiralCoords[(k * 2 + f) % spiralCoords.length];
      px(ctx, sx, sy, k % 2 === 0 ? '#6ad4ff' : '#2d82db', 2, 2);
    }
    px(ctx, 8, 8, '#bfeaff', 2, 2);
  } else {
    px(ctx, 7, 7, '#14171d', 4, 4);
  }

  // Iron grate bars over the well
  px(ctx, 4, 6, '#cfd5df', 10, 1);
  px(ctx, 4, 9, '#cfd5df', 10, 1);
  px(ctx, 4, 12, '#cfd5df', 10, 1);
  px(ctx, 8, 4, '#9ca4b3', 2, 10);

  drainCache.set(key, c);
  return c;
}

// ---------------------------------------------------------------------------
// 4. Retention Ponds: 4 animated surface ripple frames
// ---------------------------------------------------------------------------
const pondCache = new Map<number, PixelCanvas>();

export function getPondSprite(frame: number): PixelCanvas {
  const f = ((frame % 4) + 4) % 4;
  const hit = pondCache.get(f);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);

  // Embankment earth + stone rim
  px(ctx, 2, 3, '#6a5e50', 14, 12);
  px(ctx, 1, 5, '#6a5e50', 16, 8);
  px(ctx, 3, 4, '#94a8b8', 12, 10);
  px(ctx, 2, 6, '#94a8b8', 14, 6);

  // Recessed water basin
  px(ctx, 4, 5, '#1d3c68', 10, 8);
  px(ctx, 3, 7, '#1d3c68', 12, 4);
  px(ctx, 5, 6, '#275491', 8, 6);

  // Animated water shimmer bars
  const shift = f % 4;
  px(ctx, 5 + shift, 7, '#64b8f8', 3, 1);
  px(ctx, 9 - shift, 10, '#8ed6ff', 3, 1);
  px(ctx, 6 + ((shift + 2) % 4), 9, '#3980c8', 2, 1);

  pondCache.set(f, c);
  return c;
}

// ---------------------------------------------------------------------------
// 5. Animated River Water Shimmer & Rain Splash Rings
// ---------------------------------------------------------------------------
const riverCache = new Map<number, PixelCanvas>();

export function getRiverGlintSprite(frame: number): PixelCanvas {
  const f = ((frame % 4) + 4) % 4;
  const hit = riverCache.get(f);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
  const ox = f * 2;
  px(ctx, (2 + ox) % 14, 5, 'rgba(175, 224, 255, 0.38)', 3, 1);
  px(ctx, (8 + ox) % 14, 11, 'rgba(145, 206, 255, 0.34)', 4, 1);
  px(ctx, (5 + ox) % 14, 14, 'rgba(210, 240, 255, 0.25)', 2, 1);
  riverCache.set(f, c);
  return c;
}

const splashCache = new Map<number, PixelCanvas>();

export function getSplashSprite(frame: 0 | 1 | 2): PixelCanvas {
  const hit = splashCache.get(frame);
  if (hit) return hit;

  const [c, ctx] = makeCanvas(12, 12);
  const col = 'rgba(195, 232, 255, 0.85)';
  if (frame === 0) {
    px(ctx, 5, 5, col, 2, 2);
  } else if (frame === 1) {
    px(ctx, 4, 3, col, 4, 1);
    px(ctx, 4, 8, col, 4, 1);
    px(ctx, 3, 4, col, 1, 4);
    px(ctx, 8, 4, col, 1, 4);
  } else {
    const dim = 'rgba(175, 222, 255, 0.55)';
    px(ctx, 3, 2, dim, 6, 1);
    px(ctx, 3, 9, dim, 6, 1);
    px(ctx, 2, 3, dim, 1, 6);
    px(ctx, 9, 3, dim, 1, 6);
  }
  splashCache.set(frame, c);
  return c;
}

// ---------------------------------------------------------------------------
// 6. Crisp Tool Icons & Delta Badges for UI + Three.js Textures
// ---------------------------------------------------------------------------
export type PixelToolKind = 'barrier' | 'drain' | 'pond' | 'erase' | 'house';

const toolDataUrlCache = new Map<string, string>();

export function getToolPixelDataUrl(kind: PixelToolKind, frame = 0): string {
  const key = `${kind}:${frame % 4}`;
  const cached = toolDataUrlCache.get(key);
  if (cached) return cached;

  let canvas: PixelCanvas;
  if (kind === 'barrier') {
    canvas = getBarrierSprite(2 | 8); // horizontal wall segment preview
  } else if (kind === 'drain') {
    canvas = getDrainSprite(true, frame);
  } else if (kind === 'pond') {
    canvas = getPondSprite(frame);
  } else if (kind === 'house') {
    canvas = getHouseSprite(0, frame);
  } else {
    const [c, ctx] = makeCanvas(SPRITE_SIZE, SPRITE_SIZE);
    // Pixel eraser / cross tool icon
    px(ctx, 3, 3, '#383d4a', 12, 12);
    for (let k = 0; k < 8; k++) {
      px(ctx, 5 + k, 5 + k, '#e65046', 2, 2);
      px(ctx, 11 - k, 5 + k, '#e65046', 2, 2);
    }
    canvas = c;
  }

  const url = canvas.toDataURL();
  toolDataUrlCache.set(key, url);
  return url;
}

export function createPixelCanvasTexture(sourceCanvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(sourceCanvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

export function createSteppedWaterContourTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(32, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 32, 32);

  // Subtle stepped contour bevel + micro pixel stipple readable regardless of hue
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.fillRect(1, 1, 30, 30);
  ctx.fillStyle = 'rgba(18, 28, 44, 0.24)';
  ctx.fillRect(0, 0, 32, 1);
  ctx.fillRect(0, 0, 1, 32);
  ctx.fillStyle = 'rgba(220, 245, 255, 0.34)';
  ctx.fillRect(1, 31, 31, 1);
  ctx.fillRect(31, 1, 1, 31);

  for (let y = 4; y < 28; y += 8) {
    for (let x = 4; x < 28; x += 8) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.fillRect(x, y, 2, 1);
    }
  }
  const tex = createPixelCanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createDeltaMarkerTexture(kind: 'saved' | 'worse' | 'diff'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(16, 16);
  const border = '#12141a';
  const fill = kind === 'saved' ? '#5adc78' : kind === 'worse' ? '#e65046' : '#f0be5a';

  // Crisp 16x16 pixel beacon diamond/chevron badge
  px(ctx, 2, 2, border, 12, 12);
  px(ctx, 3, 3, '#222733', 10, 10);

  if (kind === 'saved') {
    // Downward reduction arrow (lower loss!)
    px(ctx, 7, 4, fill, 2, 6);
    px(ctx, 5, 8, fill, 6, 1);
    px(ctx, 6, 9, fill, 4, 1);
    px(ctx, 7, 10, fill, 2, 1);
  } else if (kind === 'worse') {
    // Upward flood warning arrow (higher loss!)
    px(ctx, 7, 6, fill, 2, 6);
    px(ctx, 7, 4, fill, 2, 1);
    px(ctx, 6, 5, fill, 4, 1);
    px(ctx, 5, 6, fill, 6, 1);
  } else {
    px(ctx, 6, 6, fill, 4, 4);
  }

  return createPixelCanvasTexture(c);
}
