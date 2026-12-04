import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { P } from '../../engine/params';
import { fromDict, type RawMap, type World } from '../../engine/world';
import { runEvaluate } from '../../worker/client';
import {
  buildReplayBundleFromEvaluations,
  buildSampleDefendedRawMap,
  buildTargetedStormGenes,
} from '../../replay/fromEvaluation';
import {
  parseSchemaV1Replay,
  ReplaySchemaError,
  type ReplayBundle,
  type ReplayDefence,
} from '../../replay/schema';
import { RainBars } from '../components/Charts';
import {
  DioramaCompareCanvas,
  type CameraPreset,
  type DioramaLayerFlags,
} from '../components/DioramaCompareCanvas';
import { WATER_CONTOUR_TIERS } from '../diorama/sceneBuilder';
import { MAP_ORDER, Session, type MapName } from '../state';
import { PixelSpriteBadge } from '../components/PixelSpriteBadge';

const SPEEDS = [0.25, 0.5, 1, 2, 4] as const;
const TIER_GLYPHS = ['░', '▒', '▓', '█', '◆'] as const;

interface DioramaCompareSceneProps {
  initialBundle?: ReplayBundle | null;
  session?: Session | null;
  backLabel?: string;
  onBack: () => void;
  onSay: (msg: string) => void;
}

