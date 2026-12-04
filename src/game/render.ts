import { CURVE } from '../engine/params';
import type { Building, DefenceKind, World } from '../engine/world';
import { interpCurve } from '../engine/damage';
import {
  getBarrierSprite,
  getDrainSprite,
  getHouseSprite,
  getPondSprite,
  getRiverGlintSprite,
  getSplashSprite,
} from './pixelSprites';

export const CELL = 18;
export const GRID_N = 40;
export const SIZE = GRID_N * CELL; // 720 px

export const COLORS = {
  BG: '#181a20',
  EDGE: '#464c5c',
  PANEL: '#282d3a',
  TEXT: '#e1e4eb',
  DIM: '#969ba5',
  ACCENT: '#f0be5a',
  HEAT: [235, 70, 40] as const,
  AMBER: [240, 170, 40] as const,
  SHALLOW: [70, 160, 235] as const,
  DEEP: [12, 34, 120] as const,
  STONE: 'rgb(150, 140, 125)',
  STONE_EDGE: 'rgb(95, 88, 78)',
  SURF: {
    grass: [104, 152, 78],
    bare: [178, 152, 112],
    road: [118, 118, 126],
    water: [56, 116, 186],
    roof: [150, 96, 80],
  } as Record<string, [number, number, number]>,
};

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

// Seeded Gaussian noise matching numpy default_rng(7) feel
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussianNoise(rng: () => number, std: number): number {
  const u1 = Math.max(rng(), 1e-12);
  const u2 = rng();
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * std;
}

const terrainCache = new Map<string, HTMLCanvasElement>();

