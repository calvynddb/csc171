import { useEffect, useRef, useState } from 'react';
import { P } from '../../engine/params';
import type { World } from '../../engine/world';
import { runChallenge, type SerializedEvaluation } from '../../worker/client';
import { ProgressBar, Sparkline } from '../components/Charts';
import { MapCanvas } from '../components/MapCanvas';
import type { Session } from '../state';

const PARTICLES = Math.trunc(P.pso_particles);

function updatesCount(evals: number): number {
  return Math.max(0, Math.ceil((evals - PARTICLES) / PARTICLES));
}

interface ChallengeSceneProps {
  session: Session;
  budget: number;
  onComplete: (ev: SerializedEvaluation, world: World, genes: number[]) => void;
  onCancel: () => void;
  onSay: (msg: string) => void;
}

export function ChallengeScene({
  session,
  budget,
  onComplete,
  onCancel,
  onSay,
}: ChallengeSceneProps) {
  const [evals, setEvals] = useState(0);
  const [best, setBest] = useState(0);
  const [history, setHistory] = useState<number[]>([]);
  const [phase, setPhase] = useState<'pso' | 'rerun'>('pso');
  const jobRef = useRef<{ cancel: () => void } | null>(null);

  const totalValue = session.settlementValue();
  const updatesTotal = updatesCount(budget);

  useEffect(() => {
    const world = session.toWorld(true);
    const seed = session.attempts.length + 1;
    const savedGenes = session.stormLibrary.map((e) => e.genes);

    const job = runChallenge(world.raw, budget, seed, savedGenes, (p) => {
      setEvals(p.evals);
      setBest(p.best);
      setHistory(p.history);
      setPhase(p.phase);
    });
    jobRef.current = job;
    let alive = true;

    job.promise
      .then((res) => {
        if (!alive) return;
        session.stormLibrary.push({
          id: session.stormLibrary.length + 1,
          genes: res.bestGenes,
          foundDamage: res.foundDamage,
          attempt: session.attempts.length + 1,
        });
        session.stormLibrary.forEach((entry, idx) => {
          if (idx < res.losses.length) {
            entry.now = res.losses[idx];
          }
        });
        const worstGenes = session.stormLibrary[res.worstIndex].genes;
        const depthByCell: Record<string, number> = {};
        world.buildings.forEach((b, k) => {
          depthByCell[`${b.row},${b.col}`] = res.worstEval.depth[k];
        });
        session.attempts.push({
          attempt: session.attempts.length + 1,
          spent: session.spent(),
          sig: session.signature(),
          defences: Object.keys(session.defences).length,
          worst: res.worstEval.damage,
        });
        session.last = {
          genes: worstGenes,
          depthByCell,
        };
        onComplete(res.worstEval, world, worstGenes);
      })
      .catch((err) => {
        if (!alive) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        onSay('Storm search failed');
        onCancel();
      });

    return () => {
      alive = false;
      job.cancel();
    };
  }, [session, budget, onComplete, onCancel, onSay]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        jobRef.current?.cancel();
        onCancel();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const pct = totalValue > 0 ? (100 * best) / totalValue : 0;

  return (
    <div className="scene-main-split">
      <div className="map-column">
        <MapCanvas
          world={session.base}
          buildings={session.buildings}
          defences={session.defences}
        />
      </div>

      <div className="sidebar-column" style={{ gap: 10 }}>
        <div>
          Simulations done {evals} / {budget}
        </div>
        <div>
          Swarm updates {updatesCount(evals)} / {updatesTotal}
        </div>
        <div>Best loss {Math.round(best).toLocaleString()}</div>
        <div className="hg-dim">&nbsp;&nbsp;{pct.toFixed(1)}% of settlement value</div>

        <div style={{ width: 300, marginTop: 6 }}>
          <div className="hg-dim" style={{ marginBottom: 4 }}>
            Search progress
          </div>
          <ProgressBar frac={evals / budget} />
        </div>

        <div style={{ marginTop: 6 }}>
          <div className="hg-dim" style={{ marginBottom: 6 }}>
            Best loss so far
          </div>
          <Sparkline values={history} width={480} height={240} />
        </div>

        {phase === 'rerun' && (
          <div className="hg-accent">
            Re-running {session.stormLibrary.length + 1} saved storms on this layout...
          </div>
        )}

        <div style={{ width: 300, marginTop: 8 }}>
          <button
            type="button"
            className="hg-btn"
            onClick={() => {
              jobRef.current?.cancel();
              onCancel();
            }}
          >
            Cancel (Esc)
          </button>
        </div>
      </div>
    </div>
  );
}
