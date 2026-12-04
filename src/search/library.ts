import { N_GENES } from '../engine/rain';

const HEAVY_STARTS = [0, 1, 3, 4, 5, 7, 8];
const CENTRES: [number, number][] = [
  [0.5, 0.5],
  [0.25, 0.5],
  [0.75, 0.5],
  [0.5, 0.25],
  [0.5, 0.75],
];
const WIDTHS = [0.0, 0.33, 0.67, 1.0];
const SCORING_IDX: [number, number, number][] = [
  [0, 0, 2],
  [1, 2, 0],
  [3, 1, 3],
  [4, 3, 1],
  [5, 0, 0],
  [5, 4, 3],
  [7, 2, 2],
  [8, 1, 1],
];

function makeStorm(start: number, c: number, w: number): number[] {
  const g = new Array<number>(N_GENES).fill(0);
  for (let i = 0; i < 12; i++) g[i] = 0.25;
  for (let i = start; i < start + 4; i++) g[i] = 1.0;
  g[12] = CENTRES[c][0];
  g[13] = CENTRES[c][1];
  g[14] = WIDTHS[w];
  return g;
}

export function scoringSet(): number[][] {
  return SCORING_IDX.map(([s, c, w]) => makeStorm(s, c, w));
}

export function deterministicLibrary(): number[][] {
  const storms: number[][] = [];
  for (const s of HEAVY_STARTS) {
    for (let c = 0; c < CENTRES.length; c++) {
      for (let w = 0; w < WIDTHS.length; w++) {
        storms.push(makeStorm(s, c, w));
      }
    }
  }
  return storms;
}
