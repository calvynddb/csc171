import type { RawMap } from '../engine/world';
import { runPsoAsync, type SearchProgress } from '../search/pso';
import type { SerializedEvaluation, WorkerRequest, WorkerResponse } from './simWorker';

export type { SerializedEvaluation };

export interface RunningJob<T> {
  promise: Promise<T>;
  cancel: () => void;
}

let nextId = 1;

function workerPoolSize(): number {
  const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  return Math.max(2, Math.min(8, cores - 1 || 2));
}

function callWorker<T>(
  worker: Worker,
  buildRequest: (id: number) => WorkerRequest
): Promise<T> {
  const id = nextId++;
  return new Promise<T>((resolve, reject) => {
    const onMessage = (ev: MessageEvent<WorkerResponse>) => {
      const msg = ev.data;
      if (msg.id !== id) return;
      cleanup();
      if (msg.type === 'error') {
        reject(new Error(msg.message));
      } else {
        resolve(msg as unknown as T);
      }
    };
    const onError = (err: ErrorEvent) => {
      cleanup();
      reject(new Error(err.message || 'Simulation worker error'));
    };
    const cleanup = () => {
      worker.removeEventListener('message', onMessage);
      worker.removeEventListener('error', onError);
    };
    worker.addEventListener('message', onMessage);
    worker.addEventListener('error', onError);
    worker.postMessage(buildRequest(id));
  });
}

async function runPoolBatch(
  workers: Worker[],
  rawMap: RawMap,
  storms: number[][],
  isCancelled: () => boolean
): Promise<number[]> {
  if (storms.length === 0) return [];
  const k = Math.min(workers.length, storms.length);
  const chunks: Array<{ start: number; items: number[][] }> = Array.from({ length: k }, () => ({
    start: 0,
    items: [],
  }));
  const base = Math.floor(storms.length / k);
  const rem = storms.length % k;
  let offset = 0;
  for (let w = 0; w < k; w++) {
    const len = base + (w < rem ? 1 : 0);
    chunks[w] = { start: offset, items: storms.slice(offset, offset + len) };
    offset += len;
  }

  const results = await Promise.all(
    chunks.map((ch, wIdx) =>
      callWorker<{ type: 'evaluateBatchResult'; damages: number[] }>(workers[wIdx], (id) => ({
        id,
        type: 'evaluateBatch',
        rawMap,
        storms: ch.items,
      }))
    )
  );
  if (isCancelled()) {
    throw new DOMException('Cancelled', 'AbortError');
  }
  const out = new Array<number>(storms.length);
  for (let w = 0; w < k; w++) {
    const d = results[w].damages;
    for (let i = 0; i < d.length; i++) {
      out[chunks[w].start + i] = d[i];
    }
  }
  return out;
}

export function runEvaluate(
  rawMap: RawMap,
  genes: number[] | null,
  record = true
): RunningJob<SerializedEvaluation> {
  const worker = new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module' });
  let cancelled = false;
  let rejectOuter: ((err: unknown) => void) | null = null;

  const promise = new Promise<SerializedEvaluation>((resolve, reject) => {
    rejectOuter = reject;
    callWorker<{ type: 'evaluateResult'; result: SerializedEvaluation }>(worker, (id) => ({
      id,
      type: 'evaluate',
      rawMap,
      genes,
      record,
    }))
      .then((res) => {
        worker.terminate();
        if (!cancelled) resolve(res.result);
      })
      .catch((err) => {
        worker.terminate();
        if (!cancelled) reject(err);
      });
  });

  return {
    promise,
    cancel: () => {
      if (!cancelled) {
        cancelled = true;
        worker.terminate();
        rejectOuter?.(new DOMException('Cancelled', 'AbortError'));
      }
    },
  };
}

export function runScoreTown(
  defendedRaw: RawMap,
  undefendedRaw: RawMap,
  storms: number[][]
): RunningJob<{ defended: number[]; undefended: number[] }> {
  const count = workerPoolSize();
  const workers = Array.from(
    { length: count },
    () => new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module' })
  );
  let cancelled = false;
  let rejectOuter: ((err: unknown) => void) | null = null;

  const terminateAll = () => workers.forEach((w) => w.terminate());

  const promise = new Promise<{ defended: number[]; undefended: number[] }>((resolve, reject) => {
    rejectOuter = reject;
    (async () => {
      try {
        const defended = await runPoolBatch(workers, defendedRaw, storms, () => cancelled);
        const undefended = await runPoolBatch(workers, undefendedRaw, storms, () => cancelled);
        terminateAll();
        if (!cancelled) resolve({ defended, undefended });
      } catch (err) {
        terminateAll();
        if (!cancelled) reject(err);
      }
    })();
  });

  return {
    promise,
    cancel: () => {
      if (!cancelled) {
        cancelled = true;
        terminateAll();
        rejectOuter?.(new DOMException('Cancelled', 'AbortError'));
      }
    },
  };
}

