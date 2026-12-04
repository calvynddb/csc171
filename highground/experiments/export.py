"""Replay export for the web viewer (file only): python -m highground.experiments.export --map M --layout A [--layout B] --storm FILE --out DIR"""
import argparse
import json
from pathlib import Path

from highground.engine import damage, rain, world
from highground.engine.sim import RAW, P

ROOT = Path(__file__).resolve().parents[2]
SCHEMA_VERSION = 1
ENGINE_KEYS = ("g", "h_f_threshold_m", "alpha", "dt_cap_s", "rain_dt_depth_m", "outflow_slope_min",
               "moving_average_window_s", "ma_sample_s", "frame_interval_s", "rain_block_s", "challenge_sim_s")


def export(map_name, layouts, storm_path, out, root=ROOT):
    d = json.loads(Path(storm_path).read_text())
    genes = rain.load_storm(d)
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    base = world.load(root / "maps" / f"{map_name}.json")
    ny, nx = base.grid.zb.shape
    total = sum(v for *_, v in base.buildings)
    blocks, _ = rain.decode(genes, base.grid)
    frame_s = int(P["frame_interval_s"])
    doc = {
        "schema_version": SCHEMA_VERSION,
        "engine": {k: P[k] for k in ENGINE_KEYS},
        "params": RAW,
        "map": map_name,
        "seed": d.get("seed"),
        "grid": {"nx": nx, "ny": ny, "metres_per_tile": base.grid.dx,
                 "row_order": "row 0 is the north edge; row index increases southwards",
                 "units": {"depth": "m", "time": "s", "loss": "map currency", "rain": "mm/h"}},
        "terrain_elevation_m": base.terrain_z.tolist(),
        "surface": base.surface.tolist(),
        "buildings": [{"id": k, "row": int(i), "col": int(j), "value": v}
                      for k, (i, j, v) in enumerate(base.buildings)],
        "storm": {"genome_version": rain.GENOME_VERSION, "genes": genes.tolist(),
                  "block_s": P["rain_block_s"], "block_mean_mmh": blocks.mean(axis=(1, 2)).tolist(),
                  "footprint": (blocks.sum(axis=0) / blocks.sum(axis=0).mean()).tolist(),
                  "stats": rain.stats(blocks)},
        "layouts": [],
    }
    for lay in layouts:
        w = world.load(root / "maps" / f"{map_name}.json", root / "layouts" / "exp" / f"{map_name}_{lay}.json")
        ev = damage.evaluate(w, genes, record=True)
        frames = ev.result.frames.astype("<f4")
        fname = f"depth_{lay}.bin"
        frames.tofile(out / fname)
        doc["layouts"].append({
            "id": lay, "defences": [{"kind": k, **b} for k in ("barriers", "drains", "ponds")
                                    for b in w.raw[k]],
            "depth_file": fname, "depth_shape": list(frames.shape), "depth_dtype": "float32 little-endian",
            "frame_times_s": [k * frame_s for k in range(frames.shape[0])],
            "house_loss": ev.per_building.tolist(), "total_loss": ev.damage,
            "total_loss_pct": 100 * ev.damage / total, "affected": ev.affected,
            "steps": ev.result.steps, "max_dt_s": ev.result.max_dt,
            "balance_rel_error": ev.result.balance["rel_error"]})
    (out / "replay.json").write_text(json.dumps(doc, indent=1))
    return out / "replay.json"


def main(argv=None):
    ap = argparse.ArgumentParser()
    ap.add_argument("--map", required=True)
    ap.add_argument("--layout", action="append", required=True)
    ap.add_argument("--storm", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args(argv)
    print(export(a.map, a.layout, a.storm, a.out))


if __name__ == "__main__":
    main()
