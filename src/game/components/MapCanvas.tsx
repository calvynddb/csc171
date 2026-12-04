import { useEffect, useRef, useState } from 'react';
import type { Building, DefenceKind, World } from '../../engine/world';
import {
  buildTerrainCanvas,
  CELL,
  COLORS,
  drawDefences,
  drawHouses,
  drawOverlayGrid,
  drawRainStreaks,
  drawRiverGlints,
  maxRGBA,
  SIZE,
  waterRGBA,
} from '../render';

export interface HoverInfo {
  row: number;
  col: number;
  clientX: number;
  clientY: number;
}

interface MapCanvasProps {
  world: World;
  buildings: Building[];
  defences: Record<string, DefenceKind>;
  depth?: Float32Array | Float64Array | null;
  cumMax?: Float32Array | Float64Array | null;
  rain?: Float64Array | null;
  rainBlock?: number | null;
  showDepth?: boolean;
  showMax?: boolean;
  showFootprint?: boolean;
  wallTime?: number;
  animateIdle?: boolean;
  hoverCell?: { row: number; col: number } | null;
  cursorOk?: boolean;
  pinnedCell?: { row: number; col: number } | null;
  onCellHover?: (info: HoverInfo | null) => void;
  onCellDown?: (row: number, col: number, button: number) => void;
  onCellDrag?: (row: number, col: number, buttons: number) => void;
}

export function MapCanvas({
  world,
  buildings,
  defences,
  depth = null,
  cumMax = null,
  rain = null,
  rainBlock = null,
  showDepth = false,
  showMax = false,
  showFootprint = false,
  wallTime,
  animateIdle = false,
  hoverCell = null,
  cursorOk = true,
  pinnedCell = null,
  onCellHover,
  onCellDown,
  onCellDrag,
}: MapCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const footTotalRef = useRef<{ rain: Float64Array; totals: Float64Array; max: number } | null>(null);
  const [idleTime, setIdleTime] = useState(0);

  useEffect(() => {
    if (!animateIdle || wallTime !== undefined) return;
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    const id = window.setInterval(() => {
      setIdleTime((t) => t + 0.32);
    }, 320);
    return () => window.clearInterval(id);
  }, [animateIdle, wallTime]);

  const effectiveTime = wallTime ?? idleTime;

  if (rain && (!footTotalRef.current || footTotalRef.current.rain !== rain)) {
    const cellCount = world.grid.nx * world.grid.ny;
    const nb = Math.trunc(rain.length / cellCount);
    const totals = new Float64Array(cellCount);
    let max = 1e-9;
    for (let b = 0; b < nb; b++) {
      const off = b * cellCount;
      for (let idx = 0; idx < cellCount; idx++) {
        totals[idx] += rain[off + idx];
      }
    }
    for (let idx = 0; idx < cellCount; idx++) {
      if (totals[idx] > max) max = totals[idx];
    }
    footTotalRef.current = { rain, totals, max };
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { nx, ny } = world.grid;
    const terrain = buildTerrainCanvas(world);
    ctx.clearRect(0, 0, SIZE, SIZE);
    ctx.drawImage(terrain, 0, 0);
    drawRiverGlints(ctx, world, effectiveTime);

    if (showFootprint && footTotalRef.current) {
      const { totals, max } = footTotalRef.current;
      drawOverlayGrid(ctx, nx, ny, (idx) => {
        const f = totals[idx] / max;
        return [COLORS.HEAT[0], COLORS.HEAT[1], COLORS.HEAT[2], 0.25 * f * f];
      });
    }

    if (showDepth && depth) {
      drawOverlayGrid(ctx, nx, ny, (idx, i, j) => waterRGBA(depth[idx], effectiveTime, i, j));
    }

    if (showMax && cumMax) {
      drawOverlayGrid(ctx, nx, ny, (idx) => maxRGBA(cumMax[idx]));
    }

    drawDefences(ctx, defences, nx, depth, effectiveTime);
    drawHouses(ctx, buildings, nx, depth, cumMax, effectiveTime);

    if (rain && rainBlock !== null && rainBlock >= 0) {
      drawRainStreaks(ctx, rain, rainBlock, nx, ny, effectiveTime);
    }

    if (pinnedCell) {
      ctx.strokeStyle = COLORS.ACCENT;
      ctx.lineWidth = 2;
      ctx.strokeRect(pinnedCell.col * CELL + 1, pinnedCell.row * CELL + 1, CELL - 2, CELL - 2);
    }

    if (hoverCell) {
      ctx.strokeStyle = cursorOk ? 'rgb(90, 220, 120)' : 'rgb(230, 80, 70)';
      ctx.lineWidth = 2;
      ctx.strokeRect(hoverCell.col * CELL + 1, hoverCell.row * CELL + 1, CELL - 2, CELL - 2);
    }
  }, [
    world,
    buildings,
    defences,
    depth,
    cumMax,
    rain,
    rainBlock,
    showDepth,
    showMax,
    showFootprint,
    effectiveTime,
    hoverCell,
    cursorOk,
    pinnedCell,
  ]);

  const locateCell = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = SIZE / rect.width;
    const scaleY = SIZE / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    const col = Math.floor(x / CELL);
    const row = Math.floor(y / CELL);
    if (row < 0 || row >= world.grid.ny || col < 0 || col >= world.grid.nx) {
      return null;
    }
    return { row, col };
  };

  return (
    <canvas
      ref={canvasRef}
      width={SIZE}
      height={SIZE}
      style={{
        display: 'block',
        width: SIZE,
        height: SIZE,
        maxWidth: '100%',
        border: `1px solid ${COLORS.EDGE}`,
        cursor: onCellDown ? 'crosshair' : 'default',
      }}
      onContextMenu={(e) => e.preventDefault()}
      onMouseMove={(e) => {
        const cell = locateCell(e);
        if (cell) {
          onCellHover?.({ row: cell.row, col: cell.col, clientX: e.clientX, clientY: e.clientY });
          if (e.buttons !== 0) {
            onCellDrag?.(cell.row, cell.col, e.buttons);
          }
        } else {
          onCellHover?.(null);
        }
      }}
      onMouseLeave={() => onCellHover?.(null)}
      onMouseDown={(e) => {
        const cell = locateCell(e);
        if (cell) {
          onCellDown?.(cell.row, cell.col, e.button);
        }
      }}
    />
  );
}