export function runTestAll(rawMap: RawMap, storms: number[][]): RunningJob<number[]> {
  const count = Math.min(workerPoolSize(), Math.max(1, storms.length));
  const workers = Array.from(
    { length: count },
    () => new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module' })
  );
  let cancelled = false;
  let rejectOuter: ((err: unknown) => void) | null = null;

  const terminateAll = () => workers.forEach((w) => w.terminate());

  const promise = new Promise<number[]>((resolve, reject) => {
    rejectOuter = reject;
    runPoolBatch(workers, rawMap, storms, () => cancelled)
      .then((losses) => {
        terminateAll();
        if (!cancelled) resolve(losses);
      })
      .catch((err) => {
        terminateAll();
        if (!cancelled) reject(err);
      });
  });

  return {
    promise,
    cancel: () => {
      if (!cancelled) {
        cancelled = true;
        terminateAll();
        rejectOuter?.(new DOMException('Cancelled', 'AbortError'));
      }
    },
  };
}

export function runChallenge(
  rawMap: RawMap,
  budget: number,
  seed: number,
  savedStorms: number[][],
  onProgress: (p: SearchProgress & { phase: 'pso' | 'rerun' }) => void
): RunningJob<{
  bestGenes: number[];
  foundDamage: number;
  losses: number[];
  worstIndex: number;
  worstEval: SerializedEvaluation;
}> {
  const count = workerPoolSize();
  const workers = Array.from(
    { length: count },
    () => new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module' })
  );
  let cancelled = false;
  let rejectOuter: ((err: unknown) => void) | null = null;
  const terminateAll = () => workers.forEach((w) => w.terminate());

  const promise = new Promise<{
    bestGenes: number[];
    foundDamage: number;
    losses: number[];
    worstIndex: number;
    worstEval: SerializedEvaluation;
  }>((resolve, reject) => {
    rejectOuter = reject;
    (async () => {
      try {
        const searchRes = await runPsoAsync(
          budget,
          seed,
          (batch) => runPoolBatch(workers, rawMap, batch, () => cancelled),
          (p) => {
            if (!cancelled) {
              onProgress({ ...p, phase: 'pso' });
            }
          },
          () => cancelled
        );
        if (!searchRes || cancelled) return;

        const allStorms = [...savedStorms, searchRes.bestGenes];
        const history = searchRes.damages.reduce<number[]>((acc, v) => {
          acc.push(acc.length ? Math.max(acc[acc.length - 1], v) : v);
          return acc;
        }, []);
        onProgress({
          evals: budget,
          best: searchRes.bestDamage,
          history,
          phase: 'rerun',
        });

        const losses = await runPoolBatch(workers, rawMap, allStorms, () => cancelled);
        if (cancelled) return;

        let worstIndex = 0;
        for (let i = 1; i < losses.length; i++) {
          if (losses[i] > losses[worstIndex]) worstIndex = i;
        }

        const evalMsg = await callWorker<{ type: 'evaluateResult'; result: SerializedEvaluation }>(
          workers[0],
          (id) => ({
            id,
            type: 'evaluate',
            rawMap,
            genes: allStorms[worstIndex],
            record: true,
          })
        );
        terminateAll();
        if (!cancelled) {
          resolve({
            bestGenes: searchRes.bestGenes,
            foundDamage: searchRes.bestDamage,
            losses,
            worstIndex,
            worstEval: evalMsg.result,
          });
        }
      } catch (err) {
        terminateAll();
        if (!cancelled) reject(err);
      }
    })();
  });

  return {
    promise,
    cancel: () => {
      if (!cancelled) {
        cancelled = true;
        terminateAll();
        rejectOuter?.(new DOMException('Cancelled', 'AbortError'));
      }
    },
  };
}

export function runSiegeSwarmSearch(
  rawMap: RawMap,
  budget: number,
  seed: number,
  onProgress: (p: SearchProgress) => void
): RunningJob<{
  bestGenes: number[];
  bestDamage: number;
  evalResult: SerializedEvaluation;
}> {
  const count = workerPoolSize();
  const workers = Array.from(
    { length: count },
    () => new Worker(new URL('./simWorker.ts', import.meta.url), { type: 'module' })
  );
  let cancelled = false;
  let rejectOuter: ((err: unknown) => void) | null = null;
  const terminateAll = () => workers.forEach((w) => w.terminate());

  const promise = new Promise<{
    bestGenes: number[];
    bestDamage: number;
    evalResult: SerializedEvaluation;
  }>((resolve, reject) => {
    rejectOuter = reject;
    (async () => {
      try {
        const searchRes = await runPsoAsync(
          budget,
          seed,
          (batch) => runPoolBatch(workers, rawMap, batch, () => cancelled),
          (p) => {
            if (!cancelled) onProgress(p);
          },
          () => cancelled
        );
        if (!searchRes || cancelled) return;

        const evalMsg = await callWorker<{ type: 'evaluateResult'; result: SerializedEvaluation }>(
          workers[0],
          (id) => ({
            id,
            type: 'evaluate',
            rawMap,
            genes: searchRes.bestGenes,
            record: true,
          })
        );
        terminateAll();
        if (!cancelled) {
          resolve({
            bestGenes: searchRes.bestGenes,
            bestDamage: searchRes.bestDamage,
            evalResult: evalMsg.result,
          });
        }
      } catch (err) {
        terminateAll();
        if (!cancelled) reject(err);
      }
    })();
  });

  return {
    promise,
    cancel: () => {
      if (!cancelled) {
        cancelled = true;
        terminateAll();
        rejectOuter?.(new DOMException('Cancelled', 'AbortError'));
      }
    },
  };
}

