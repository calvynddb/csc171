import { evaluate, type Evaluation } from '../engine/damage';
import { fromDict, type RawMap, type World } from '../engine/world';

const workerPost = (msg: WorkerResponse, transfer?: Transferable[]) => {
  (self as unknown as { postMessage: (m: unknown, t?: Transferable[]) => void }).postMessage(
    msg,
    transfer
  );
};

export interface SerializedEvaluation {
  damage: number;
  perBuilding: number[];
  depth: number[];
  affected: number;
  rain: Float64Array;
  frames: Float32Array;
  nFrames: number;
  steps: number;
  max_dt: number;
  rel_error: number;
}

function serializeEvaluation(ev: Evaluation): SerializedEvaluation {
  return {
    damage: ev.damage,
    perBuilding: Array.from(ev.perBuilding),
    depth: Array.from(ev.depth),
    affected: ev.affected,
    rain: ev.rain,
    frames: ev.result.frames,
    nFrames: ev.result.nFrames,
    steps: ev.result.steps,
    max_dt: ev.result.max_dt,
    rel_error: ev.result.balance.rel_error,
  };
}

export type WorkerRequest =
  | {
      id: number;
      type: 'evaluate';
      rawMap: RawMap;
      genes: number[] | null;
      record: boolean;
    }
  | {
      id: number;
      type: 'evaluateBatch';
      rawMap: RawMap;
      storms: number[][];
    };

export type WorkerResponse =
  | { id: number; type: 'evaluateResult'; result: SerializedEvaluation }
  | { id: number; type: 'evaluateBatchResult'; damages: number[] }
  | { id: number; type: 'error'; message: string };

let cachedRawKey = '';
let cachedWorld: World | null = null;

function getWorld(rawMap: RawMap): World {
  const key = JSON.stringify({
    name: rawMap.name,
    b: rawMap.buildings,
    ba: rawMap.barriers,
    dr: rawMap.drains,
    po: rawMap.ponds,
  });
  if (cachedWorld && cachedRawKey === key) {
    return cachedWorld;
  }
  cachedRawKey = key;
  cachedWorld = fromDict(rawMap);
  return cachedWorld;
}

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const req = e.data;
  try {
    if (req.type === 'evaluate') {
      const world = getWorld(req.rawMap);
      const ev = evaluate(world, req.genes, { record: req.record });
      const res = serializeEvaluation(ev);
      workerPost(
        { id: req.id, type: 'evaluateResult', result: res },
        [res.rain.buffer, res.frames.buffer]
      );
      return;
    }

    if (req.type === 'evaluateBatch') {
      const world = getWorld(req.rawMap);
      const damages = req.storms.map((g) => evaluate(world, g).damage);
      workerPost({ id: req.id, type: 'evaluateBatchResult', damages });
    }
  } catch (err) {
    workerPost({
      id: req.id,
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
