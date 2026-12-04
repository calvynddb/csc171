import basinRaw from '../data/maps/basin.json';
import flatRaw from '../data/maps/flat.json';
import riversideRaw from '../data/maps/riverside.json';
import slopeRaw from '../data/maps/slope.json';
import { COST, P } from '../engine/params';
import {
  cellKey,
  fromDict,
  type Building,
  type DefenceKind,
  type RawMap,
  type World,
} from '../engine/world';

export type MapName = 'riverside' | 'flat' | 'basin' | 'slope';

export const MAP_ORDER: MapName[] = ['riverside', 'flat', 'basin', 'slope'];

export const MAP_DESCRIPTIONS: Record<MapName, string> = {
  riverside: 'River inflow, uneven ground',
  flat: 'Gentle relief, no river',
  basin: 'Wide relief, one pond',
  slope: 'Steep relief, edge outflow',
};

const RAW_MAPS: Record<MapName, RawMap> = {
  riverside: riversideRaw as unknown as RawMap,
  flat: flatRaw as unknown as RawMap,
  basin: basinRaw as unknown as RawMap,
  slope: slopeRaw as unknown as RawMap,
};

export const DEFENCE_SPEC: Record<
  DefenceKind,
  { key: 'barriers' | 'drains' | 'ponds'; field: string; value: number }
> = {
  barrier: { key: 'barriers', field: 'height_m', value: P.barrier_height_m },
  drain: { key: 'drains', field: 'capacity_m3s', value: P.drain_capacity_m3s },
  pond: { key: 'ponds', field: 'depth_m', value: P.pond_depth_m },
};

export interface AttemptRecord {
  attempt: number;
  spent: number;
  sig: string;
  defences: number;
  worst: number;
}

export interface StormEntry {
  id: number;
  genes: number[];
  foundDamage: number;
  attempt: number;
  now?: number;
}

export interface ScoredSummary {
  sig: string;
  defended: number;
  undefended: number;
  stars: number;
}

export interface LastRun {
  genes: number[];
  depthByCell: Record<string, number>;
}

export function computeStars(defended: number, undefended: number): number {
  if (undefended <= 0) {
    return defended <= 0 ? 3 : 0;
  }
  const avoided = 1 - defended / undefended;
  let count = 0;
  for (const t of P.star_thresholds) {
    if (avoided >= t) count += 1;
  }
  return count;
}

export class Session {
  mapName: MapName;
  base: World;
  preset: Building[];
  buildings: Building[];
  presetUsed = false;
  locked = false;
  defences: Record<string, DefenceKind> = {};
  undoStack: Record<string, DefenceKind>[] = [];
  attempts: AttemptRecord[] = [];
  stormLibrary: StormEntry[] = [];
  sandbox = false;
  scored: ScoredSummary | null = null;
  last: LastRun | null = null;

  constructor(mapName: MapName = 'riverside') {
    this.mapName = mapName;
    this.base = fromDict(RAW_MAPS[mapName]);
    this.preset = this.base.buildings.map((b) => ({ ...b }));
    this.buildings = [];
  }

  spent(): number {
    let total = 0;
    for (const kind of Object.values(this.defences)) {
      total += COST[kind];
    }
    return total;
  }