export function buildTerrainCanvas(world: World): HTMLCanvasElement {
  const cached = terrainCache.get(world.name);
  if (cached) return cached;

  const { nx, ny, dx } = world.grid;
  const z = world.terrainZ;
  const gx = new Float64Array(ny * nx);
  const gy = new Float64Array(ny * nx);

  for (let i = 0; i < ny; i++) {
    for (let j = 0; j < nx; j++) {
      const idx = i * nx + j;
      if (j === 0) gx[idx] = (z[idx + 1] - z[idx]) / dx;
      else if (j === nx - 1) gx[idx] = (z[idx] - z[idx - 1]) / dx;
      else gx[idx] = (z[idx + 1] - z[idx - 1]) / (2 * dx);

      if (i === 0) gy[idx] = (z[idx + nx] - z[idx]) / dx;
      else if (i === ny - 1) gy[idx] = (z[idx] - z[idx - nx]) / dx;
      else gy[idx] = (z[idx + nx] - z[idx - nx]) / (2 * dx);
    }
  }

  const invSqrt3 = 1 / Math.sqrt(3);
  const lx = -invSqrt3;
  const ly = -invSqrt3;
  const lz = invSqrt3;

  const cellRGB = new Float64Array(ny * nx * 3);
  for (let idx = 0; idx < ny * nx; idx++) {
    const nxv = -4 * gx[idx];
    const nyv = -4 * gy[idx];
    const nzv = 1.0;
    const norm = Math.hypot(nxv, nyv, nzv);
    const dot = (nxv * lx + nyv * ly + nzv * lz) / norm;
    const shade = clamp(1 + 1.2 * (dot - invSqrt3), 0.7, 1.2);
    const c = COLORS.SURF[world.surface[idx]] ?? COLORS.SURF.grass;
    cellRGB[idx * 3] = c[0] * shade;
    cellRGB[idx * 3 + 1] = c[1] * shade;
    cellRGB[idx * 3 + 2] = c[2] * shade;
  }

  const band = new Int32Array(ny * nx);
  for (let idx = 0; idx < ny * nx; idx++) {
    band[idx] = Math.floor(z[idx]);
  }

  const w = nx * CELL;
  const h = ny * CELL;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const rng = createRng(7);

  for (let py = 0; py < h; py++) {
    const i = Math.trunc(py / CELL);
    const subY = py % CELL;
    const onBot = subY === CELL - 1 && i < ny - 1;
    for (let px = 0; px < w; px++) {
      const j = Math.trunc(px / CELL);
      const subX = px % CELL;
      const onRight = subX === CELL - 1 && j < nx - 1;
      const idx = i * nx + j;

      let contour = 1.0;
      if ((onRight && band[idx] !== band[idx + 1]) || (onBot && band[idx] !== band[idx + nx])) {
        contour = 0.85;
      }
      const noise = gaussianNoise(rng, 5);
      const pOff = (py * w + px) * 4;
      data[pOff] = clampByte(cellRGB[idx * 3] * contour + noise);
      data[pOff + 1] = clampByte(cellRGB[idx * 3 + 1] * contour + noise);
      data[pOff + 2] = clampByte(cellRGB[idx * 3 + 2] * contour + noise);
      data[pOff + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  terrainCache.set(world.name, canvas);
  return canvas;
}

const smallCanvas = document.createElement('canvas');
smallCanvas.width = GRID_N;
smallCanvas.height = GRID_N;
const smallCtx = smallCanvas.getContext('2d')!;
const smallImg = smallCtx.createImageData(GRID_N, GRID_N);

export function drawOverlayGrid(
  targetCtx: CanvasRenderingContext2D,
  nx: number,
  ny: number,
  rgbaAt: (idx: number, i: number, j: number) => [number, number, number, number]
): void {
  if (smallCanvas.width !== nx || smallCanvas.height !== ny) {
    smallCanvas.width = nx;
    smallCanvas.height = ny;
  }
  const d = smallImg.data;
  for (let i = 0; i < ny; i++) {
    for (let j = 0; j < nx; j++) {
      const idx = i * nx + j;
      const [r, g, b, a] = rgbaAt(idx, i, j);
      const o = idx * 4;
      d[o] = clampByte(r);
      d[o + 1] = clampByte(g);
      d[o + 2] = clampByte(b);
      d[o + 3] = clampByte(a * 255);
    }
  }
  smallCtx.putImageData(smallImg, 0, 0);
  targetCtx.save();
  targetCtx.imageSmoothingEnabled = true;
  targetCtx.drawImage(smallCanvas, 0, 0, nx * CELL, ny * CELL);
  targetCtx.restore();
}

export function waterRGBA(depth: number, wall: number, i: number, j: number): [number, number, number, number] {
  const f = clamp(depth / 1.5, 0, 1);
  const shimmer = depth >= 0.3 ? Math.sin(wall * 2.5 + (i + j) * 0.9) * 10 : 0;
  const r = COLORS.SHALLOW[0] + (COLORS.DEEP[0] - COLORS.SHALLOW[0]) * f + shimmer;
  const g = COLORS.SHALLOW[1] + (COLORS.DEEP[1] - COLORS.SHALLOW[1]) * f + shimmer;
  const b = COLORS.SHALLOW[2] + (COLORS.DEEP[2] - COLORS.SHALLOW[2]) * f + shimmer;
  const a = clamp((depth - 0.02) / 0.03, 0, 1) * (0.55 + 0.35 * f);
  return [r, g, b, a];
}

export function maxRGBA(cumDepth: number): [number, number, number, number] {
  if (cumDepth <= 0.02) return [COLORS.AMBER[0], COLORS.AMBER[1], COLORS.AMBER[2], 0];
  const a = 0.6 * clamp(cumDepth, 0, 1);
  return [COLORS.AMBER[0], COLORS.AMBER[1], COLORS.AMBER[2], a];
}

export function drawRiverGlints(
  ctx: CanvasRenderingContext2D,
  world: World,
  wallTime: number
): void {
  const { nx, ny } = world.grid;
  const baseFrame = Math.floor(wallTime * 3.5);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  for (let i = 0; i < ny; i++) {
    for (let j = 0; j < nx; j++) {
      const idx = i * nx + j;
      if (world.surface[idx] === 'water') {
        const sprite = getRiverGlintSprite(baseFrame + ((i + j) % 4));
        ctx.drawImage(sprite, j * CELL, i * CELL, CELL, CELL);
      }
    }
  }
  ctx.restore();
}

export function drawDefences(
  ctx: CanvasRenderingContext2D,
  defences: Record<string, DefenceKind>,
  nx = GRID_N,
  depth?: Float32Array | Float64Array | null,
  wallTime = 0
): void {
  const animFrame = Math.floor(wallTime * 5);
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (const [key, kind] of Object.entries(defences)) {
    const [rStr, cStr] = key.split(',');
    const i = Number(rStr);
    const j = Number(cStr);
    const x = j * CELL;
    const y = i * CELL;

    if (kind === 'barrier') {
      let mask = 0;
      if (defences[`${i - 1},${j}`] === 'barrier') mask |= 1;
      if (defences[`${i},${j + 1}`] === 'barrier') mask |= 2;
      if (defences[`${i + 1},${j}`] === 'barrier') mask |= 4;
      if (defences[`${i},${j - 1}`] === 'barrier') mask |= 8;
      ctx.drawImage(getBarrierSprite(mask), x, y, CELL, CELL);
    } else if (kind === 'drain') {
      const idx = i * nx + j;
      const wet = depth ? depth[idx] > 0.02 : false;
      ctx.drawImage(getDrainSprite(wet, animFrame + i + j), x, y, CELL, CELL);
    } else {
      ctx.drawImage(getPondSprite(animFrame + i + j), x, y, CELL, CELL);
    }
  }

  ctx.restore();
}

export function drawHouses(
  ctx: CanvasRenderingContext2D,
  buildings: Building[],
  nx: number,
  depth?: Float32Array | Float64Array | null,
  cumMax?: Float32Array | Float64Array | null,
  wallTime = 0
): void {
  const animFrame = Math.floor(wallTime * 3.5);
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  buildings.forEach((b, bIdx) => {
    const x = b.col * CELL;
    const y = b.row * CELL;
    const idx = b.row * nx + b.col;
    const d = depth ? depth[idx] : 0;
    const h = cumMax
      ? Math.min(interpCurve(cumMax[idx], CURVE.depth_m, CURVE.fraction), 1.0)
      : 0;

    let tier: 0 | 1 | 2 | 3 = 0;
    if (h > 0.6) tier = 3;
    else if (h >= 0.25 || d >= 0.3) tier = 2;
    else if (d > 0.02 || h > 0.05) tier = 1;

    const sprite = getHouseSprite(tier, animFrame + bIdx);
    ctx.drawImage(sprite, x, y, CELL, CELL);
  });

  ctx.restore();
}

export function drawRainStreaks(
  ctx: CanvasRenderingContext2D,
  rain: Float64Array,
  blockIdx: number,
  nx: number,
  ny: number,
  wallTime = 0
): void {
  const cellCount = nx * ny;
  const offset = blockIdx * cellCount;
  let tot = 0;
  for (let idx = 0; idx < cellCount; idx++) {
    tot += rain[offset + idx];
  }
  if (tot <= 0) return;

  const mean = tot / cellCount;
  const count = Math.min(260, Math.trunc(mean * 5));
  const cdf = new Float64Array(cellCount);
  let acc = 0;
  for (let idx = 0; idx < cellCount; idx++) {
    acc += rain[offset + idx] / tot;
    cdf[idx] = acc;
  }

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.strokeStyle = 'rgba(196, 214, 240, 0.82)';
  ctx.lineWidth = 1;

  const splashFrameBase = Math.floor(wallTime * 10);

  for (let s = 0; s < count; s++) {
    const r = Math.random();
    let lo = 0;
    let hi = cellCount - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cdf[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.trunc(lo / nx);
    const j = lo % nx;
    const x = (j + Math.random()) * CELL;
    const y = (i + Math.random()) * CELL;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 3, y + 7);
    ctx.stroke();

    if (s % 4 === 0) {
      const sp = getSplashSprite(((splashFrameBase + s) % 3) as 0 | 1 | 2);
      ctx.drawImage(sp, x - 9, y + 2, 12, 12);
    }
  }
  ctx.restore();
}
