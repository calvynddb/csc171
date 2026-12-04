import { useCallback, useEffect, useRef, useState } from 'react';
import { fromDict, type RawMap, type World } from './engine/world';
import { runEvaluate, type SerializedEvaluation } from './worker/client';
import { buildReplayBundleFromEvaluations, buildSampleDefendedRawMap } from './replay/fromEvaluation';
import type { ReplayBundle } from './replay/schema';
import { Session, type MapName } from './game/state';
import { TitleScene } from './game/scenes/TitleScene';
import { MapSelectScene } from './game/scenes/MapSelectScene';
import { SettleScene } from './game/scenes/SettleScene';
import { IntroScene } from './game/scenes/IntroScene';
import { DefendScene } from './game/scenes/DefendScene';
import { ChallengeScene } from './game/scenes/ChallengeScene';
import { ReplayScene } from './game/scenes/ReplayScene';
import { DebriefScene } from './game/scenes/DebriefScene';
import { LibraryScene } from './game/scenes/LibraryScene';
import { DioramaCompareScene } from './game/scenes/DioramaCompareScene';
import { SwarmSiegeScene } from './game/scenes/SwarmSiegeScene';

type SceneState =
  | { kind: 'title' }
  | { kind: 'mapSelect' }
  | { kind: 'siege'; mapName: MapName }
  | { kind: 'settle' }
  | { kind: 'intro' }
  | { kind: 'defend' }
  | { kind: 'challenge'; budget: number }
  | {
      kind: 'replay';
      ev: SerializedEvaluation;
      world: World;
      label: string;
      genes: number[] | null;
      intro: boolean;
    }
  | {
      kind: 'debrief';
      ev: SerializedEvaluation;
      world: World;
      label: string;
      genes: number[] | null;
    }
  | { kind: 'library'; backTo: Extract<SceneState, { kind: 'debrief' }> | null }
  | {
      kind: 'diorama';
      bundle: ReplayBundle | null;
      returnTo: 'title' | 'mapSelect' | 'replay' | 'debrief' | 'siege';
      returnScene: SceneState;
      backLabel: string;
    };

const HELP_LINES: Record<SceneState['kind'], string[]> = {
  title: [
    'Play Swarm Siege (3D): fortify the 3D diorama across 5 escalating PSO waves.',
    '3D Diorama A/B Compare: inspect Schema v1 or built-in flood replays in 3D.',
    'Classic 2D Mode & Sandbox: original 2D map builder.',
  ],
  mapSelect: [
    'Swarm Siege (3D): 5-wave roguelite flood defence directly inside the 3D diorama.',
    '2D Classic / Sandbox: classic 2D defence and free settlement placement.',
    'Esc returns to the title.',
  ],
  siege: [
    '1-4 select barrier, drain, pond, or erase. Left-drag paints tiles, right-drag orbits.',
    'R toggles Flood Risk zones, G toggles Blueprint Hints, or click Auto-Build Hints to start.',
    'Right-click quick-erases a tile. Scroll zooms. V toggles Orbit/Paint. T toggles Top-Down.',
    'Keep golden-crown Civic Landmarks dry (< 0.02 m) for +$50k bonus salvage per wave.',
  ],
  settle: [
    'Left click: place a house. Right click: remove one.',
    "Preset: the map's own houses.",
    'Lock settlement: go to defend (needs 20 houses or the preset).',
    'F5 save layout, F9 load layout.',
  ],
  intro: ['Skip intro (Esc): go straight to defend.', 'Undefended preset town under ordinary rain.'],
  defend: [
    '1-4 or buttons: barrier, drain, pond, erase. Drag to paint, right click erases.',
    'Ctrl+Z undo. Clear defences removes all.',
    'Retry same storm: replay the last storm on this layout.',
    'Challenge settlement: PSO search for the worst storm.',
    'Score my town: the only way to earn stars (not in Sandbox).',
    'Preview ordinary rain: uniform storm replay.',
    'F5 save layout, F9 load layout.',
  ],
  challenge: [
    'Search runs in the background. Cancel (Esc) returns to defend.',
    'When the search ends, all saved storms are re-run here and the worst is replayed.',
  ],
  replay: [
    'Space play/pause, Up/Down speed, Left/Right step, R restart.',
    'D depth, M max depth, F rain footprint.',
    'Timeline: click or drag. Click a house to pin its tile info.',
    '3D A/B Compare: inspect side-by-side in 3D.',
  ],
  debrief: [
    'Replay: watch the worst storm again.',
    '3D A/B Compare: view Layout A vs Layout B in 3D.',
    'Redesign defences: back to defend.',
    'Storm library: every storm found this session.',
    'Map select: choose another map.',
  ],
  library: [
    'Click a storm: replay it on the current layout.',
    'Test all: re-score every storm against the current defences.',
    'Back: return to defend.',
  ],
  diorama: [
    'Drag to orbit both viewports in sync. Scroll to zoom.',
    'T toggles smoothly between oblique isometric and top-down.',
    'Space play/pause, Left/Right step frames, R restart.',
    'Hover or click any tile or house to inspect A vs B outcomes.',
  ],
};