  signature(): string {
    const bSorted = this.buildings
      .map((b) => `${b.row},${b.col}:${b.value}`)
      .sort()
      .join('|');
    const dSorted = Object.entries(this.defences)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${k}=${v}`)
      .join('|');
    return `${bSorted}::${dSorted}`;
  }

  storageKey(): string {
    return `highground_layout_${this.mapName}`;
  }

  save(): string {
    const raw = this.toRawMap(true);
    const payload = {
      map: raw.name,
      buildings: raw.buildings,
      barriers: raw.barriers,
      drains: raw.drains,
      ponds: raw.ponds,
    };
    localStorage.setItem(this.storageKey(), JSON.stringify(payload));
    return `${this.mapName}_player.json`;
  }

  load(): boolean {
    const rawStr = localStorage.getItem(this.storageKey());
    if (!rawStr) return false;
    try {
      const lay = JSON.parse(rawStr) as Partial<RawMap> & { map?: string };
      if (lay.map !== this.mapName) return false;
      const merged: RawMap = {
        ...this.base.raw,
        buildings: lay.buildings ?? this.base.raw.buildings,
        barriers: lay.barriers ?? [],
        drains: lay.drains ?? [],
        ponds: lay.ponds ?? [],
      };
      const w = fromDict(merged);
      if (!this.sandbox) {
        const curSig = this.base.buildings
          .map((b) => `${b.row},${b.col}:${b.value}`)
          .sort()
          .join('|');
        const loadedSig = w.buildings
          .map((b) => `${b.row},${b.col}:${b.value}`)
          .sort()
          .join('|');
        if (curSig !== loadedSig) return false;
      }
      this.buildings = w.buildings.map((b) => ({ ...b }));
      this.defences = { ...w.defences };
      this.presetUsed = false;
      this.undoStack = [];
      return true;
    } catch {
      return false;
    }
  }

  settlementValue(): number {
    return this.buildings.reduce((acc, b) => acc + b.value, 0);
  }

  canLock(): boolean {
    return this.presetUsed || this.buildings.length >= P.game_house_count;
  }

  canPlace(kind: DefenceKind | 'house', row: number, col: number): { ok: boolean; msg: string } {
    const { nx, ny } = this.base.grid;
    if (row < 0 || row >= ny || col < 0 || col >= nx) {
      return { ok: false, msg: 'Off map' };
    }
    const s = this.base.surface[row * nx + col];
    if (s === 'water') {
      return { ok: false, msg: "Can't build on water" };
    }
    if (this.buildings.some((b) => b.row === row && b.col === col)) {
      return { ok: false, msg: 'House here' };
    }
    const key = cellKey(row, col);
    if (kind === 'house') {
      if (key in this.defences) {
        return { ok: false, msg: 'Defence here' };
      }
      if (s === 'road') {
        return { ok: false, msg: "Can't build on road" };
      }
      if (this.buildings.length >= P.game_house_count) {
        return { ok: false, msg: 'Settlement full' };
      }
      return { ok: true, msg: '' };
    }
    if (this.defences[key] === kind) {
      return { ok: false, msg: '' };
    }
    if (key in this.defences) {
      return { ok: false, msg: 'Already defended, erase first' };
    }
    if (this.spent() + COST[kind] > this.base.budget) {
      return { ok: false, msg: 'Over budget' };
    }
    return { ok: true, msg: '' };
  }

  place(kind: DefenceKind | 'house', row: number, col: number): { ok: boolean; msg: string } {
    const check = this.canPlace(kind, row, col);
    if (!check.ok) return check;
    if (kind === 'house') {
      this.buildings.push({ row, col, value: P.game_house_value });
    } else {
      this.snapshot();
      this.defences[cellKey(row, col)] = kind;
    }
    return check;
  }

  erase(row: number, col: number): boolean {
    const key = cellKey(row, col);
    if (!(key in this.defences)) return false;
    this.snapshot();
    delete this.defences[key];
    return true;
  }

  removeHouse(row: number, col: number): boolean {
    const before = this.buildings.length;
    this.buildings = this.buildings.filter((b) => b.row !== row || b.col !== col);
    return this.buildings.length < before;
  }

  usePreset(): void {
    this.buildings = this.preset.map((b) => ({ ...b }));
    this.presetUsed = true;
  }

  clearDefences(): void {
    if (Object.keys(this.defences).length > 0) {
      this.snapshot();
      this.defences = {};
    }
  }

  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;
    this.defences = prev;
    return true;
  }

  private snapshot(): void {
    this.undoStack.push({ ...this.defences });
  }

  toRawMap(defended = true): RawMap {
    const m: RawMap = {
      ...this.base.raw,
      buildings: this.buildings.map((b) => ({ ...b })),
      barriers: [],
      drains: [],
      ponds: [],
    };
    if (defended) {
      for (const [key, kind] of Object.entries(this.defences)) {
        const [rStr, cStr] = key.split(',');
        const row = Number(rStr);
        const col = Number(cStr);
        if (kind === 'barrier') {
          m.barriers.push({ row, col, height_m: P.barrier_height_m });
        } else if (kind === 'drain') {
          m.drains.push({ row, col, capacity_m3s: P.drain_capacity_m3s });
        } else if (kind === 'pond') {
          m.ponds.push({ row, col, depth_m: P.pond_depth_m });
        }
      }
    }
    return m;
  }

  toWorld(defended = true): World {
    return fromDict(this.toRawMap(defended));
  }
}
