import { useEffect, useRef } from 'react';
import type { Building, World } from '../../engine/world';
import { buildTerrainCanvas, COLORS } from '../render';

export function StarRow({ count, size = 20 }: { count: number; size?: number }) {
  return (
    <div style={{ display: 'inline-flex', gap: 4 }}>
      {[0, 1, 2].map((idx) => {
        const filled = idx < count;
        return (
          <svg key={idx} width={size} height={size} viewBox="0 0 24 24">
            <polygon
              points="12,2 14.9,8.6 22,9.3 16.6,14 18.2,21 12,17.3 5.8,21 7.4,14 2,9.3 9.1,8.6"
              fill={filled ? COLORS.ACCENT : 'none'}
              stroke={filled ? COLORS.ACCENT : COLORS.EDGE}
              strokeWidth="1.6"
            />
          </svg>
        );
      })}
    </div>
  );
}

export function ProgressBar({ frac }: { frac: number }) {
  const pct = Math.min(Math.max(frac, 0), 1) * 100;
  return (
    <div className="hg-bar-track">
      <div className={`hg-bar-fill ${frac > 1 ? 'over' : ''}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function RainBars({
  values,
  highlight,
  vmax,
  width = 472,
  height = 90,
}: {
  values: number[];
  highlight: number | null;
  vmax: number;
  width?: number;
  height?: number;
}) {
  return (
    <svg width={width} height={height} style={{ display: 'block', background: '#1e222a', border: '1px solid #464c5c' }}>
      {values.map((v, k) => {
        const w = width / values.length;
        const h = Math.min(v / Math.max(vmax, 1e-9), 1) * height;
        const fill = k === highlight ? '#ffffff' : '#5aa0f0';
        return (
          <rect
            key={k}
            x={k * w + 2}
            y={height - h}
            width={Math.max(1, w - 4)}
            height={h}
            fill={fill}
          />
        );
      })}
    </svg>
  );
}

export function Sparkline({
  values,
  width = 480,
  height = 240,
}: {
  values: number[];
  width?: number;
  height?: number;
}) {
  if (values.length < 2) {
    return (
      <div
        style={{
          width,
          height,
          background: COLORS.PANEL,
          border: `1px solid ${COLORS.EDGE}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: COLORS.DIM,
        }}
      >
        Waiting for first swarm batch...
      </div>
    );
  }
  const top = Math.max(...values, 1e-9);
  const pts = values
    .map((v, k) => {
      const x = (k * width) / (values.length - 1);
      const y = height - (v / top) * height;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={width} height={height} style={{ display: 'block', background: COLORS.PANEL, border: `1px solid ${COLORS.EDGE}` }}>
      <polyline fill="none" stroke="#78dc8c" strokeWidth="2" points={pts} />
    </svg>
  );
}

export function TerrainThumb({ world, size = 240 }: { world: World; size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const src = buildTerrainCanvas(world);
    ctx.imageSmoothingEnabled = true;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(src, 0, 0, size, size);
  }, [world, size]);

  return <canvas ref={ref} width={size} height={size} style={{ display: 'block', borderRadius: 2 }} />;
}

export function FootprintThumb({
  rain,
  nb,
  nx,
  ny,
  size = 160,
}: {
  rain: Float64Array;
  nb: number;
  nx: number;
  ny: number;
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const tot = new Float64Array(ny * nx);
    let maxVal = 1e-9;
    for (let b = 0; b < nb; b++) {
      const off = b * ny * nx;
      for (let idx = 0; idx < ny * nx; idx++) {
        tot[idx] += rain[off + idx];
      }
    }
    for (let idx = 0; idx < ny * nx; idx++) {
      if (tot[idx] > maxVal) maxVal = tot[idx];
    }
    const tmp = document.createElement('canvas');
    tmp.width = nx;
    tmp.height = ny;
    const tctx = tmp.getContext('2d')!;
    const img = tctx.createImageData(nx, ny);
    for (let idx = 0; idx < ny * nx; idx++) {
      const o = idx * 4;
      img.data[o] = COLORS.HEAT[0];
      img.data[o + 1] = COLORS.HEAT[1];
      img.data[o + 2] = COLORS.HEAT[2];
      img.data[o + 3] = Math.trunc(255 * 0.9 * (tot[idx] / maxVal));
    }
    tctx.putImageData(img, 0, 0);
    ctx.fillStyle = COLORS.PANEL;
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(tmp, 0, 0, size, size);
  }, [rain, nb, nx, ny, size]);

  return <canvas ref={ref} width={size} height={size} style={{ display: 'block', border: `1px solid ${COLORS.EDGE}` }} />;
}

export function DebriefMinimap({
  world,
  buildings,
  worstIndices,
  size = 360,
}: {
  world: World;
  buildings: Building[];
  worstIndices: number[];
  size?: number;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const src = buildTerrainCanvas(world);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(src, 0, 0, size, size);
    const scale = size / world.grid.nx;

    ctx.fillStyle = 'rgb(236, 224, 198)';
    for (const b of buildings) {
      ctx.fillRect(b.col * scale + 2, b.row * scale + 2, Math.max(3, scale - 4), Math.max(3, scale - 4));
    }

    ctx.strokeStyle = 'rgb(235, 70, 40)';
    ctx.lineWidth = 2;
    for (const k of worstIndices) {
      const b = buildings[k];
      if (!b) continue;
      ctx.strokeRect(b.col * scale, b.row * scale, scale, scale);
    }
  }, [world, buildings, worstIndices, size]);

  return <canvas ref={ref} width={size} height={size} style={{ display: 'block', border: `1px solid ${COLORS.EDGE}` }} />;
}
