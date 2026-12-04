import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { P } from '../../engine/params';
import { blockMeans, NB } from '../../engine/rain';
import { cellKey, fromDict, type DefenceKind, type World } from '../../engine/world';
import type { SearchProgress } from '../../search/pso';
import { runEvaluate, runSiegeSwarmSearch, type SerializedEvaluation } from '../../worker/client';
import {
  isSoundMuted,
  playDefeatFx,
  playDraftPickFx,
  playEraseFx,
  playPlaceDefenceFx,
  playSwarmLockFx,
  playSwarmPingFx,
  playWaveClearFx,
  setSoundMuted,
} from '../audio/soundFx';
import { RainBars } from '../components/Charts';
import type { CameraPreset } from '../components/DioramaCompareCanvas';
import { PixelSpriteBadge } from '../components/PixelSpriteBadge';
import { SiegeDioramaCanvas, type SiegeTool } from '../components/SiegeDioramaCanvas';
import { WATER_CONTOUR_TIERS, waterTierForDepth } from '../diorama/sceneBuilder';
import {
  buildSiegeRawMap,
  buildSmartRecommendations,
  computePeakDepthGrid,
  countAtRiskHouses,
  defaultSiegeModifiers,
  findWorstBreachBuilding,
  getEffectiveSpec,
  getSiegeToolCost,
  getTileTacticalHint,
  pickThreeDraftCards,
  saveBestSiegeWave,
  selectCivicLandmarkIndices,
  SIEGE_WAVES,
  TOOL_GUIDES,
  type EngineeringCard,
  type SiegeModifiers,
} from '../siege/siegeEngine';
import type { MapName } from '../state';
import { Session } from '../state';

interface WaveLogEntry {
  wave: number;
  title: string;
  damage: number;
  lossPct: number;
  integrityHit: number;
  landmarksDry: number;
  salvageEarned: number;
  pickedCardTitle?: string;
}

interface SwarmSiegeSceneProps {
  mapName: MapName;
  onMapSelect: () => void;
  onCompare3D: (
    world: World,
    ev: SerializedEvaluation,
    label: string,
    genes: number[] | null
  ) => void;
  onSay: (msg: string) => void;
}

const MAX_INTEGRITY = 100;