export function App() {
  const [scene, setScene] = useState<SceneState>({ kind: 'title' });
  const [activeSiegeMap, setActiveSiegeMap] = useState<MapName | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [, setTick] = useState(0);
  const [stars, setStars] = useState<Partial<Record<MapName, number>>>({});
  const [uniformCache, setUniformCache] = useState<Record<string, number>>({});
  const [toast, setToast] = useState<string>('');
  const [showHelp, setShowHelp] = useState(false);
  const toastTimerRef = useRef<number | null>(null);
  const compareJobRef = useRef<{ cancel: () => void } | null>(null);

  const forceRefresh = useCallback(() => setTick((t) => t + 1), []);

  const say = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast('');
      toastTimerRef.current = null;
    }, 2200);
  }, []);

  useEffect(() => {
    return () => {
      compareJobRef.current?.cancel();
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'h' && !e.ctrlKey && !e.metaKey) {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
        setShowHelp((v) => !v);
      } else if (e.key === 'Escape' && showHelp) {
        e.preventDefault();
        setShowHelp(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showHelp]);

  const startSiege = useCallback((name: MapName) => {
    setActiveSiegeMap(name);
    setScene({ kind: 'siege', mapName: name });
  }, []);

  const openMap = useCallback((name: MapName, sandbox: boolean) => {
    setActiveSiegeMap(null);
    const next = new Session(name);
    if (sandbox) {
      next.sandbox = true;
      setSession(next);
      setScene({ kind: 'settle' });
    } else {
      next.usePreset();
      next.locked = true;
      setSession(next);
      setScene({ kind: 'intro' });
    }
  }, []);

  const cacheUniform = useCallback((key: string, val: number) => {
    setUniformCache((prev) => ({ ...prev, [key]: val }));
  }, []);

  const earnStars = useCallback((mapName: MapName, count: number) => {
    setStars((prev) => ({
      ...prev,
      [mapName]: Math.max(prev[mapName] ?? 0, count),
    }));
  }, []);

  const open3DComparisonFromEval = useCallback(
    (
      world: World,
      ev: SerializedEvaluation,
      label: string,
      genes: number[] | null,
      returnScene: SceneState,
      backLabel: string
    ) => {
      compareJobRef.current?.cancel();
      const hasDefences = Object.keys(world.defences).length > 0;
      const mapName = (session?.mapName ?? world.name) as MapName;
      const returnTo =
        returnScene.kind === 'debrief'
          ? 'debrief'
          : returnScene.kind === 'siege'
            ? 'siege'
            : 'replay';

      if (hasDefences) {
        const rawA: RawMap = {
          ...world.raw,
          barriers: [],
          drains: [],
          ponds: [],
        };
        const worldA = fromDict(rawA);
        say('Simulating undefended baseline for 3D A/B compare...');
        const job = runEvaluate(rawA, genes, true);
        compareJobRef.current = job;
        job.promise
          .then((evA) => {
            compareJobRef.current = null;
            const bundle = buildReplayBundleFromEvaluations({
              mapName: world.name,
              sourceLabel: label,
              worldA,
              evA,
              labelA: 'Undefended baseline',
              worldB: world,
              evB: ev,
              labelB: 'Player defences',
            });
            setScene({
              kind: 'diorama',
              bundle,
              returnTo,
              returnScene,
              backLabel,
            });
          })
          .catch((err) => {
            compareJobRef.current = null;
            if (!(err instanceof DOMException && err.name === 'AbortError')) {
              say('Failed to prepare 3D A/B comparison');
            }
          });
      } else {
        const rawB = buildSampleDefendedRawMap(world.raw, mapName);
        const worldB = fromDict(rawB);
        say('Simulating sample defence ring for 3D A/B compare...');
        const job = runEvaluate(rawB, genes, true);
        compareJobRef.current = job;
        job.promise
          .then((evB) => {
            compareJobRef.current = null;
            const bundle = buildReplayBundleFromEvaluations({
              mapName: world.name,
              sourceLabel: label,
              worldA: world,
              evA: ev,
              labelA: 'Undefended settlement',
              worldB,
              evB,
              labelB: 'Sample defence ring',
            });
            setScene({
              kind: 'diorama',
              bundle,
              returnTo,
              returnScene,
              backLabel,
            });
          })
          .catch((err) => {
            compareJobRef.current = null;
            if (!(err instanceof DOMException && err.name === 'AbortError')) {
              say('Failed to prepare 3D A/B comparison');
            }
          });
      }
    },
    [session, say]
  );

  let topTitle = '';
  let topInfo = '';
  if (scene.kind === 'mapSelect') {
    topTitle = 'High Ground  |  Map select';
  } else if (scene.kind === 'siege') {
    topTitle = `High Ground  |  Swarm Siege (${scene.mapName})`;
    topInfo = '5-Wave 3D Roguelite Defence';
  } else if (scene.kind === 'settle' && session) {
    topTitle = 'High Ground  |  1 Sandbox';
    topInfo = session.presetUsed
      ? `Preset: ${session.buildings.length} houses`
      : `${session.buildings.length} / 20 houses placed`;
  } else if (scene.kind === 'intro' && session) {
    topTitle = `High Ground  |  Intro: ${session.mapName}`;
  } else if (scene.kind === 'defend' && session) {
    const mode = session.sandbox ? 'Sandbox, no stars  |  ' : '';
    topTitle = 'High Ground  |  2 Defend';
    topInfo = `${mode}Budget ${session.spent().toLocaleString()} / ${session.base.budget.toLocaleString()}`;
  } else if (scene.kind === 'challenge') {
    topTitle = 'High Ground  |  3 Challenge';
    topInfo = `PSO search effort: ${scene.budget} simulations`;
  } else if (scene.kind === 'replay') {
    topTitle = `High Ground  |  4 Replay: ${scene.label}`;
    topInfo = `Storm total ${Math.round(scene.ev.damage).toLocaleString()}`;
  } else if (scene.kind === 'debrief') {
    topTitle = `High Ground  |  5 Debrief: ${scene.label}`;
    topInfo = `Storm total ${Math.round(scene.ev.damage).toLocaleString()}`;
  } else if (scene.kind === 'library' && session) {
    topTitle = 'High Ground  |  Storm library';
    topInfo = `${session.stormLibrary.length} storms`;
  } else if (scene.kind === 'diorama') {
    topTitle = 'High Ground  |  3D Diorama A/B Compare';
    topInfo = scene.bundle ? scene.bundle.sourceLabel : 'Schema v1 & Live TS Viewer';
  }

  const keepSiegeMounted =
    activeSiegeMap !== null &&
    (scene.kind === 'siege' || (scene.kind === 'diorama' && scene.returnTo === 'siege'));

  return (
    <div className="app-viewport">
      <div
        className={`game-frame ${
          scene.kind === 'diorama' || scene.kind === 'siege' ? 'wide-diorama' : ''
        }`}
      >
        {scene.kind !== 'title' && (
          <div className="top-bar">
            <div className="top-bar-title">{topTitle}</div>
            <div className="top-bar-right">
              {topInfo && <div className="top-bar-info tabular-nums">{topInfo}</div>}
              <button
                type="button"
                className="help-trigger"
                onClick={() => setShowHelp((v) => !v)}
              >
                Help (H)
              </button>
            </div>
          </div>
        )}

        <div className="scene-body">
          {scene.kind === 'title' && (
            <TitleScene
              onStartSiege={() => setScene({ kind: 'mapSelect' })}
              onStartClassic={() => setScene({ kind: 'mapSelect' })}
              onOpenDiorama={() =>
                setScene({
                  kind: 'diorama',
                  bundle: null,
                  returnTo: 'title',
                  returnScene: { kind: 'title' },
                  backLabel: 'Title',
                })
              }
            />
          )}

          {scene.kind === 'mapSelect' && (
            <MapSelectScene
              stars={stars}
              onStartSiege={startSiege}
              onOpenMap={openMap}
              onOpenDiorama={() =>
                setScene({
                  kind: 'diorama',
                  bundle: null,
                  returnTo: 'mapSelect',
                  returnScene: { kind: 'mapSelect' },
                  backLabel: 'Maps',
                })
              }
              onBack={() => {
                setActiveSiegeMap(null);
                setScene({ kind: 'title' });
              }}
            />
          )}

          {keepSiegeMounted && activeSiegeMap && (
            <div
              style={{
                display: scene.kind === 'siege' ? 'flex' : 'none',
                flex: 1,
                minWidth: 0,
                minHeight: 0,
              }}
            >
              <SwarmSiegeScene
                mapName={activeSiegeMap}
                onMapSelect={() => {
                  setActiveSiegeMap(null);
                  setScene({ kind: 'mapSelect' });
                }}
                onCompare3D={(world, ev, label, genes) =>
                  open3DComparisonFromEval(
                    world,
                    ev,
                    label,
                    genes,
                    { kind: 'siege', mapName: activeSiegeMap },
                    'Swarm Siege'
                  )
                }
                onSay={say}
              />
            </div>
          )}

          {scene.kind === 'settle' && session && (
            <SettleScene
              session={session}
              onLock={() => setScene({ kind: 'defend' })}
              onSay={say}
              onRefresh={forceRefresh}
            />
          )}

          {scene.kind === 'intro' && session && (
            <IntroScene
              session={session}
              onComplete={(ev, world) =>
                setScene({
                  kind: 'replay',
                  ev,
                  world,
                  label: 'Undefended town: ordinary rain',
                  genes: null,
                  intro: true,
                })
              }
              onSkip={() => setScene({ kind: 'defend' })}
              onError={say}
            />
          )}

          {scene.kind === 'defend' && session && (
            <DefendScene
              session={session}
              onStartChallenge={(budget) => setScene({ kind: 'challenge', budget })}
              onStartReplay={(ev, world, label, genes) =>
                setScene({ kind: 'replay', ev, world, label, genes, intro: false })
              }
              onCacheUniform={cacheUniform}
              onEarnStars={earnStars}
              onSay={say}
              onRefresh={forceRefresh}
              onMapSelect={() => setScene({ kind: 'mapSelect' })}
            />
          )}

          {scene.kind === 'challenge' && session && (
            <ChallengeScene
              session={session}
              budget={scene.budget}
              onComplete={(ev, world, genes) =>
                setScene({
                  kind: 'replay',
                  ev,
                  world,
                  label: 'Worst of saved and new storms',
                  genes,
                  intro: false,
                })
              }
              onCancel={() => setScene({ kind: 'defend' })}
              onSay={say}
            />
          )}

          {scene.kind === 'replay' && (
            <ReplayScene
              ev={scene.ev}
              world={scene.world}
              label={scene.label}
              genes={scene.genes}
              intro={scene.intro}
              onBack={() => setScene({ kind: 'defend' })}
              onDebrief={() =>
                setScene({
                  kind: 'debrief',
                  ev: scene.ev,
                  world: scene.world,
                  label: scene.label,
                  genes: scene.genes,
                })
              }
              onCompare3D={() =>
                open3DComparisonFromEval(
                  scene.world,
                  scene.ev,
                  scene.label,
                  scene.genes,
                  scene,
                  'Replay'
                )
              }
            />
          )}

          {scene.kind === 'debrief' && session && (
            <DebriefScene
              session={session}
              ev={scene.ev}
              world={scene.world}
              label={scene.label}
              genes={scene.genes}
              uniformCache={uniformCache}
              onCacheUniform={cacheUniform}
              onReplay={() =>
                setScene({
                  kind: 'replay',
                  ev: scene.ev,
                  world: scene.world,
                  label: scene.label,
                  genes: scene.genes,
                  intro: false,
                })
              }
              onCompare3D={() =>
                open3DComparisonFromEval(
                  scene.world,
                  scene.ev,
                  scene.label,
                  scene.genes,
                  scene,
                  'Debrief'
                )
              }
              onRedesign={() => setScene({ kind: 'defend' })}
              onLibrary={() => setScene({ kind: 'library', backTo: scene })}
              onMapSelect={() => setScene({ kind: 'mapSelect' })}
            />
          )}

          {scene.kind === 'library' && session && (
            <LibraryScene
              session={session}
              onReplayStorm={(ev, world, label, genes) =>
                setScene({ kind: 'replay', ev, world, label, genes, intro: false })
              }
              onBack={() => setScene(scene.backTo ?? { kind: 'defend' })}
              onSay={say}
              onRefresh={forceRefresh}
            />
          )}

          {scene.kind === 'diorama' && (
            <DioramaCompareScene
              initialBundle={scene.bundle}
              session={session}
              backLabel={scene.backLabel}
              onBack={() => setScene(scene.returnScene)}
              onSay={say}
            />
          )}
        </div>

        {toast && <div className="hg-toast">{toast}</div>}

        {showHelp && (
          <div className="hg-help-overlay">
            <h3>Help (H or Esc closes)</h3>
            {HELP_LINES[scene.kind].map((line, idx) => (
              <p key={idx}>{line}</p>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
