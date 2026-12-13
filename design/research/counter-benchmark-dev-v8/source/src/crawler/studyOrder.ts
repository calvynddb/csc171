export type Director = 'neutral'|'performance'|'adaptive';
type DirectorOrder = [Director,Director,Director];

const orders:DirectorOrder[] = [
  ['neutral','performance','adaptive'],['neutral','adaptive','performance'],
  ['performance','neutral','adaptive'],['performance','adaptive','neutral'],
  ['adaptive','neutral','performance'],['adaptive','performance','neutral'],
];

/** Stable blind assignment; returns a fresh order so callers cannot alter later assignments. */
export function directorOrder(playerId:string):DirectorOrder {
  let hash=2166136261;
  for(let index=0;index<playerId.length;index++) hash=Math.imul(hash^playerId.charCodeAt(index),16777619);
  return [...orders[(hash>>>0)%orders.length]];
}

export function sessionDirector(playerId:string,sessionIndex:0|1|2):Director {
  if(!Number.isInteger(sessionIndex)||sessionIndex<0||sessionIndex>2) throw new RangeError('Session index must be 0, 1 or 2');
  return directorOrder(playerId)[sessionIndex];
}