export function SwarmSiegeScene({
  mapName,
  onMapSelect,
  onCompare3D,
  onSay,
}: SwarmSiegeSceneProps) {
  const baseSession = useMemo(() => {
    const s = new Session(mapName);
    s.usePreset();
    s.locked = true;
    return s;
  }, [mapName]);

  const baseWorld = useMemo(() => baseSession.toWorld(false), [baseSession]);
  const landmarkIndices = useMemo(() => selectCivicLandmarkIndices(baseWorld), [baseWorld]);
  const totalTownValue = useMemo(
    () => baseWorld.buildings.reduce((acc, b) => acc + b.value, 0),
    [baseWorld]
  );

  const [waveIdx, setWaveIdx] = useState(0); // 0..4
  const [phase, setPhase] = useState<'BUILD' | 'RECON' | 'IMPACT' | 'DRAFT' | 'VICTORY' | 'DEFEAT'>(
    'BUILD'
  );
  const [integrity, setIntegrity] = useState(MAX_INTEGRITY);
  const [funds, setFunds] = useState(() => Math.round(baseWorld.budget * 0.8));
  const [defences, setDefences] = useState<Record<string, DefenceKind>>({});
  const [undoStack, setUndoStack] = useState<Record<string, DefenceKind>[]>([]);
  const [modifiers, setModifiers] = useState<SiegeModifiers>(() => defaultSiegeModifiers());
  const [pickedCards, setPickedCards] = useState<EngineeringCard[]>([]);
  const [draftChoices, setDraftChoices] = useState<EngineeringCard[]>([]);
  const [waveLog, setWaveLog] = useState<WaveLogEntry[]>([]);

  const [activeTool, setActiveTool] = useState<SiegeTool>('barrier');
  const [lastBuildTool, setLastBuildTool] = useState<SiegeTool>('barrier');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('iso');
  const [resetSignal, setResetSignal] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);
  const [muted, setMuted] = useState(() => isSoundMuted());
  const [hoverCell, setHoverCell] = useState<{ row: number; col: number } | null>(null);
  const [showRiskOverlay, setShowRiskOverlay] = useState(true);
  const [showBlueprints, setShowBlueprints] = useState(true);
  const [riskGrid, setRiskGrid] = useState<Float32Array | null>(null);
  const [scoutingRisk, setScoutingRisk] = useState(false);

  // RECON + IMPACT telemetry
  const [swarmProgress, setSwarmProgress] = useState<SearchProgress | null>(null);
  const [evalResult, setEvalResult] = useState<SerializedEvaluation | null>(null);
  const [evalWorld, setEvalWorld] = useState<World | null>(null);
  const [bestGenes, setBestGenes] = useState<number[] | null>(null);
  const [impactSummary, setImpactSummary] = useState<{
    damage: number;
    lossPct: number;
    integrityHit: number;
    landmarksDry: number;
    salvageEarned: number;
    nextIntegrity: number;
    breach: { idx: number; row: number; col: number; loss: number; value: number } | null;
  } | null>(null);

  // Playback state inside IMPACT phase
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playbackDone, setPlaybackDone] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 4>(2);
  const [showWater, setShowWater] = useState(true);
  const [showMaxExtent, setShowMaxExtent] = useState(false);

  const reconJobRef = useRef<{ cancel: () => void } | null>(null);
  const scoutJobRef = useRef<{ cancel: () => void } | null>(null);
  const lastPingEvalRef = useRef(0);

  const currentWave = SIEGE_WAVES[waveIdx] ?? SIEGE_WAVES[SIEGE_WAVES.length - 1];

  const toolCosts = useMemo<Record<DefenceKind, number>>(
    () => ({
      barrier: getSiegeToolCost('barrier', modifiers),
      drain: getSiegeToolCost('drain', modifiers),
      pond: getSiegeToolCost('pond', modifiers),
    }),
    [modifiers]
  );

  // Cancel any in-flight PSO or Hydro-Scout search on unmount
  useEffect(() => {
    return () => {
      reconJobRef.current?.cancel();
      scoutJobRef.current?.cancel();
    };
  }, []);

  // Reset run cleanly if mapName changes
  const resetRun = useCallback(() => {
    reconJobRef.current?.cancel();
    reconJobRef.current = null;
    scoutJobRef.current?.cancel();
    scoutJobRef.current = null;
    setWaveIdx(0);
    setPhase('BUILD');
    setIntegrity(MAX_INTEGRITY);
    setFunds(Math.round(baseWorld.budget * 0.8));
    setDefences({});
    setUndoStack([]);
    setModifiers(defaultSiegeModifiers());
    setPickedCards([]);
    setDraftChoices([]);
    setWaveLog([]);
    setRiskGrid(null);
    setSwarmProgress(null);
    setEvalResult(null);
    setEvalWorld(null);
    setBestGenes(null);
    setImpactSummary(null);
    setFrameIdx(0);
    setPlaying(false);
    setPlaybackDone(false);
  }, [baseWorld]);

  useEffect(() => {
    resetRun();
  }, [resetRun]);

  // Live background Hydro-Scout forecast in BUILD phase so players see flood paths & improvements live
  useEffect(() => {
    if (phase !== 'BUILD') return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      scoutJobRef.current?.cancel();
      setScoutingRisk(true);
      const rawMap = buildSiegeRawMap(baseWorld, defences, modifiers);
      const job = runEvaluate(rawMap, bestGenes, true);
      scoutJobRef.current = job;
      job.promise
        .then((ev) => {
          scoutJobRef.current = null;
          if (cancelled) return;
          const cellCount = baseWorld.grid.nx * baseWorld.grid.ny;
          setRiskGrid(computePeakDepthGrid(ev, cellCount));
          setScoutingRisk(false);
        })
        .catch(() => {
          scoutJobRef.current = null;
          if (!cancelled) setScoutingRisk(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      scoutJobRef.current?.cancel();
    };
  }, [phase, baseWorld, defences, modifiers, bestGenes]);

  // IMPACT playback advance loop
  useEffect(() => {
    if (phase !== 'IMPACT' || !playing || !evalResult) return;
    const totalFrames = evalResult.nFrames;
    const intervalMs = Math.max(20, Math.round(120 / speedMult));
    const id = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev + 1 >= totalFrames) {
          setPlaying(false);
          setPlaybackDone(true);
          return totalFrames - 1;
        }
        return prev + 1;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [phase, playing, evalResult, speedMult]);

  // Apply build/erase actions cleanly
  const handleApplyToolAtCell = useCallback(
    (row: number, col: number, tool: SiegeTool) => {
      if (phase !== 'BUILD' || tool === 'orbit') return;
      const { nx } = baseWorld.grid;
      const key = cellKey(row, col);

      if (tool === 'erase') {
        setDefences((prev) => {
          const existing = prev[key];
          if (!existing) return prev;
          setUndoStack((u) => [...u.slice(-30), prev]);
          const refund = toolCosts[existing];
          setFunds((f) => f + refund);
          playEraseFx();
          const next = { ...prev };
          delete next[key];
          return next;
        });
        return;
      }

      if (baseWorld.surface[row * nx + col] === 'water') {
        onSay("Can't build on water");
        return;
      }
      if (baseWorld.buildings.some((b) => b.row === row && b.col === col)) {
        onSay('House occupies this tile');
        return;
      }

      setDefences((prev) => {
        if (key in prev) {
          if (prev[key] !== tool) onSay('Tile already defended — right-click to erase first');
          return prev;
        }
        const cost = toolCosts[tool];
        if (funds < cost) {
          onSay(`Insufficient funds ($${cost.toLocaleString()} required)`);
          return prev;
        }
        setUndoStack((u) => [...u.slice(-30), prev]);
        setFunds((f) => f - cost);
        playPlaceDefenceFx(tool);
        return { ...prev, [key]: tool };
      });
    },
    [phase, baseWorld, toolCosts, funds, onSay]
  );

  const handleEraseAtCell = useCallback(
    (row: number, col: number) => {
      if (phase !== 'BUILD') return;
      const key = cellKey(row, col);
      setDefences((prev) => {
        const existing = prev[key];
        if (!existing) return prev;
        setUndoStack((u) => [...u.slice(-30), prev]);
        setFunds((f) => f + toolCosts[existing]);
        playEraseFx();
        const next = { ...prev };
        delete next[key];
        return next;
      });
    },
    [phase, toolCosts]
  );

  const handleUndo = useCallback(() => {
    if (phase !== 'BUILD') return;
    setUndoStack((u) => {
      if (u.length === 0) return u;
      const prevDef = u[u.length - 1];
      // Recompute refund/spend delta accurately from current defences vs prevDef
      let curCost = 0;
      for (const k of Object.values(defences)) curCost += toolCosts[k];
      let prevCost = 0;
      for (const k of Object.values(prevDef)) prevCost += toolCosts[k];
      setFunds((f) => f + (curCost - prevCost));
      setDefences(prevDef);
      playEraseFx();
      return u.slice(0, -1);
    });
  }, [phase, defences, toolCosts]);

  const handleClearDefences = useCallback(() => {
    if (phase !== 'BUILD' || Object.keys(defences).length === 0) return;
    setUndoStack((u) => [...u.slice(-30), defences]);
    let refund = 0;
    for (const k of Object.values(defences)) refund += toolCosts[k];
    setFunds((f) => f + refund);
    setDefences({});
    playEraseFx();
  }, [phase, defences, toolCosts]);

  const suggestedPlans = useMemo(
    () =>
      buildSmartRecommendations(
        baseWorld,
        riskGrid,
        defences,
        landmarkIndices,
        funds,
        toolCosts,
        14
      ),
    [baseWorld, riskGrid, defences, landmarkIndices, funds, toolCosts]
  );

  const atRiskCount = useMemo(
    () => countAtRiskHouses(baseWorld, riskGrid, 0.04),
    [baseWorld, riskGrid]
  );

  const handleAutoBuildHints = useCallback(() => {
    if (phase !== 'BUILD') return;
    if (suggestedPlans.length === 0) {
      onSay(funds < toolCosts.barrier ? 'Not enough funds for recommendations' : 'Waiting for flood scan...');
      return;
    }
    setUndoStack((u) => [...u.slice(-30), defences]);
    let spent = 0;
    const next = { ...defences };
    let placedCount = 0;
    for (const p of suggestedPlans) {
      const key = cellKey(p.row, p.col);
      if (key in next) continue;
      const cost = toolCosts[p.kind];
      if (funds - spent < cost) continue;
      next[key] = p.kind;
      spent += cost;
      placedCount += 1;
    }
    if (placedCount > 0) {
      setDefences(next);
      setFunds((f) => f - spent);
      playPlaceDefenceFx('barrier');
      onSay(`Auto-built ${placedCount} defences — tweak or Brace for Storm!`);
    }
  }, [phase, suggestedPlans, defences, funds, toolCosts, onSay]);

  const launchWaveRecon = useCallback(() => {
    if (phase !== 'BUILD') return;
    reconJobRef.current?.cancel();

    const rawMap = buildSiegeRawMap(baseWorld, defences, modifiers);
    const waveWorld = fromDict(rawMap);
    const seed = 4100 + waveIdx * 97 + Object.keys(defences).length * 13;

    lastPingEvalRef.current = 0;
    setSwarmProgress({ evals: 0, best: 0, history: [] });
    setEvalResult(null);
    setImpactSummary(null);
    setPhase('RECON');

    const job = runSiegeSwarmSearch(rawMap, currentWave.psoBudget, seed, (prog) => {
      setSwarmProgress(prog);
      if (prog.evals - lastPingEvalRef.current >= 20) {
        lastPingEvalRef.current = prog.evals;
        const sev = totalTownValue > 0 ? Math.min(1, prog.best / (totalTownValue * 0.2)) : 0.4;
        playSwarmPingFx(sev);
      }
    });
    reconJobRef.current = job;

    job.promise
      .then((res) => {
        reconJobRef.current = null;
        playSwarmLockFx();

        const ev = res.evalResult;
        const lossPct = totalTownValue > 0 ? (100 * ev.damage) / totalTownValue : 0;
        const integrityHit = Math.round(lossPct * currentWave.integrityScale);
        const nextIntegrity = Math.max(0, integrity - integrityHit);

        // Count Civic Landmarks kept dry (< 0.02 m flood depth across building's peak or loss <= 0)
        let landmarksDry = 0;
        for (const lmIdx of landmarkIndices) {
          const loss = ev.perBuilding[lmIdx] ?? 0;
          if (loss <= 1) landmarksDry += 1;
        }
        const salvageEarned =
          nextIntegrity > 0 ? currentWave.baseSalvage + landmarksDry * 50_000 : 0;
        const breach = findWorstBreachBuilding(waveWorld, ev);

        setEvalWorld(waveWorld);
        setEvalResult(ev);
        setBestGenes(res.bestGenes);
        setImpactSummary({
          damage: ev.damage,
          lossPct,
          integrityHit,
          landmarksDry,
          salvageEarned,
          nextIntegrity,
          breach,
        });
        setIntegrity(nextIntegrity);
        setFrameIdx(0);
        setPlaybackDone(false);
        setPlaying(true);
        setPhase('IMPACT');
      })
      .catch((err) => {
        reconJobRef.current = null;
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          onSay('Swarm search encountered an error');
          setPhase('BUILD');
        }
      });
  }, [
    phase,
    baseWorld,
    defences,
    modifiers,
    waveIdx,
    currentWave,
    totalTownValue,
    integrity,
    landmarkIndices,
    onSay,
  ]);

  const cancelRecon = useCallback(() => {
    reconJobRef.current?.cancel();
    reconJobRef.current = null;
    setPhase('BUILD');
    onSay('Recon cancelled — continue reinforcing');
  }, [onSay]);

  const finishImpactPhase = useCallback(() => {
    if (!impactSummary) return;
    if (impactSummary.nextIntegrity <= 0) {
      playDefeatFx();
      saveBestSiegeWave(mapName, waveIdx);
      setWaveLog((log) => [
        ...log,
        {
          wave: currentWave.wave,
          title: currentWave.title,
          damage: impactSummary.damage,
          lossPct: impactSummary.lossPct,
          integrityHit: impactSummary.integrityHit,
          landmarksDry: impactSummary.landmarksDry,
          salvageEarned: 0,
        },
      ]);
      setPhase('DEFEAT');
      return;
    }

    playWaveClearFx();
    saveBestSiegeWave(mapName, currentWave.wave);
    setFunds((f) => f + impactSummary.salvageEarned);

    if (waveIdx + 1 >= SIEGE_WAVES.length) {
      setWaveLog((log) => [
        ...log,
        {
          wave: currentWave.wave,
          title: currentWave.title,
          damage: impactSummary.damage,
          lossPct: impactSummary.lossPct,
          integrityHit: impactSummary.integrityHit,
          landmarksDry: impactSummary.landmarksDry,
          salvageEarned: impactSummary.salvageEarned,
        },
      ]);
      setPhase('VICTORY');
      return;
    }

    const cards = pickThreeDraftCards(733 + waveIdx * 101 + Math.round(funds), impactSummary.nextIntegrity);
    setDraftChoices(cards);
    setPhase('DRAFT');
  }, [impactSummary, mapName, waveIdx, currentWave, funds]);

  const pickDraftCard = useCallback(
    (card: EngineeringCard) => {
      playDraftPickFx();
      const applied = card.apply({
        modifiers,
        funds,
        integrity,
        maxIntegrity: MAX_INTEGRITY,
      });
      setModifiers(applied.modifiers);
      setFunds(applied.funds);
      setIntegrity(applied.integrity);
      setPickedCards((prev) => [...prev, card]);

      if (impactSummary) {
        setWaveLog((log) => [
          ...log,
          {
            wave: currentWave.wave,
            title: currentWave.title,
            damage: impactSummary.damage,
            lossPct: impactSummary.lossPct,
            integrityHit: impactSummary.integrityHit,
            landmarksDry: impactSummary.landmarksDry,
            salvageEarned: impactSummary.salvageEarned,
            pickedCardTitle: card.title,
          },
        ]);
      }

      setWaveIdx((w) => w + 1);
      setEvalResult(null);
      setImpactSummary(null);
      setSwarmProgress(null);
      setPhase('BUILD');
      onSay(`Drafted ${card.title}`);
    },
    [modifiers, funds, integrity, impactSummary, currentWave, onSay]
  );

  // Keyboard shortcuts inside Swarm Siege
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (k === 't') {
        e.preventDefault();
        setCameraPreset((p) => (p === 'iso' ? 'top' : 'iso'));
      } else if (k === 'm') {
        e.preventDefault();
        const next = !muted;
        setSoundMuted(next);
        setMuted(next);
      } else if (k === 'v' && phase === 'BUILD') {
        e.preventDefault();
        if (activeTool === 'orbit') {
          setActiveTool(lastBuildTool === 'orbit' ? 'barrier' : lastBuildTool);
        } else {
          setLastBuildTool(activeTool);
          setActiveTool('orbit');
        }
      } else if (k === 'r' && phase === 'BUILD') {
        e.preventDefault();
        setShowRiskOverlay((v) => !v);
      } else if (k === 'g' && phase === 'BUILD') {
        e.preventDefault();
        setShowBlueprints((v) => !v);
      } else if (phase === 'BUILD') {
        if (k === '1') {
          setLastBuildTool('barrier');
          setActiveTool('barrier');
        } else if (k === '2') {
          setLastBuildTool('drain');
          setActiveTool('drain');
        } else if (k === '3') {
          setLastBuildTool('pond');
          setActiveTool('pond');
        } else if (k === '4') {
          setLastBuildTool('erase');
          setActiveTool('erase');
        }
      } else if (phase === 'IMPACT') {
        if (k === ' ') {
          e.preventDefault();
          if (evalResult && frameIdx >= evalResult.nFrames - 1) {
            setFrameIdx(0);
            setPlaying(true);
            setPlaybackDone(false);
          } else {
            setPlaying((p) => !p);
          }
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, activeTool, lastBuildTool, muted, handleUndo, evalResult, frameIdx]);

  // Derived telemetry for inspector & storm rain chart
  const stormBlockMeans = useMemo(() => {
    if (!evalResult) return new Array(NB).fill(0);
    return blockMeans(evalResult.rain, NB, baseWorld.grid.ny, baseWorld.grid.nx);
  }, [evalResult, baseWorld]);

  const timeS = frameIdx * P.frame_interval_s;
  const blockIdx = timeS <= P.storm_duration_s ? Math.min(NB - 1, Math.floor(timeS / P.rain_block_s)) : null;

  const hoverDetails = useMemo(() => {
    if (!hoverCell) return null;
    const { nx } = baseWorld.grid;
    const idx = hoverCell.row * nx + hoverCell.col;
    const surf = baseWorld.surface[idx];
    const elev = baseWorld.terrainZ[idx];
    const placed = defences[cellKey(hoverCell.row, hoverCell.col)];
    const bIdx = baseWorld.buildings.findIndex(
      (b) => b.row === hoverCell.row && b.col === hoverCell.col
    );
    const building = bIdx >= 0 ? baseWorld.buildings[bIdx] : null;
    const isLandmark = bIdx >= 0 && landmarkIndices.includes(bIdx);
    const riskM = riskGrid ? riskGrid[idx] : 0;
    const depthM =
      evalResult && (phase === 'IMPACT' || phase === 'DRAFT')
        ? evalResult.frames[Math.min(evalResult.nFrames - 1, frameIdx) * nx * baseWorld.grid.ny + idx]
        : 0;
    const houseLoss = evalResult && bIdx >= 0 ? evalResult.perBuilding[bIdx] ?? 0 : 0;
    const suggested = suggestedPlans.find(
      (p) => p.row === hoverCell.row && p.col === hoverCell.col
    );
    const hint = suggested
      ? `Hint (${suggested.kind.toUpperCase()}): ${suggested.reason}`
      : getTileTacticalHint(baseWorld, hoverCell.row, hoverCell.col, riskM, placed);
    return { surf, elev, placed, building, isLandmark, riskM, depthM, houseLoss, hint };
  }, [hoverCell, baseWorld, defences, landmarkIndices, riskGrid, evalResult, phase, frameIdx, suggestedPlans]);

  const integrityPct = Math.max(0, Math.min(100, (integrity / MAX_INTEGRITY) * 100));
  const integrityClass =
    integrity > 55 ? 'siege-int-ok' : integrity > 25 ? 'siege-int-warn' : 'siege-int-bad';

  return (
    <div className="diorama-workspace">
      {/* Top Swarm Siege Tactical HUD */}
      <div className="diorama-header-strip">
        <div className="siege-hud-left">
          <div className="siege-wave-badge tabular-nums">
            Wave {currentWave.wave}/5 · <span className="hg-accent">{currentWave.title}</span>
          </div>
          <div className="siege-integrity-wrap" title="Town Integrity">
            <span className="hg-dim" style={{ fontSize: 11 }}>
              Integrity
            </span>
            <div className="siege-int-track">
              <div
                className={`siege-int-fill ${integrityClass}`}
                style={{ width: `${integrityPct}%` }}
              />
            </div>
            <span className="tabular-nums" style={{ fontSize: 12, fontWeight: 600 }}>
              {integrity}/{MAX_INTEGRITY}
            </span>
          </div>
          <div className="siege-funds-readout tabular-nums">
            <span className="hg-dim" style={{ fontSize: 11 }}>
              Funds
            </span>{' '}
            <strong className="hg-ok">${funds.toLocaleString()}</strong>
          </div>
          {pickedCards.length > 0 && (
            <div className="siege-perks-readout tabular-nums" title={pickedCards.map((c) => c.title).join(', ')}>
              <span className="hg-dim">Perks:</span>{' '}
              <span className="hg-accent">{pickedCards.length}</span>
            </div>
          )}
        </div>

        <div className="diorama-actions-group">
          {phase === 'BUILD' && (
            <>
              <button
                type="button"
                className={`hg-btn compact ${showRiskOverlay ? 'selected' : ''}`}
                onClick={() => setShowRiskOverlay((v) => !v)}
              >
                Flood Risk (R)
              </button>
              <button
                type="button"
                className={`hg-btn compact ${showBlueprints ? 'selected' : ''}`}
                onClick={() => setShowBlueprints((v) => !v)}
              >
                Hints (G)
              </button>
              <button
                type="button"
                className={`hg-btn compact ${activeTool === 'orbit' ? 'selected' : ''}`}
                onClick={() => {
                  if (activeTool === 'orbit') {
                    setActiveTool(lastBuildTool === 'orbit' ? 'barrier' : lastBuildTool);
                  } else {
                    setLastBuildTool(activeTool);
                    setActiveTool('orbit');
                  }
                }}
              >
                {activeTool === 'orbit' ? 'Paint Mode (V)' : 'Orbit Camera (V)'}
              </button>
            </>
          )}
          <button
            type="button"
            className="hg-btn compact"
            onClick={() => setCameraPreset((p) => (p === 'iso' ? 'top' : 'iso'))}
          >
            {cameraPreset === 'iso' ? 'Top-Down (T)' : 'Isometric (T)'}
          </button>
          <button
            type="button"
            className="hg-btn compact"
            onClick={() => setResetSignal((s) => s + 1)}
          >
            Reset View
          </button>
          <button
            type="button"
            className="hg-btn compact"
            onClick={() => {
              const next = !muted;
              setSoundMuted(next);
              setMuted(next);
            }}
          >
            {muted ? 'Sound: Off (M)' : 'Sound: On (M)'}
          </button>
          <button type="button" className="hg-btn compact" onClick={onMapSelect}>
            Maps
          </button>
        </div>
      </div>

      {/* Main 3D Playable Diorama Stage */}
      <div className="diorama-stage">
        <SiegeDioramaCanvas
          baseWorld={baseWorld}
          defences={defences}
          modifiers={modifiers}
          landmarkIndices={landmarkIndices}
          phase={phase}
          activeTool={activeTool}
          funds={funds}
          toolCosts={toolCosts}
          cameraPreset={cameraPreset}
          resetSignal={resetSignal}
          swarmProgress={swarmProgress}
          evalResult={evalResult}
          frameIdx={frameIdx}
          blockIdx={blockIdx}
          playing={playing}
          showWater={showWater}
          showMaxExtent={showMaxExtent}
          riskGrid={riskGrid}
          showRiskOverlay={showRiskOverlay}
          suggestedPlans={suggestedPlans}
          showBlueprints={showBlueprints}
          breachCell={impactSummary?.breach ?? null}
          hoverCell={hoverCell}
          onHoverCell={setHoverCell}
          onApplyToolAtCell={handleApplyToolAtCell}
          onEraseAtCell={handleEraseAtCell}
        />

        {/* Top-Left Compact Situation Card */}
        <div className="siege-overlay-card top-left">
          {phase === 'BUILD' && (
            <>
              <div className="vp-title">
                {currentWave.title} ·{' '}
                <span className={atRiskCount > 12 ? 'hg-bad' : 'hg-ok'}>
                  {scoutingRisk ? 'Scanning flood risk...' : `${atRiskCount} houses at flood risk`}
                </span>
              </div>
              <div className="siege-card-sub">{TOOL_GUIDES[activeTool]}</div>
              <div className="siege-card-meta tabular-nums">
                Red/amber tiles = water paths · Gold/cyan/green ghosts = smart build spots (+50k/dry landmark)
              </div>
            </>
          )}
          {phase === 'RECON' && (
            <>
              <div className="vp-title">Live PSO Swarm Recon</div>
              <div className="siege-card-sub tabular-nums">
                Probes scanned: {swarmProgress?.evals ?? 0} / {currentWave.psoBudget}
              </div>
              <div className="siege-card-meta tabular-nums">
                Peak threat found:{' '}
                <strong className="hg-bad">
                  ${Math.round(swarmProgress?.best ?? 0).toLocaleString()}
                </strong>
              </div>
            </>
          )}
          {(phase === 'IMPACT' || phase === 'DRAFT' || phase === 'VICTORY' || phase === 'DEFEAT') &&
            impactSummary && (
              <>
                <div className="vp-title">Wave {currentWave.wave} Storm Impact</div>
                <div className="siege-card-sub tabular-nums">
                  Town Loss: <strong className="hg-bad">${Math.round(impactSummary.damage).toLocaleString()}</strong> (
                  {impactSummary.lossPct.toFixed(1)}%) · Integrity{' '}
                  <strong className="hg-bad">-{impactSummary.integrityHit}</strong>
                </div>
                <div className="siege-card-meta tabular-nums">
                  Landmarks dry: <strong className="hg-ok">{impactSummary.landmarksDry}/{landmarkIndices.length}</strong>
                  {impactSummary.breach && (
                    <>
                      {' '}
                      · Worst breach: ({impactSummary.breach.row},{impactSummary.breach.col}) -$
                      {Math.round(impactSummary.breach.loss).toLocaleString()}
                    </>
                  )}
                </div>
              </>
            )}
        </div>

        {/* Top-Right Hover Tile Spec Card */}
        {hoverCell && hoverDetails && (
          <div className="siege-overlay-card top-right tabular-nums">
            <div className="vp-title">
              Tile ({hoverCell.row}, {hoverCell.col}) · {hoverDetails.surf}
            </div>
            <div className="siege-card-sub">
              Elev: {hoverDetails.elev.toFixed(2)} m
              {hoverDetails.placed && ` · ${hoverDetails.placed.toUpperCase()}`}
              {hoverDetails.building &&
                ` · ${hoverDetails.isLandmark ? 'Landmark' : 'House'} ($${hoverDetails.building.value.toLocaleString()})`}
            </div>
            {phase === 'BUILD' && (
              <div className="siege-card-meta" style={{ color: '#d7e2f4' }}>
                {hoverDetails.hint}
              </div>
            )}
            {(phase === 'IMPACT' || phase === 'DRAFT') && (
              <div className="siege-card-meta">
                Water depth: <strong>{hoverDetails.depthM.toFixed(2)} m</strong>
                {hoverDetails.building &&
                  ` · Loss: $${Math.round(hoverDetails.houseLoss).toLocaleString()}`}
              </div>
            )}
          </div>
        )}

        {/* Collapsible Bottom Tactical Dock */}
        {(phase === 'BUILD' || phase === 'RECON' || phase === 'IMPACT') && (
          <div className={`diorama-dock-wrapper ${dockOpen ? 'open' : 'collapsed'}`}>
            <button
              type="button"
              className="dock-collapse-handle"
              onClick={() => setDockOpen((v) => !v)}
            >
              {dockOpen ? '▾ Hide Tactical Dock' : '▴ Show Tactical Dock'}
            </button>

            <div className="diorama-dock-body">
              {phase === 'BUILD' && (
                <>
                  <div className="siege-tools-row">
                    <button
                      type="button"
                      className={`hg-btn compact siege-tool-btn ${activeTool === 'barrier' ? 'selected' : ''}`}
                      onClick={() => {
                        setLastBuildTool('barrier');
                        setActiveTool('barrier');
                      }}
                    >
                      <PixelSpriteBadge kind="barrier" size={20} />
                      <span>1 Barrier</span>
                      <span className="hg-accent tabular-nums">${(toolCosts.barrier / 1000).toFixed(0)}k</span>
                      <span className="hg-dim tabular-nums">({getEffectiveSpec('barrier', modifiers)}m)</span>
                    </button>

                    <button
                      type="button"
                      className={`hg-btn compact siege-tool-btn ${activeTool === 'drain' ? 'selected' : ''}`}
                      onClick={() => {
                        setLastBuildTool('drain');
                        setActiveTool('drain');
                      }}
                    >
                      <PixelSpriteBadge kind="drain" size={20} animate />
                      <span>2 Drain</span>
                      <span className="hg-accent tabular-nums">${(toolCosts.drain / 1000).toFixed(0)}k</span>
                      <span className="hg-dim tabular-nums">({getEffectiveSpec('drain', modifiers)}m³/s)</span>
                    </button>

                    <button
                      type="button"
                      className={`hg-btn compact siege-tool-btn ${activeTool === 'pond' ? 'selected' : ''}`}
                      onClick={() => {
                        setLastBuildTool('pond');
                        setActiveTool('pond');
                      }}
                    >
                      <PixelSpriteBadge kind="pond" size={20} animate />
                      <span>3 Pond</span>
                      <span className="hg-accent tabular-nums">${(toolCosts.pond / 1000).toFixed(0)}k</span>
                      <span className="hg-dim tabular-nums">(-{getEffectiveSpec('pond', modifiers)}m)</span>
                    </button>

                    <button
                      type="button"
                      className={`hg-btn compact siege-tool-btn ${activeTool === 'erase' ? 'selected' : ''}`}
                      onClick={() => {
                        setLastBuildTool('erase');
                        setActiveTool('erase');
                      }}
                    >
                      <span>4 Erase</span>
                    </button>

                    <button
                      type="button"
                      className="hg-btn compact"
                      disabled={suggestedPlans.length === 0}
                      onClick={handleAutoBuildHints}
                      title="Automatically place suggested barriers, drains, and ponds around high-risk houses"
                    >
                      Auto-Build Hints ({suggestedPlans.length})
                    </button>

                    <button
                      type="button"
                      className="hg-btn compact"
                      disabled={undoStack.length === 0}
                      onClick={handleUndo}
                    >
                      Undo
                    </button>

                    <button
                      type="button"
                      className="hg-btn compact"
                      disabled={Object.keys(defences).length === 0}
                      onClick={handleClearDefences}
                    >
                      Clear
                    </button>

                    <button
                      type="button"
                      className="hg-btn compact siege-launch-btn"
                      onClick={launchWaveRecon}
                    >
                      Brace for Storm ({currentWave.psoBudget} probes)
                    </button>
                  </div>
                  <div className="siege-hint-line">
                    Left-drag paints · Right-drag orbits · Right-click erases · Flood Risk (R) &amp; Hints (G) update live as you build
                  </div>
                </>
              )}

              {phase === 'RECON' && (
                <div className="siege-recon-row">
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <div className="hg-bar-track">
                      <div
                        className="hg-bar-fill"
                        style={{
                          width: `${Math.min(100, ((swarmProgress?.evals ?? 0) / currentWave.psoBudget) * 100)}%`,
                          background: '#eb4628',
                        }}
                      />
                    </div>
                  </div>
                  <span className="tabular-nums" style={{ fontSize: 12 }}>
                    Swarm probes hunting weakest perimeter gap... ({swarmProgress?.evals ?? 0} /{' '}
                    {currentWave.psoBudget})
                  </span>
                  <button type="button" className="hg-btn compact" onClick={cancelRecon}>
                    Cancel
                  </button>
                </div>
              )}

              {phase === 'IMPACT' && evalResult && (
                <>
                  <div className="dock-row-controls">
                    <div className="dock-group">
                      <button
                        type="button"
                        className="hg-btn compact"
                        onClick={() => {
                          if (frameIdx >= evalResult.nFrames - 1) {
                            setFrameIdx(0);
                            setPlaying(true);
                            setPlaybackDone(false);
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
                          setFrameIdx(0);
                          setPlaying(true);
                          setPlaybackDone(false);
                        }}
                      >
                        Restart
                      </button>
                      {([1, 2, 4] as const).map((sp) => (
                        <button
                          key={sp}
                          type="button"
                          className={`hg-btn compact ${speedMult === sp ? 'selected' : ''}`}
                          onClick={() => setSpeedMult(sp)}
                        >
                          {sp}x
                        </button>
                      ))}
                    </div>

                    <div className="dock-group">
                      <button
                        type="button"
                        className={`hg-btn compact ${showWater ? 'selected' : ''}`}
                        onClick={() => setShowWater((v) => !v)}
                      >
                        Water
                      </button>
                      <button
                        type="button"
                        className={`hg-btn compact ${showMaxExtent ? 'selected' : ''}`}
                        onClick={() => setShowMaxExtent((v) => !v)}
                      >
                        Max Depth
                      </button>
                    </div>

                    <div className="dock-time-readout tabular-nums">
                      <span>t = {(timeS / 60).toFixed(1)} min</span>
                      {!playbackDone ? (
                        <button
                          type="button"
                          className="hg-btn compact"
                          onClick={() => {
                            setFrameIdx(evalResult.nFrames - 1);
                            setPlaying(false);
                            setPlaybackDone(true);
                          }}
                        >
                          Skip to Outcome
                        </button>
                      ) : (
                        <>
                          {evalWorld && (
                            <button
                              type="button"
                              className="hg-btn compact"
                              onClick={() =>
                                onCompare3D(
                                  evalWorld,
                                  evalResult,
                                  `Siege Wave ${currentWave.wave}: ${currentWave.title}`,
                                  bestGenes
                                )
                              }
                            >
                              3D A/B Compare
                            </button>
                          )}
                          <button
                            type="button"
                            className="hg-btn compact siege-launch-btn"
                            onClick={finishImpactPhase}
                          >
                            {impactSummary && impactSummary.nextIntegrity <= 0
                              ? 'Defeat Summary'
                              : waveIdx + 1 >= SIEGE_WAVES.length
                                ? 'Claim Victory'
                                : 'Claim Salvage & Draft →'}
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="dock-scrubber-row">
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, evalResult.nFrames - 1)}
                      value={frameIdx}
                      onChange={(e) => {
                        const f = Number(e.target.value);
                        setFrameIdx(f);
                        setPlaying(false);
                        if (f >= evalResult.nFrames - 1) setPlaybackDone(true);
                      }}
                      className="dock-range-input"
                    />
                  </div>

                  <div className="siege-impact-dock-bottom">
                    <div className="dock-card">
                      <div className="dock-card-title">
                        <span>Storm Intensity (12 × 5 min)</span>
                        <span className="hg-dim tabular-nums">
                          {blockIdx !== null ? `Blk ${blockIdx + 1}` : 'Drain-out'}
                        </span>
                      </div>
                      <RainBars
                        values={stormBlockMeans}
                        highlight={blockIdx}
                        vmax={Math.max(P.storm_peak_mmh, ...stormBlockMeans, 1)}
                        width={260}
                        height={46}
                      />
                    </div>

                    <div className="dock-card">
                      <div className="dock-card-title">
                        <span>Stepped Depth Tiers</span>
                        <span className="hg-dim">Hidden &lt; 0.02 m</span>
                      </div>
                      <div className="legend-tiers-grid">
                        {WATER_CONTOUR_TIERS.map((t, i) => {
                          const active =
                            hoverDetails &&
                            hoverDetails.depthM >= t.min &&
                            hoverDetails.depthM < t.max;
                          const hoveredTier =
                            hoverDetails && waterTierForDepth(hoverDetails.depthM);
                          const isMatch = Boolean(active || hoveredTier?.label === t.label);
                          return (
                            <div
                              key={t.label}
                              className="legend-tier-row"
                              style={isMatch ? { color: '#f0be5a', fontWeight: 600 } : undefined}
                            >
                              <span
                                className="legend-swatch"
                                style={{ backgroundColor: t.color }}
                              >
                                {i + 1}
                              </span>
                              <span className="tabular-nums">{t.label}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Roguelite 3-Card Engineering Draft Modal */}
        {phase === 'DRAFT' && impactSummary && (
          <div className="siege-modal-backdrop">
            <div className="siege-modal-panel">
              <div className="siege-modal-header">
                <div>
                  <h2 style={{ margin: 0, color: 'var(--accent)', fontSize: 20 }}>
                    Wave {currentWave.wave} Survived · Engineering Draft
                  </h2>
                  <p className="hg-dim" style={{ margin: '4px 0 0 0', fontSize: 13 }}>
                    Base salvage +${currentWave.baseSalvage.toLocaleString()} · Landmark bonus +$
                    {(impactSummary.landmarksDry * 50_000).toLocaleString()} (
                    {impactSummary.landmarksDry}/{landmarkIndices.length} dry)
                  </p>
                </div>
                <div className="tabular-nums" style={{ fontSize: 14 }}>
                  Funds: <strong className="hg-ok">${funds.toLocaleString()}</strong>
                </div>
              </div>

              <div className="siege-draft-grid">
                {draftChoices.map((card) => (
                  <button
                    key={card.id}
                    type="button"
                    className="siege-draft-card"
                    onClick={() => pickDraftCard(card)}
                  >
                    <div className="siege-draft-card-top">
                      <PixelSpriteBadge kind={card.icon} size={32} animate />
                      <span className="siege-draft-tag">{card.tag}</span>
                    </div>
                    <div className="siege-draft-title">{card.title}</div>
                    <div className="siege-draft-delta">{card.statDelta}</div>
                    <div className="siege-draft-desc">{card.description}</div>
                    <div className="siege-draft-cta">Select Upgrade →</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Victory / Defeat Summary Modal */}
        {(phase === 'VICTORY' || phase === 'DEFEAT') && (
          <div className="siege-modal-backdrop">
            <div className="siege-modal-panel">
              <h2
                style={{
                  margin: 0,
                  fontSize: 24,
                  color: phase === 'VICTORY' ? 'var(--ok)' : 'var(--bad)',
                }}
              >
                {phase === 'VICTORY'
                  ? 'Settlement Held · Siege Victory'
                  : `District Overwhelmed on Wave ${currentWave.wave}`}
              </h2>
              <p style={{ margin: '6px 0 12px 0', fontSize: 13 }}>
                {phase === 'VICTORY'
                  ? `You weathered all 5 escalating PSO swarm storms on ${mapName} with ${integrity}/${MAX_INTEGRITY} Integrity remaining.`
                  : `Town Integrity hit 0 during ${currentWave.title}. Adjust wall lines or drainage pockets and try again.`}
              </p>

              <table className="attempts-table tabular-nums">
                <thead>
                  <tr>
                    <th>Wave</th>
                    <th>Swarm Loss</th>
                    <th>Loss %</th>
                    <th>Integrity</th>
                    <th>Landmarks Dry</th>
                    <th>Drafted</th>
                  </tr>
                </thead>
                <tbody>
                  {waveLog.map((row) => (
                    <tr key={row.wave}>
                      <td>
                        {row.wave}. {row.title}
                      </td>
                      <td>${Math.round(row.damage).toLocaleString()}</td>
                      <td>{row.lossPct.toFixed(1)}%</td>
                      <td className="hg-bad">-{row.integrityHit}</td>
                      <td>
                        {row.landmarksDry}/{landmarkIndices.length}
                      </td>
                      <td className="hg-dim">{row.pickedCardTitle ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div style={{ display: 'flex', gap: 10, marginTop: 16, flexWrap: 'wrap' }}>
                <button type="button" className="hg-btn centered" onClick={resetRun}>
                  Play Again
                </button>
                {evalWorld && evalResult && (
                  <button
                    type="button"
                    className="hg-btn centered"
                    onClick={() =>
                      onCompare3D(
                        evalWorld,
                        evalResult,
                        `Siege Wave ${currentWave.wave}: ${currentWave.title}`,
                        bestGenes
                      )
                    }
                  >
                    3D A/B Compare
                  </button>
                )}
                <button type="button" className="hg-btn centered" onClick={onMapSelect}>
                  Change Map
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
