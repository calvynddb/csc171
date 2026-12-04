import { useCallback, useEffect, useRef, useState } from 'react';
import { COST, P } from '../../engine/params';
import type { DefenceKind, World } from '../../engine/world';
import { scoringSet } from '../../search/library';
import { runEvaluate, runScoreTown, type SerializedEvaluation } from '../../worker/client';
import { ProgressBar } from '../components/Charts';
import { MapCanvas, type HoverInfo } from '../components/MapCanvas';
import { PixelSpriteBadge } from '../components/PixelSpriteBadge';
import { computeStars, type MapName, type Session } from '../state';

const TOOLS: Array<DefenceKind | 'erase'> = ['barrier', 'drain', 'pond', 'erase'];
const LEVELS = [140, 420, 1120];

interface DefendSceneProps {
  session: Session;
  onStartChallenge: (budget: number) => void;
  onStartReplay: (ev: SerializedEvaluation, world: World, label: string, genes: number[] | null) => void;
  onCacheUniform: (key: string, val: number) => void;
  onEarnStars: (mapName: MapName, stars: number) => void;
  onSay: (msg: string) => void;
  onRefresh: () => void;
  onMapSelect: () => void;
}

export function DefendScene({
  session,
  onStartChallenge,
  onStartReplay,
  onCacheUniform,
  onEarnStars,
  onSay,
  onRefresh,
  onMapSelect,
}: DefendSceneProps) {
  const [tool, setTool] = useState(0);
  const [choosing, setChoosing] = useState(false);
  const [jobKind, setJobKind] = useState<'preview' | 'retry' | 'score' | null>(null);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const activeJobRef = useRef<{ cancel: () => void } | null>(null);

  useEffect(() => {
    return () => {
      activeJobRef.current?.cancel();
    };
  }, []);

  const handleUndo = useCallback(() => {
    if (!session.undo()) {
      onSay('Nothing to undo');
    } else {
      onRefresh();
    }
  }, [session, onSay, onRefresh]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
      } else if (e.key === '1' || e.key === '2' || e.key === '3' || e.key === '4') {
        setTool(Number(e.key) - 1);
      } else if (e.key === 'F5') {
        e.preventDefault();
        onSay(`Saved ${session.save()}`);
      } else if (e.key === 'F9') {
        e.preventDefault();
        onSay(session.load() ? 'Layout loaded' : 'No saved layout for this map');
        onRefresh();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleUndo, session, onSay, onRefresh]);

  const handlePreview = () => {
    if (jobKind !== null) return;
    const world = session.toWorld(true);
    const key = `${session.mapName}::${session.signature()}`;
    setJobKind('preview');
    onSay('Simulating ordinary rain...');
    const job = runEvaluate(world.raw, null, true);
    activeJobRef.current = job;
    job.promise
      .then((ev) => {
        activeJobRef.current = null;
        setJobKind(null);
        onCacheUniform(key, ev.damage);
        onStartReplay(ev, world, 'Ordinary rain', null);
      })
      .catch((err) => {
        activeJobRef.current = null;
        setJobKind(null);
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          onSay('Simulation failed');
        }
      });
  };

  const handleRetry = () => {
    if (jobKind !== null || !session.last) return;
    const world = session.toWorld(true);
    const genes = session.last.genes;
    const oldDepth = session.last.depthByCell;
    setJobKind('retry');
    const job = runEvaluate(world.raw, genes, true);
    activeJobRef.current = job;
    job.promise
      .then((ev) => {
        activeJobRef.current = null;
        setJobKind(null);
        const thr = P.flood_depth_m;
        const newDepth: Record<string, number> = {};
        world.buildings.forEach((b, k) => {
          newDepth[`${b.row},${b.col}`] = ev.depth[k];
        });
        let saved = 0;
        let flooded = 0;
        for (const [cell, dNew] of Object.entries(newDepth)) {
          if (cell in oldDepth) {
            const dOld = oldDepth[cell];
            if (dOld > thr && dNew <= thr) saved += 1;
            if (dOld <= thr && dNew > thr) flooded += 1;
          }
        }
        session.last = { genes, depthByCell: newDepth };
        onStartReplay(
          ev,
          world,
          `Retry vs last run: ${saved} newly saved, ${flooded} newly flooded`,
          genes
        );
      })
      .catch((err) => {
        activeJobRef.current = null;
        setJobKind(null);
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          onSay('Retry simulation failed');
        }
      });
  };

  const handleScore = () => {
    if (jobKind !== null || session.buildings.length === 0) return;
    const defendedRaw = session.toRawMap(true);
    const undefendedRaw = session.toRawMap(false);
    const sig = session.signature();
    setJobKind('score');
    const job = runScoreTown(defendedRaw, undefendedRaw, scoringSet());
    activeJobRef.current = job;
    job.promise
      .then(({ defended, undefended }) => {
        activeJobRef.current = null;
        setJobKind(null);
        const d = Math.max(...defended);
        const u = Math.max(...undefended);
        const n = computeStars(d, u);
        session.scored = { sig, defended: d, undefended: u, stars: n };
        if (session.sandbox) {
          onSay('Scored. Sandbox earns no stars.');
        } else if (sig !== session.signature()) {
          onSay('Layout changed during scoring: no stars');
        } else {
          onEarnStars(session.mapName, n);
          onSay(`Scored: ${n} stars`);
        }
        onRefresh();
      })
      .catch((err) => {
        activeJobRef.current = null;
        setJobKind(null);
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          onSay('Scoring failed');
        }
      });
  };

  const paintCell = (row: number, col: number, erase: boolean, notify: boolean) => {
    if (erase) {
      if (session.erase(row, col)) onRefresh();
      return;
    }
    const activeTool = TOOLS[tool];
    if (activeTool === 'erase') {
      if (session.erase(row, col)) onRefresh();
      return;
    }
    const res = session.place(activeTool, row, col);
    if (res.ok) {
      onRefresh();
    } else if (res.msg && notify) {
      onSay(res.msg);
    }
  };

  let cursorOk = true;
  let hoverMsg = '';
  if (hover) {
    const activeTool = TOOLS[tool];
    if (activeTool === 'erase') {
      const key = `${hover.row},${hover.col}`;
      cursorOk = key in session.defences;
      hoverMsg = cursorOk ? '' : 'Nothing to erase';
    } else {
      const res = session.canPlace(activeTool, hover.row, hover.col);
      cursorOk = res.ok;
      hoverMsg = res.msg;
    }
  }

  const idle = jobKind === null;
  const sc = session.scored;
  const currentSig = session.signature();
  const hoverIdx = hover ? hover.row * session.base.grid.nx + hover.col : -1;

  return (
    <div className="scene-main-split">
      <div className="map-column">
        <MapCanvas
          world={session.base}
          buildings={session.buildings}
          defences={session.defences}
          animateIdle
          hoverCell={hover ? { row: hover.row, col: hover.col } : null}
          cursorOk={cursorOk}
          onCellHover={setHover}
          onCellDown={(row, col, button) => {
            paintCell(row, col, button === 2 || tool === 3, true);
          }}
          onCellDrag={(row, col, buttons) => {
            paintCell(row, col, (buttons & 2) !== 0 || tool === 3, false);
          }}
        />
      </div>

      <div className="sidebar-column" style={{ gap: 8 }}>
        <div style={{ width: 320 }}>
          <div style={{ marginBottom: 4 }}>Spent / budget</div>
          <ProgressBar frac={session.spent() / session.base.budget} />
        </div>

        <div className="hg-dim" style={{ marginTop: 4 }}>
          Tools (1-4)
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: 320 }}>
          {TOOLS.map((name, idx) => (
            <button
              key={name}
              type="button"
              className={`hg-btn ${tool === idx ? 'selected' : ''}`}
              onClick={() => setTool(idx)}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                <PixelSpriteBadge kind={name} size={22} />
                <span>
                  {idx + 1} &nbsp;{name}
                </span>
              </span>
              {name !== 'erase' && <span className="tabular-nums">{COST[name].toLocaleString()}</span>}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: 320, marginTop: 8 }}>
          <button
            type="button"
            className="hg-btn"
            disabled={!idle || session.last === null}
            onClick={handleRetry}
          >
            Retry same storm
          </button>
          <button
            type="button"
            className="hg-btn"
            disabled={!idle}
            onClick={() => setChoosing((c) => !c)}
          >
            Challenge settlement
          </button>

          {choosing && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingLeft: 10 }}>
              {LEVELS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className="hg-btn"
                  onClick={() => onStartChallenge(n)}
                >
                  Search effort {n}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            className="hg-btn"
            disabled={!idle || session.buildings.length === 0}
            onClick={handleScore}
          >
            Score my town
          </button>
          <button type="button" className="hg-btn" disabled={!idle} onClick={handlePreview}>
            Preview ordinary rain
          </button>
          <button
            type="button"
            className="hg-btn"
            onClick={() => {
              session.clearDefences();
              onRefresh();
            }}
          >
            Clear defences
          </button>
          <button type="button" className="hg-btn" onClick={handleUndo}>
            Undo (Ctrl+Z)
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, width: 320, marginTop: 4 }}>
          <button
            type="button"
            className="hg-btn centered"
            style={{ flex: 1, fontSize: 12 }}
            onClick={() => onSay(`Saved ${session.save()}`)}
          >
            Save (F5)
          </button>
          <button
            type="button"
            className="hg-btn centered"
            style={{ flex: 1, fontSize: 12 }}
            onClick={() => {
              onSay(session.load() ? 'Layout loaded' : 'No saved layout for this map');
              onRefresh();
            }}
          >
            Load (F9)
          </button>
          <button
            type="button"
            className="hg-btn centered"
            style={{ flex: 1, fontSize: 12 }}
            onClick={onMapSelect}
          >
            Maps
          </button>
        </div>

        <div className="hg-dim" style={{ fontSize: 12, marginTop: 4 }}>
          Drag to paint. Right-click erases.
        </div>
        <div className="hg-dim" style={{ fontSize: 12 }}>
          Ponds {P.pond_depth_m} m deep, drains {P.drain_capacity_m3s} m3/s.
        </div>

        {sc && (
          <div className={sc.sig === currentSig ? 'hg-accent' : 'hg-dim'} style={{ fontSize: 13 }}>
            {(() => {
              const avoided =
                sc.undefended > 0
                  ? 1 - sc.defended / sc.undefended
                  : sc.defended <= 0
                    ? 1
                    : 0;
              const tail =
                sc.sig !== currentSig
                  ? 'Layout changed since scoring: no stars'
                  : session.sandbox
                    ? 'Sandbox: no stars'
                    : `${sc.stars} stars`;
              return `Score ${Math.round(sc.defended).toLocaleString()} vs undefended ${Math.round(sc.undefended).toLocaleString()}: ${(100 * avoided).toFixed(1)}% avoided. ${tail}`;
            })()}
          </div>
        )}

        {jobKind && (
          <div className="hg-accent">
            {jobKind === 'preview'
              ? 'Simulating ordinary rain...'
              : jobKind === 'retry'
                ? 'Replaying last storm...'
                : 'Scoring town: scoring set on this layout and undefended...'}
          </div>
        )}
      </div>

      {hover && (
        <div className="hg-tooltip" style={{ left: hover.clientX + 16, top: hover.clientY + 16 }}>
          <div>
            Tile {hover.row},{hover.col} {session.base.surface[hoverIdx]}
          </div>
          <div>Elevation {session.base.terrainZ[hoverIdx].toFixed(2)} m</div>
          <div>
            Funds left {(session.base.budget - session.spent()).toLocaleString()}
          </div>
          {hoverMsg && <div>{hoverMsg}</div>}
        </div>
      )}
    </div>
  );
}