function formatTimeS(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

function describeDefence(def: ReplayDefence | undefined): string {
  if (!def) return 'None';
  if (def.kind === 'barriers') {
    const h = def.height_m !== undefined ? `${def.height_m.toFixed(2)} m` : 'standard height';
    return `Barrier (${h})`;
  }
  if (def.kind === 'drains') {
    const cap = def.capacity_m3s !== undefined ? `${def.capacity_m3s.toFixed(2)} m³/s` : 'standard flow';
    return `Drain (${cap})`;
  }
  const d = def.depth_m !== undefined ? `${def.depth_m.toFixed(2)} m` : 'standard depth';
  return `Pond (${d})`;
}

export function DioramaCompareScene({
  initialBundle = null,
  session = null,
  backLabel = 'Back',
  onBack,
  onSay,
}: DioramaCompareSceneProps) {
  const [bundle, setBundle] = useState<ReplayBundle | null>(initialBundle);
  const [frameFloat, setFrameFloat] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(1);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [resetSignal, setResetSignal] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);
  const [sourcePanelOpen, setSourcePanelOpen] = useState(!initialBundle);
  const [sourceTab, setSourceTab] = useState<'builtin' | 'upload'>('builtin');
  const [selectedMap, setSelectedMap] = useState<MapName>(session?.mapName ?? 'riverside');
  const [stormMode, setStormMode] = useState<'targeted' | 'uniform'>('targeted');
  const [layoutMode, setLayoutMode] = useState<'sample' | 'session'>(
    session && Object.keys(session.defences).length > 0 ? 'session' : 'sample'
  );
  const [runningSim, setRunningSim] = useState(false);
  const [schemaErrors, setSchemaErrors] = useState<string[] | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [hoverCell, setHoverCell] = useState<{ row: number; col: number } | null>(null);
  const [pinnedCell, setPinnedCell] = useState<{ row: number; col: number } | null>(null);
  const [layers, setLayers] = useState<DioramaLayerFlags>({
    water: true,
    maxExtent: false,
    footprint: false,
    diffHighlights: true,
    pixelEffects: true,
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeJobsRef = useRef<Array<{ cancel: () => void }>>([]);

  useEffect(() => {
    return () => {
      activeJobsRef.current.forEach((j) => j.cancel());
      activeJobsRef.current = [];
    };
  }, []);

  const runBuiltinComparison = useCallback(
    async (mapName: MapName, storm: 'targeted' | 'uniform', lMode: 'sample' | 'session') => {
      activeJobsRef.current.forEach((j) => j.cancel());
      activeJobsRef.current = [];
      setRunningSim(true);
      setSchemaErrors(null);

      try {
        const useSessionLayout = lMode === 'session' && session && session.mapName === mapName;
        const baseSession = useSessionLayout ? session : new Session(mapName);
        if (!useSessionLayout) {
          baseSession.usePreset();
        }
        const rawA: RawMap = baseSession.toRawMap(false);
        rawA.barriers = [];
        rawA.drains = [];
        rawA.ponds = [];
        const rawB: RawMap = useSessionLayout
          ? baseSession.toRawMap(true)
          : buildSampleDefendedRawMap(rawA, mapName);

        const worldA: World = fromDict(rawA);
        const worldB: World = fromDict(rawB);
        const genes = storm === 'targeted' ? buildTargetedStormGenes(worldA) : null;

        const jobA = runEvaluate(rawA, genes, true);
        const jobB = runEvaluate(rawB, genes, true);
        activeJobsRef.current = [jobA, jobB];

        const [evA, evB] = await Promise.all([jobA.promise, jobB.promise]);
        activeJobsRef.current = [];

        const built = buildReplayBundleFromEvaluations({
          mapName,
          sourceLabel: `${mapName} · ${storm === 'targeted' ? 'Concentrated dual-cell storm' : 'Ordinary uniform rain'}`,
          worldA,
          evA,
          labelA: 'Undefended baseline',
          worldB,
          evB,
          labelB: useSessionLayout ? 'Current player defences' : 'Sample defence ring',
        });

        setBundle(built);
        setFrameFloat(0);
        setPlaying(true);
        setPinnedCell(null);
        setSourcePanelOpen(false);
      } catch (err) {
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          onSay('Failed to simulate comparison scenario');
        }
      } finally {
        setRunningSim(false);
      }
    },
    [session, onSay]
  );

  // Auto-generate riverside comparison if opened directly without an explicit initial bundle
  useEffect(() => {
    if (!initialBundle && !bundle && !runningSim) {
      void runBuiltinComparison(selectedMap, stormMode, layoutMode);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ingestFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const jsonFile = files.find((f) => f.name.toLowerCase().endsWith('.json'));
      if (!jsonFile) {
        setSchemaErrors([
          'Missing replay manifest JSON file. Please include replay.json together with its depth_*.bin files.',
        ]);
        return;
      }

      try {
        const jsonText = await jsonFile.text();
        const binMap = new Map<string, ArrayBuffer>();
        for (const f of files) {
          if (f === jsonFile) continue;
          const buf = await f.arrayBuffer();
          binMap.set(f.name, buf);
          const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath;
          if (rel) binMap.set(rel, buf);
        }

        const parsed = parseSchemaV1Replay(jsonText, binMap, jsonFile.name);
        setSchemaErrors(null);
        setBundle(parsed);
        setFrameFloat(0);
        setPlaying(true);
        setPinnedCell(null);
        setSourcePanelOpen(false);
        onSay(`Loaded ${jsonFile.name}`);
      } catch (err) {
        if (err instanceof ReplaySchemaError) {
          setSchemaErrors(err.missingOrInvalid);
        } else {
          setSchemaErrors([err instanceof Error ? err.message : String(err)]);
        }
      }
    },
    [onSay]
  );

  const maxFrames = bundle ? Math.min(bundle.layoutA.frames, bundle.layoutB.frames) : 1;
  const frameIdx = Math.max(0, Math.min(maxFrames - 1, Math.floor(frameFloat)));
  const currentTimeS = bundle ? bundle.layoutA.frameTimesS[frameIdx] ?? frameIdx * 30 : 0;
  const activeBlock = useMemo(() => {
    if (!bundle) return null;
    if (currentTimeS >= P.storm_duration_s) return null;
    return Math.min(
      bundle.storm.blockMeanMmh.length - 1,
      Math.max(0, Math.floor(currentTimeS / bundle.storm.blockS))
    );
  }, [bundle, currentTimeS]);

  // Playback timer driving frame progression cleanly at ~8 frames/s scaled by playback speed
  useEffect(() => {
    if (!playing || !bundle || maxFrames <= 1) return;
    let raf = 0;
    let lastTs = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - lastTs) / 1000, 0.1);
      lastTs = now;
      setFrameFloat((prev) => {
        const next = prev + dt * 8 * speed;
        if (next >= maxFrames - 1) {
          setPlaying(false);
          return maxFrames - 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, bundle, maxFrames, speed]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === ' ') {
        e.preventDefault();
        if (!bundle) return;
        if (frameIdx >= maxFrames - 1) {
          setFrameFloat(0);
          setPlaying(true);
        } else {
          setPlaying((p) => !p);
        }
      } else if (e.key.toLowerCase() === 'r') {
        setFrameFloat(0);
        setPlaying(true);
      } else if (e.key.toLowerCase() === 't') {
        setCameraPreset((c) => (c === 'iso' ? 'top' : 'iso'));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        setFrameFloat((f) => Math.min(maxFrames - 1, Math.floor(f) + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        setFrameFloat((f) => Math.max(0, Math.floor(f) - 1));
      } else if (e.key === 'Escape') {
        if (sourcePanelOpen && bundle) {
          setSourcePanelOpen(false);
        } else if (pinnedCell) {
          setPinnedCell(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bundle, frameIdx, maxFrames, sourcePanelOpen, pinnedCell]);

  const differingHouses = useMemo(
    () => (bundle ? bundle.houseDiffs.filter((h) => h.differs) : []),
    [bundle]
  );

  const inspectedCell = pinnedCell ?? hoverCell;
  const inspectedInfo = useMemo(() => {
    if (!bundle || !inspectedCell) return null;
    const { row, col } = inspectedCell;
    const idx = row * bundle.nx + col;
    const cellCount = bundle.nx * bundle.ny;
    const fOff = frameIdx * cellCount;
    const depthA = bundle.layoutA.depth[fOff + idx] ?? 0;
    const depthB = bundle.layoutB.depth[fOff + idx] ?? 0;
    const houseDiff = bundle.houseDiffs.find((h) => h.row === row && h.col === col) ?? null;

    return {
      row,
      col,
      surface: bundle.surface[idx],
      elevM: bundle.terrainElevationM[idx],
      depthA,
      depthB,
      defA: bundle.layoutA.defenceMap.get(idx),
      defB: bundle.layoutB.defenceMap.get(idx),
      houseDiff,
    };
  }, [bundle, inspectedCell, frameIdx]);

  const lossDeltaTotal = bundle ? bundle.layoutB.totalLoss - bundle.layoutA.totalLoss : 0;

  return (
    <div className="diorama-workspace">
      {/* Compact single-row workspace telemetry & navigation strip */}
      <div className="diorama-header-strip">
        <div className="diorama-meta-group">
          <span className="diorama-strong">{bundle?.mapName ?? selectedMap}</span>
          <span aria-hidden="true">·</span>
          <span>4x Vertical Exaggeration</span>
          <span aria-hidden="true">·</span>
          <span>North ↑ (Row 0) · West ← (Col 0)</span>
          <span aria-hidden="true">·</span>
          <span className="diorama-disclaimer">
            Synthetic simulation — not a forecast or engineering assessment
          </span>
        </div>

        <div className="diorama-actions-group">
          <button
            type="button"
            className={`hg-btn compact ${sourcePanelOpen ? 'selected' : ''}`}
            onClick={() => setSourcePanelOpen((v) => !v)}
          >
            Load / Scenario
          </button>
          <button type="button" className="hg-btn compact" onClick={onBack}>
            {backLabel}
          </button>
        </div>
      </div>

      {/* Main dual-viewport WebGL canvas stage */}
      <div className="diorama-stage">
        {bundle ? (
          <>
            <DioramaCompareCanvas
              bundle={bundle}
              frameIdx={frameIdx}
              blockIdx={activeBlock}
              playing={playing}
              cameraPreset={cameraPreset}
              resetSignal={resetSignal}
              layers={layers}
              hoverCell={hoverCell}
              pinnedCell={pinnedCell}
              onHoverCell={setHoverCell}
              onPinCell={setPinnedCell}
            />

            {/* Center hairline divider between Layout A and Layout B viewports */}
            <div className="diorama-split-divider" aria-hidden="true" />

            {/* Top edge A / B exact pass-through metric headers (non-occluding) */}
            <div className="diorama-vp-label left">
              <div className="vp-title">
                A · {bundle.layoutA.label}
              </div>
              <div className="vp-metrics tabular-nums">
                <span>Loss {Math.round(bundle.layoutA.totalLoss).toLocaleString()}</span>
                <span aria-hidden="true">·</span>
                <span>{bundle.layoutA.totalLossPct.toFixed(1)}%</span>
                <span aria-hidden="true">·</span>
                <span>
                  Affected {bundle.layoutA.affected}/{bundle.buildings.length}
                </span>
              </div>
            </div>

            <div className="diorama-vp-label right">
              <div className="vp-title">
                B · {bundle.layoutB.label}
              </div>
              <div className="vp-metrics tabular-nums">
                <span>Loss {Math.round(bundle.layoutB.totalLoss).toLocaleString()}</span>
                <span aria-hidden="true">·</span>
                <span>{bundle.layoutB.totalLossPct.toFixed(1)}%</span>
                <span aria-hidden="true">·</span>
                <span>
                  Affected {bundle.layoutB.affected}/{bundle.buildings.length}
                </span>
                <span aria-hidden="true">·</span>
                <span className={lossDeltaTotal <= 0 ? 'hg-ok' : 'hg-bad'}>
                  {lossDeltaTotal <= 0 ? '' : '+'}
                  {Math.round(lossDeltaTotal).toLocaleString()} vs A
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className="diorama-empty-state">
            {runningSim ? 'Running TypeScript flood simulation for Layout A & B...' : 'Select a replay bundle or built-in scenario.'}
          </div>
        )}

        {/* Source Upload / Built-In A/B Launcher Drawer */}
        {sourcePanelOpen && (
          <div
            className="diorama-source-drawer"
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              if (e.dataTransfer.files.length > 0) {
                void ingestFiles(e.dataTransfer.files);
              }
            }}
          >
            <div className="source-tabs">
              <button
                type="button"
                className={`hg-btn compact ${sourceTab === 'builtin' ? 'selected' : ''}`}
                onClick={() => setSourceTab('builtin')}
              >
                Built-in TS Simulations
              </button>
              <button
                type="button"
                className={`hg-btn compact ${sourceTab === 'upload' ? 'selected' : ''}`}
                onClick={() => setSourceTab('upload')}
              >
                Upload Schema v1 Replay
              </button>
              {bundle && (
                <button
                  type="button"
                  className="hg-btn compact"
                  style={{ marginLeft: 'auto' }}
                  onClick={() => setSourcePanelOpen(false)}
                >
                  Close
                </button>
              )}
            </div>

            {sourceTab === 'builtin' ? (
              <div className="source-builtin-grid">
                <div>
                  <div className="hg-dim" style={{ marginBottom: 6 }}>
                    Map Terrain
                  </div>
                  <div className="seg-row">
                    {MAP_ORDER.map((m) => (
                      <button
                        key={m}
                        type="button"
                        className={`hg-btn compact ${selectedMap === m ? 'selected' : ''}`}
                        onClick={() => setSelectedMap(m)}
                      >
                        {m.charAt(0).toUpperCase() + m.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="hg-dim" style={{ marginBottom: 6 }}>
                    Storm Forcing
                  </div>
                  <div className="seg-row">
                    <button
                      type="button"
                      className={`hg-btn compact ${stormMode === 'targeted' ? 'selected' : ''}`}
                      onClick={() => setStormMode('targeted')}
                    >
                      Concentrated Storm
                    </button>
                    <button
                      type="button"
                      className={`hg-btn compact ${stormMode === 'uniform' ? 'selected' : ''}`}
                      onClick={() => setStormMode('uniform')}
                    >
                      Ordinary Rain
                    </button>
                  </div>
                </div>

                <div>
                  <div className="hg-dim" style={{ marginBottom: 6 }}>
                    Layout B Comparison Target
                  </div>
                  <div className="seg-row">
                    <button
                      type="button"
                      className={`hg-btn compact ${layoutMode === 'sample' ? 'selected' : ''}`}
                      onClick={() => setLayoutMode('sample')}
                    >
                      Sample Defence Ring
                    </button>
                    {session && session.mapName === selectedMap && (
                      <button
                        type="button"
                        className={`hg-btn compact ${layoutMode === 'session' ? 'selected' : ''}`}
                        onClick={() => setLayoutMode('session')}
                      >
                        Current Player Layout
                      </button>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'flex-end' }}>
                  <button
                    type="button"
                    className="hg-btn centered selected"
                    disabled={runningSim}
                    style={{ width: '100%' }}
                    onClick={() => void runBuiltinComparison(selectedMap, stormMode, layoutMode)}
                  >
                    {runningSim ? 'Simulating A & B...' : 'Simulate & Compare in 3D'}
                  </button>
                </div>
              </div>
            ) : (
              <div className={`upload-dropzone ${dragActive ? 'active' : ''}`}>
                <div>
                  Drop <strong>replay.json</strong> together with{' '}
                  <strong>depth_A.bin</strong> &amp; <strong>depth_B.bin</strong> here, or pick files.
                </div>
                <div className="hg-dim" style={{ fontSize: 12 }}>
                  Exported Schema v1 loss figures (total_loss, affected, house_loss) are displayed verbatim with zero recomputation.
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".json,.bin"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files) void ingestFiles(e.target.files);
                  }}
                />
                <button
                  type="button"
                  className="hg-btn centered"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Select replay.json + depth_*.bin files
                </button>
              </div>
            )}

            {schemaErrors && (
              <div className="schema-error-box" role="alert">
                <div className="schema-error-title">Replay Validation Error</div>
                {schemaErrors.map((err, i) => (
                  <div key={i} className="schema-error-line">
                    {err}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Collapsible Bottom Control Dock (Cinema / Inspection Mode) */}
        {bundle && (
          <div className={`diorama-dock-wrapper ${dockOpen ? 'open' : 'collapsed'}`}>
            <button
              type="button"
              className="dock-collapse-handle"
              onClick={() => setDockOpen((v) => !v)}
            >
              {dockOpen ? '▾ Hide Controls' : '▴ Show Controls'}
            </button>

            <div className="diorama-dock-body">
              {/* Top control strip: Playback + Speed + Camera + Layers */}
              <div className="dock-row-controls">
                <div className="dock-group">
                  <button
                    type="button"
                    className="hg-btn compact"
                    onClick={() => {
                      if (frameIdx >= maxFrames - 1) {
                        setFrameFloat(0);
                        setPlaying(true);
                      } else {
                        setPlaying((p) => !p);
                      }
                    }}
                  >
                    {playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    className="hg-btn compact"
                    onClick={() => {
                      setFrameFloat(0);
                      setPlaying(true);
                    }}
                  >
                    Restart
                  </button>
                  <button
                    type="button"
                    className="hg-btn compact"
                    aria-label="Previous frame"
                    onClick={() => {
                      setPlaying(false);
                      setFrameFloat((f) => Math.max(0, Math.floor(f) - 1));
                    }}
                  >
                    ◀
                  </button>
                  <button
                    type="button"
                    className="hg-btn compact"
                    aria-label="Next frame"
                    onClick={() => {
                      setPlaying(false);
                      setFrameFloat((f) => Math.min(maxFrames - 1, Math.floor(f) + 1));
                    }}
                  >
                    ▶
                  </button>
                </div>

                <div className="dock-group tabular-nums">
                  {SPEEDS.map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      className={`hg-btn compact ${speed === sp ? 'selected' : ''}`}
                      onClick={() => setSpeed(sp)}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>

                <div className="dock-group">
                  <button
                    type="button"
                    className={`hg-btn compact ${cameraPreset === 'top' ? 'selected' : ''}`}
                    onClick={() => setCameraPreset((p) => (p === 'iso' ? 'top' : 'iso'))}
                  >
                    {cameraPreset === 'top' ? 'Isometric (T)' : 'Top-Down (T)'}
                  </button>
                  <button
                    type="button"
                    className="hg-btn compact"
                    onClick={() => {
                      setCameraPreset('iso');
                      setResetSignal((n) => n + 1);
                    }}
                  >
                    Reset View
                  </button>
                </div>

                <div className="dock-group">
                  {(
                    [
                      ['water', 'Water'],
                      ['maxExtent', 'Max'],
                      ['footprint', 'Footprint'],
                      ['diffHighlights', `Diffs (${differingHouses.length})`],
                      ['pixelEffects', 'Rain'],
                    ] as const
                  ).map(([key, text]) => (
                    <button
                      key={key}
                      type="button"
                      className={`hg-btn compact ${layers[key] ? 'selected' : ''}`}
                      onClick={() => setLayers((l) => ({ ...l, [key]: !l[key] }))}
                    >
                      {text}
                    </button>
                  ))}
                </div>

                <div className="dock-time-readout tabular-nums">
                  <span>t = {formatTimeS(currentTimeS)}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Frame {frameIdx + 1} / {maxFrames}
                  </span>
                </div>
              </div>

              {/* Scrubber bar */}
              <div className="dock-scrubber-row">
                <input
                  type="range"
                  min={0}
                  max={Math.max(0, maxFrames - 1)}
                  step={1}
                  value={frameIdx}
                  aria-label="Simulation timeline scrubber"
                  className="dock-range-input"
                  onChange={(e) => {
                    setPlaying(false);
                    setFrameFloat(Number(e.target.value));
                  }}
                />
              </div>

              {/* Telemetry + Rain Chart + Non-Color-Only Legend + Synced Inspector */}
              <div className="dock-grid-bottom">
                {/* Rain Chart (12 blocks, 60 min) */}
                <div className="dock-card">
                  <div className="dock-card-title">
                    <span>Rain per 5-min block (60 min)</span>
                    <span className="hg-accent tabular-nums">
                      {activeBlock === null
                        ? 'Draining'
                        : `${Math.round(bundle.storm.blockMeanMmh[activeBlock] ?? 0)} mm/h`}
                    </span>
                  </div>
                  <RainBars
                    values={bundle.storm.blockMeanMmh}
                    highlight={activeBlock}
                    vmax={Math.max(P.storm_peak_mmh, ...bundle.storm.blockMeanMmh)}
                    width={268}
                    height={56}
                  />
                </div>

                {/* Stepped Contour Depth Legend (readable without color alone) */}
                <div className="dock-card">
                  <div className="dock-card-title">
                    <span>Stepped Water Depth Contours</span>
                    <span className="hg-dim">Hidden &lt; 0.02 m</span>
                  </div>
                  <div className="legend-tiers-grid tabular-nums">
                    {WATER_CONTOUR_TIERS.map((tier, idx) => (
                      <div key={tier.label} className="legend-tier-row">
                        <span
                          className="legend-swatch"
                          style={{ background: tier.color }}
                        >
                          {TIER_GLYPHS[idx]}
                        </span>
                        <span>{tier.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Synchronized Tile & House Inspector */}
                <div className="dock-card inspector-card">
                  <div className="dock-card-title">
                    <span>
                      {inspectedInfo
                        ? `${pinnedCell ? 'Pinned' : 'Hover'} Tile ${inspectedInfo.row},${inspectedInfo.col} · ${inspectedInfo.surface}`
                        : 'Tile & House Inspector (hover or click map)'}
                    </span>
                    {pinnedCell && (
                      <button
                        type="button"
                        className="inspector-clear-btn"
                        onClick={() => setPinnedCell(null)}
                      >
                        Unpin
                      </button>
                    )}
                  </div>

                  {inspectedInfo ? (
                    <div className="inspector-grid tabular-nums">
                      <div>
                        <span className="hg-dim">Ground:</span> {inspectedInfo.elevM.toFixed(2)} m
                      </div>
                      <div>
                        <span className="hg-dim">Depth A / B:</span> {inspectedInfo.depthA.toFixed(2)} m /{' '}
                        {inspectedInfo.depthB.toFixed(2)} m
                      </div>
                      <div>
                        <span className="hg-dim">Def A:</span> {describeDefence(inspectedInfo.defA)}
                      </div>
                      <div>
                        <span className="hg-dim">Def B:</span> {describeDefence(inspectedInfo.defB)}
                      </div>
                      {inspectedInfo.houseDiff ? (
                        <>
                          <div>
                            <span className="hg-dim">House Val:</span>{' '}
                            {Math.round(inspectedInfo.houseDiff.value).toLocaleString()}
                          </div>
                          <div>
                            <span className="hg-dim">Final Loss A → B:</span>{' '}
                            {Math.round(inspectedInfo.houseDiff.lossA).toLocaleString()} →{' '}
                            {Math.round(inspectedInfo.houseDiff.lossB).toLocaleString()}{' '}
                            <span
                              className={
                                inspectedInfo.houseDiff.deltaBMinusA <= 0 ? 'hg-ok' : 'hg-bad'
                              }
                            >
                              ({inspectedInfo.houseDiff.deltaBMinusA <= 0 ? '' : '+'}
                              {Math.round(inspectedInfo.houseDiff.deltaBMinusA).toLocaleString()})
                            </span>
                          </div>
                        </>
                      ) : (
                        <div className="hg-dim">No building on this tile</div>
                      )}
                    </div>
                  ) : (
                    <div className="differing-houses-list">
                      {differingHouses.length === 0 ? (
                        <span className="hg-dim">
                          No house outcome differences between A and B.
                        </span>
                      ) : (
                        <>
                          <span className="hg-dim" style={{ marginRight: 6 }}>
                            Jump to differing house:
                          </span>
                          {differingHouses.slice(0, 8).map((h) => (
                            <button
                              key={h.buildingId}
                              type="button"
                              className="diff-jump-btn tabular-nums"
                              onClick={() => setPinnedCell({ row: h.row, col: h.col })}
                            >
                              <PixelSpriteBadge
                                kind="house"
                                size={14}
                                animate={false}
                              />
                              <span>
                                {h.row},{h.col} ({h.deltaBMinusA <= 0 ? '' : '+'}
                                {Math.round(h.deltaBMinusA).toLocaleString()})
                              </span>
                            </button>
                          ))}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
