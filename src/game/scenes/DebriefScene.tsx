import { useEffect, useMemo } from 'react';
import { P } from '../../engine/params';
import { blockMeans, NB } from '../../engine/rain';
import type { World } from '../../engine/world';
import { runEvaluate, type SerializedEvaluation } from '../../worker/client';
import { DebriefMinimap, FootprintThumb, RainBars } from '../components/Charts';
import type { Session } from '../state';

interface DebriefSceneProps {
  session: Session;
  ev: SerializedEvaluation;
  world: World;
  label: string;
  genes: number[] | null;
  uniformCache: Record<string, number>;
  onCacheUniform: (key: string, val: number) => void;
  onReplay: () => void;
  onRedesign: () => void;
  onLibrary: () => void;
  onMapSelect: () => void;
  onCompare3D: () => void;
}

export function DebriefScene({
  session,
  ev,
  world,
  uniformCache,
  onCacheUniform,
  onReplay,
  onRedesign,
  onLibrary,
  onMapSelect,
  onCompare3D,
}: DebriefSceneProps) {
  const { nx, ny } = world.grid;
  const cacheKey = `${session.mapName}::${session.signature()}`;
  const ordinary = uniformCache[cacheKey];

  useEffect(() => {
    if (ordinary !== undefined) return;
    const job = runEvaluate(world.raw, null, false);
    let alive = true;
    job.promise
      .then((res) => {
        if (alive) onCacheUniform(cacheKey, res.damage);
      })
      .catch(() => {});
    return () => {
      alive = false;
      job.cancel();
    };
  }, [ordinary, world.raw, cacheKey, onCacheUniform]);

  const totalValue = useMemo(
    () => world.buildings.reduce((acc, b) => acc + b.value, 0),
    [world.buildings]
  );
  const share = totalValue > 0 ? ev.damage / totalValue : 0;
  const blockMm = useMemo(() => blockMeans(ev.rain, NB, ny, nx), [ev.rain, ny, nx]);
  const worst5 = useMemo(() => {
    return ev.perBuilding
      .map((loss, idx) => ({ loss, idx }))
      .sort((a, b) => b.loss - a.loss)
      .slice(0, 5)
      .map((x) => x.idx);
  }, [ev.perBuilding]);

  return (
    <div className="debrief-screen">
      <div className="debrief-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div>Total loss {Math.round(ev.damage).toLocaleString()}</div>
            <div>{(100 * share).toFixed(1)}% of settlement value</div>
            <div>
              Houses affected {ev.affected} / {world.buildings.length}
            </div>
            <div className="hg-accent">
              Ordinary rain: {ordinary === undefined ? 'computing...' : Math.round(ordinary).toLocaleString()},
              worst storm found: {Math.round(ev.damage).toLocaleString()}
            </div>
          </div>

          <div style={{ marginTop: 12 }}>
            <div className="hg-dim" style={{ marginBottom: 6 }}>
              Storm card: rain per 5-min block (mm/h)
            </div>
            <RainBars values={blockMm} highlight={null} vmax={P.storm_peak_mmh} width={400} height={100} />
          </div>

          <div style={{ display: 'flex', gap: 20, alignItems: 'center', marginTop: 8 }}>
            <FootprintThumb rain={ev.rain} nb={NB} nx={nx} ny={ny} size={160} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="hg-dim">Rain footprint (total)</div>
              <div>Storm total {Math.round(ev.damage).toLocaleString()}</div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div>
            <div className="hg-dim" style={{ marginBottom: 6 }}>
              Map: five worst houses outlined
            </div>
            <DebriefMinimap
              world={world}
              buildings={world.buildings}
              worstIndices={worst5}
              size={340}
            />
          </div>

          <div>
            <div className="hg-dim" style={{ marginBottom: 4 }}>
              Attempts
            </div>
            <table className="attempts-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Spent</th>
                  <th>Defences</th>
                  <th>Worst loss</th>
                  <th>Ordinary</th>
                </tr>
              </thead>
              <tbody>
                {session.attempts.slice(-8).map((a) => {
                  const ordv = uniformCache[`${session.mapName}::${a.sig}`];
                  return (
                    <tr key={a.attempt}>
                      <td>{a.attempt}</td>
                      <td>{a.spent.toLocaleString()}</td>
                      <td>{a.defences}</td>
                      <td>{Math.round(a.worst).toLocaleString()}</td>
                      <td>{ordv === undefined ? '-' : Math.round(ordv).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="debrief-actions">
        <button type="button" className="hg-btn centered" style={{ width: 170 }} onClick={onReplay}>
          Replay
        </button>
        <button type="button" className="hg-btn centered" style={{ width: 170 }} onClick={onCompare3D}>
          3D A/B Compare
        </button>
        <button type="button" className="hg-btn centered" style={{ width: 170 }} onClick={onRedesign}>
          Redesign defences
        </button>
        <button type="button" className="hg-btn centered" style={{ width: 170 }} onClick={onLibrary}>
          Storm library
        </button>
        <button type="button" className="hg-btn centered" style={{ width: 170 }} onClick={onMapSelect}>
          Map select
        </button>
      </div>
    </div>
  );
}
