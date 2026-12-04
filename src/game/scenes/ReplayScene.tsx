import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { interpCurve } from '../../engine/damage';
import { CURVE, P } from '../../engine/params';
import { blockMeans, NB } from '../../engine/rain';
import type { World } from '../../engine/world';
import type { SerializedEvaluation } from '../../worker/client';
import { ProgressBar, RainBars } from '../components/Charts';
import { MapCanvas, type HoverInfo } from '../components/MapCanvas';

const SIM_RATE = 240.0;
const HOLD_S = 2.0;

interface ReplaySceneProps {
  ev: SerializedEvaluation;
  world: World;
  label: string;
  genes: number[] | null;
  intro?: boolean;
  onBack: () => void;
  onDebrief: () => void;
  onCompare3D?: () => void;
}

export function ReplayScene({
  ev,
  world,
  label,
  intro = false,
  onBack,
  onDebrief,
  onCompare3D,
}: ReplaySceneProps) {
  const { nx, ny } = world.grid;
  const cellCount = nx * ny;
  const frameS = P.frame_interval_s;
  const nFrames = ev.nFrames;
  const duration = (nFrames - 1) * frameS;

  const cumFrames = useMemo(() => {
    const out = new Float32Array(nFrames * cellCount);
    out.set(ev.frames.subarray(0, cellCount), 0);
    for (let f = 1; f < nFrames; f++) {
      const prevOff = (f - 1) * cellCount;
      const curOff = f * cellCount;
      for (let idx = 0; idx < cellCount; idx++) {
        const a = out[prevOff + idx];
        const b = ev.frames[curOff + idx];
        out[curOff + idx] = a > b ? a : b;
      }
    }
    return out;
  }, [ev.frames, nFrames, cellCount]);

  const blockMm = useMemo(() => blockMeans(ev.rain, NB, ny, nx), [ev.rain, ny, nx]);

  const firstWet = useMemo(() => {
    if (!intro) return [];
    const list: Array<{ t: number; row: number; col: number }> = [];
    const thr = P.flood_depth_m;
    for (const b of world.buildings) {
      const cellIdx = b.row * nx + b.col;
      for (let f = 0; f < nFrames; f++) {
        if (ev.frames[f * cellCount + cellIdx] > thr) {
          list.push({ t: f * frameS, row: b.row, col: b.col });
          break;
        }
      }
    }
    list.sort((a, b) => a.t - b.t);
    return list.slice(0, 6);
  }, [intro, world.buildings, nx, nFrames, ev.frames, cellCount, frameS]);

  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(intro ? 4.0 : 1.0);
  const [wallTime, setWallTime] = useState(0);
  const [show, setShow] = useState({ D: true, M: false, F: false });
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [pinned, setPinned] = useState<{ row: number; col: number } | null>(null);
  const [scrubbing, setScrubbing] = useState(false);

  const stateRef = useRef({
    t: 0,
    playing: true,
    speed: intro ? 4.0 : 1.0,
    hold: null as number | null,
  });
  stateRef.current.playing = playing;
  stateRef.current.speed = speed;

  const finishAction = useCallback(() => {
    if (intro) onBack();
    else onDebrief();
  }, [intro, onBack, onDebrief]);

  useEffect(() => {
    let raf = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;
      setWallTime((w) => w + dt);

      const st = stateRef.current;
      if (st.hold !== null) {
        st.hold += dt;
        if (st.hold >= HOLD_S) {
          st.hold = null;
          finishAction();
          return;
        }
      } else if (st.playing) {
        const nextT = st.t + dt * SIM_RATE * st.speed;
        if (nextT >= duration) {
          st.t = duration;
          st.hold = 0;
          setT(duration);
          setPlaying(false);
        } else {
          st.t = nextT;
          setT(nextT);
        }
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [duration, finishAction]);

  const togglePlay = useCallback(() => {
    stateRef.current.hold = null;
    if (stateRef.current.t >= duration) {
      stateRef.current.t = 0;
      setT(0);
      setPlaying(true);
    } else {
      setPlaying((p) => !p);
    }
  }, [duration]);

  const restart = useCallback(() => {
    stateRef.current.t = 0;
    stateRef.current.hold = null;
    setT(0);
    setPlaying(true);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 'r') {
        restart();
      } else if (e.key.toLowerCase() === 'd') {
        setShow((s) => ({ ...s, D: !s.D }));
      } else if (e.key.toLowerCase() === 'm') {
        setShow((s) => ({ ...s, M: !s.M }));
      } else if (e.key.toLowerCase() === 'f') {
        setShow((s) => ({ ...s, F: !s.F }));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSpeed((sp) => Math.min(sp * 2, 8));
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSpeed((sp) => Math.max(sp / 2, 0.25));
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const step = 4 * frameS * (e.key === 'ArrowRight' ? 1 : -1);
        const nt = Math.min(Math.max(stateRef.current.t + step, 0), duration);
        stateRef.current.t = nt;
        stateRef.current.hold = null;
        setT(nt);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [togglePlay, restart, frameS, duration]);

  const x = Math.min(t / frameS, nFrames - 1);
  const k0 = Math.floor(x);
  const k1 = Math.min(k0 + 1, nFrames - 1);
  const frac = x - k0;

  const depthNow = useMemo(() => {
    const out = new Float32Array(cellCount);
    const off0 = k0 * cellCount;
    const off1 = k1 * cellCount;
    const oneMinus = 1 - frac;
    for (let idx = 0; idx < cellCount; idx++) {
      out[idx] = ev.frames[off0 + idx] * oneMinus + ev.frames[off1 + idx] * frac;
    }
    return out;
  }, [ev.frames, k0, k1, frac, cellCount]);

  const cumNow = useMemo(
    () => cumFrames.subarray(k0 * cellCount, (k0 + 1) * cellCount),
    [cumFrames, k0, cellCount]
  );

  const block =
    t >= P.storm_duration_s
      ? null
      : Math.min(Math.floor(t / P.rain_block_s), NB - 1);

  let lossNow = 0;
  for (let m = 0; m < world.buildings.length; m++) {
    const b = world.buildings[m];
    const d = Math.min(cumNow[b.row * nx + b.col], ev.depth[m]);
    lossNow += interpCurve(d, CURVE.depth_m, CURVE.fraction) * b.value;
  }

  const seekFromEvent = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(Math.max((e.clientX - rect.left) / rect.width, 0), 1);
    const nt = ratio * duration;
    stateRef.current.t = nt;
    stateRef.current.hold = null;
    setT(nt);
  };

  useEffect(() => {
    if (!scrubbing) return;
    const onUp = () => setScrubbing(false);
    window.addEventListener('mouseup', onUp);
    return () => window.removeEventListener('mouseup', onUp);
  }, [scrubbing]);

  const tileLines = (row: number, col: number): string[] => {
    const idx = row * nx + col;
    const lines = [
      `Tile ${row},${col} ${world.surface[idx]}`,
      `Elevation ${world.terrainZ[idx].toFixed(2)} m`,
      `Water now ${depthNow[idx].toFixed(2)} m`,
      `Max depth so far ${cumNow[idx].toFixed(2)} m`,
    ];
    world.buildings.forEach((b, m) => {
      if (b.row === row && b.col === col) {
        lines.push(`House value ${Math.round(b.value).toLocaleString()}`);
        lines.push(`Storm loss ${Math.round(ev.perBuilding[m]).toLocaleString()}`);
      }
    });
    return lines;
  };

  const mins = Math.floor(t / 60);
  const secs = Math.floor(t % 60);

  return (
    <div className="scene-main-split">
      <div className="map-column">
        <MapCanvas
          world={world}
          buildings={world.buildings}
          defences={world.defences}
          depth={depthNow}
          cumMax={cumNow}
          rain={ev.rain}
          rainBlock={block}
          showDepth={show.D}
          showMax={show.M}
          showFootprint={show.F}
          wallTime={wallTime}
          pinnedCell={pinned}
          onCellHover={setHover}
          onCellDown={(row, col, button) => {
            if (button !== 0) return;
            const hasHouse = world.buildings.some((b) => b.row === row && b.col === col);
            if (hasHouse) {
              setPinned((prev) =>
                prev && prev.row === row && prev.col === col ? null : { row, col }
              );
            }
          }}
        />
      </div>

      <div className="sidebar-column" style={{ gap: 8 }}>
        <div>
          Time {mins} min {String(secs).padStart(2, '0')} s &nbsp; x{speed} &nbsp;
          {playing ? 'playing' : 'paused'}
        </div>
        <div>
          {block === null ? 'Storm over, draining' : `Rain now ${Math.round(blockMm[block])} mm/h`}
        </div>

        <div className="hg-dim" style={{ marginTop: 4 }}>
          Rain per 5-min block (mm/h)
        </div>
        <RainBars values={blockMm} highlight={block} vmax={P.storm_peak_mmh} width={472} height={90} />

        <div className="hg-accent">Loss to date {Math.round(lossNow).toLocaleString()}</div>
        <div>Storm total (final) {Math.round(ev.damage).toLocaleString()}</div>
        <div>
          Houses over 5% loss {ev.affected} / {world.buildings.length}
        </div>

        <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
          {(['D', 'M', 'F'] as const).map((key) => {
            const title = key === 'D' ? 'Depth D' : key === 'M' ? 'Max M' : 'Rain F';
            return (
              <button
                key={key}
                type="button"
                className={`hg-btn ${show[key] ? 'selected' : ''}`}
                style={{ width: 96, justifyContent: 'center' }}
                onClick={() => setShow((s) => ({ ...s, [key]: !s[key] }))}
              >
                {title}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button
            type="button"
            className="hg-btn centered"
            style={{ width: 150 }}
            onClick={togglePlay}
          >
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            className="hg-btn centered"
            style={{ width: 150 }}
            onClick={restart}
          >
            Restart (R)
          </button>
        </div>

        <div className="hg-dim" style={{ fontSize: 12 }}>
          Speed x{speed} (Up/Down, Left/Right step)
        </div>

        <div className="hg-dim" style={{ fontSize: 12 }}>
          Timeline (click or drag)
        </div>
        <div
          className="hg-scrubber"
          style={{ width: 472, maxWidth: '100%' }}
          onMouseDown={(e) => {
            setScrubbing(true);
            seekFromEvent(e);
          }}
          onMouseMove={(e) => {
            if (scrubbing) seekFromEvent(e);
          }}
        >
          <div className="hg-scrubber-fill" style={{ width: `${(t / Math.max(duration, 1)) * 100}%` }} />
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 6, flexWrap: 'wrap' }}>
          <button type="button" className="hg-btn centered" style={{ width: 150 }} onClick={onBack}>
            {intro ? 'Skip intro' : 'Back to defend'}
          </button>
          <button
            type="button"
            className="hg-btn centered"
            style={{ width: 150 }}
            onClick={finishAction}
          >
            {intro ? 'Continue' : 'Debrief'}
          </button>
          {onCompare3D && (
            <button
              type="button"
              className="hg-btn centered"
              style={{ width: 170 }}
              onClick={onCompare3D}
            >
              3D A/B Compare
            </button>
          )}
        </div>

        {intro && (
          <div style={{ marginTop: 10 }}>
            <div className="hg-dim">First houses to flood (ordinary rain)</div>
            {firstWet.length === 0 ? (
              <div>No house floods under ordinary rain</div>
            ) : (
              firstWet.map((w, idx) => (
                <div key={idx}>
                  House {w.row},{w.col} wet at {Math.floor(w.t / 60)} min{' '}
                  {String(Math.floor(w.t % 60)).padStart(2, '0')} s
                </div>
              ))
            )}
          </div>
        )}

        {pinned && (
          <div className="hg-box" style={{ marginTop: 8 }}>
            {tileLines(pinned.row, pinned.col).map((line, idx) => (
              <div key={idx}>{line}</div>
            ))}
          </div>
        )}

        <div className="hg-dim" style={{ fontSize: 12 }}>
          Scene: {label}
        </div>
      </div>

      {hover && (!pinned || pinned.row !== hover.row || pinned.col !== hover.col) && (
        <div className="hg-tooltip" style={{ left: hover.clientX + 16, top: hover.clientY + 16 }}>
          {tileLines(hover.row, hover.col).map((line, idx) => (
            <div key={idx}>{line}</div>
          ))}
        </div>
      )}
    </div>
  );
}
