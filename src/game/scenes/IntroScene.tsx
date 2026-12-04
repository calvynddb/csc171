import { useEffect, useRef } from 'react';
import { runEvaluate, type SerializedEvaluation } from '../../worker/client';
import type { World } from '../../engine/world';
import type { Session } from '../state';
import { MapCanvas } from '../components/MapCanvas';

interface IntroSceneProps {
  session: Session;
  onComplete: (ev: SerializedEvaluation, world: World) => void;
  onSkip: () => void;
  onError: (msg: string) => void;
}

export function IntroScene({ session, onComplete, onSkip, onError }: IntroSceneProps) {
  const jobRef = useRef<{ cancel: () => void } | null>(null);

  useEffect(() => {
    const world = session.toWorld(false);
    const job = runEvaluate(world.raw, null, true);
    jobRef.current = job;
    let alive = true;

    job.promise
      .then((ev) => {
        if (!alive) return;
        onComplete(ev, world);
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        onError('Intro simulation failed');
        onSkip();
      });

    return () => {
      alive = false;
      job.cancel();
    };
  }, [session, onComplete, onSkip, onError]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        jobRef.current?.cancel();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  return (
    <div className="scene-main-split">
      <div className="map-column">
        <MapCanvas
          world={session.base}
          buildings={session.buildings}
          defences={{}}
        />
      </div>
      <div className="sidebar-column">
        <div>Undefended preset town under ordinary rain.</div>
        <div className="hg-dim">Simulating. The replay starts when ready.</div>
        <div style={{ marginTop: 24, width: 300 }}>
          <button
            type="button"
            className="hg-btn"
            onClick={() => {
              jobRef.current?.cancel();
              onSkip();
            }}
          >
            Skip intro (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
