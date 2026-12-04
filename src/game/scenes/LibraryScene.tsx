import { useEffect, useMemo, useRef, useState } from 'react';
import type { World } from '../../engine/world';
import { runEvaluate, runTestAll, type SerializedEvaluation } from '../../worker/client';
import type { Session } from '../state';

interface LibrarySceneProps {
  session: Session;
  onReplayStorm: (ev: SerializedEvaluation, world: World, label: string, genes: number[]) => void;
  onBack: () => void;
  onSay: (msg: string) => void;
  onRefresh: () => void;
}

export function LibraryScene({
  session,
  onReplayStorm,
  onBack,
  onSay,
  onRefresh,
}: LibrarySceneProps) {
  const [working, setWorking] = useState(false);
  const jobRef = useRef<{ cancel: () => void } | null>(null);
  const world = useMemo(() => session.toWorld(true), [session]);

  useEffect(() => {
    return () => {
      jobRef.current?.cancel();
    };
  }, []);

  const handleReplay = (idx: number) => {
    if (working) return;
    const entry = session.stormLibrary[idx];
    setWorking(true);
    const job = runEvaluate(world.raw, entry.genes, true);
    jobRef.current = job;
    job.promise
      .then((ev) => {
        setWorking(false);
        onReplayStorm(ev, world, `Storm ${entry.id}`, entry.genes);
      })
      .catch((err) => {
        setWorking(false);
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          onSay('Storm replay failed');
        }
      });
  };

  const handleTestAll = () => {
    if (working || session.stormLibrary.length === 0) return;
    setWorking(true);
    const job = runTestAll(
      world.raw,
      session.stormLibrary.map((e) => e.genes)
    );
    jobRef.current = job;
    job.promise
      .then((losses) => {
        setWorking(false);
        session.stormLibrary.forEach((entry, idx) => {
          entry.now = losses[idx];
        });
        onSay('Tested all storms against current defences');
        onRefresh();
      })
      .catch((err) => {
        setWorking(false);
        if (!(err instanceof DOMException && err.name === 'AbortError')) {
          onSay('Storm test failed');
        }
      });
  };

  const storms = session.stormLibrary;

  return (
    <div className="library-screen">
      <div>
        <div
          className="hg-dim"
          style={{
            display: 'grid',
            gridTemplateColumns: '120px 150px 100px 1fr',
            gap: 12,
            width: 780,
            maxWidth: '100%',
            padding: '0 12px',
          }}
        >
          <span>Storm</span>
          <span>found loss</span>
          <span>attempt</span>
          <span>now (current defences)</span>
        </div>

        {storms.length === 0 ? (
          <div style={{ marginTop: 14 }}>No storms yet. Run a challenge from defend.</div>
        ) : (
          <div className="library-list">
            {storms.slice(0, 20).map((e, idx) => (
              <button
                key={e.id}
                type="button"
                className="hg-btn library-row-btn"
                disabled={working}
                onClick={() => handleReplay(idx)}
              >
                <span>Storm {e.id}</span>
                <span>{Math.round(e.foundDamage).toLocaleString()}</span>
                <span>{e.attempt}</span>
                <span>{e.now === undefined ? '-' : Math.round(e.now).toLocaleString()}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {working && <div className="hg-accent">Working...</div>}
        <div style={{ display: 'flex', gap: 16 }}>
          <button
            type="button"
            className="hg-btn centered"
            style={{ width: 320 }}
            disabled={storms.length === 0 || working}
            onClick={handleTestAll}
          >
            Test all against current defences
          </button>
          <button type="button" className="hg-btn centered" style={{ width: 160 }} onClick={onBack}>
            Back
          </button>
        </div>
      </div>
    </div>
  );
}
