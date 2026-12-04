# Replay export, schema version 1

Written by `highground/experiments/export.py`. One export holds one map, one storm and one or more defence layouts.

## Files
- `replay.json`
- `depth_<layout>.bin`: one per layout.

## Binary depth files
Raw 32-bit floats, little-endian, no header. Shape `[frames, ny, nx]`, given in `depth_shape`. Row-major order: the value for frame `f`, row `r`, column `c` is at index `(f * ny + r) * nx + c`. Units are metres of water above the ground (including defence height changes).

```ts
const depth = new Float32Array(await (await fetch(url)).arrayBuffer());
const d = depth[(f * ny + r) * nx + c];
```

## replay.json

| Field | Meaning |
|---|---|
| `schema_version` | 1 |
| `engine` | Solver settings used |
| `params` | Full parameter snapshot, each value with its source |
| `map`, `seed` | Map name; search seed, may be null |
| `grid.nx`, `grid.ny`, `grid.metres_per_tile` | 40, 40, 25 |
| `grid.row_order` | Row 0 is the north edge; rows increase southwards. Columns increase eastwards |
| `grid.units` | Units for depth, time, loss and rain |
| `terrain_elevation_m[r][c]` | Ground elevation **without** defences |
| `surface[r][c]` | `grass`, `bare`, `road`, `roof` or `water` |
| `buildings[]` | `id`, `row`, `col`, `value`. `id` indexes `house_loss` |
| `storm.genes` | 15 numbers, genome version `storm.genome_version` |
| `storm.block_s`, `storm.block_mean_mmh[]` | Twelve 5-minute blocks, map-average intensity |
| `storm.footprint[r][c]` | Spatial multiplier, mean 1. Rain at a cell in block `b` is `block_mean_mmh[b] * footprint[r][c]` |
| `storm.stats` | Delivered depth, peak cell and map-average intensity |
| `layouts[].id` | Layout name |
| `layouts[].defences[]` | `kind` is `barriers`, `drains` or `ponds`, with `row`, `col` and `height_m`, `capacity_m3s` or `depth_m` |
| `layouts[].depth_file`, `depth_shape`, `depth_dtype` | Binary file description |
| `layouts[].frame_times_s[]` | Simulation time of each frame, 30 s apart |
| `layouts[].house_loss[]`, `total_loss`, `total_loss_pct`, `affected` | Final results. `affected` counts houses losing more than 5% of their value |
| `layouts[].steps`, `max_dt_s`, `balance_rel_error` | Numerical diagnostics |

## Do not recompute damage
`house_loss` is computed from the maximum 5-minute **average** depth, sampled every 10 s. The 30 s frames cannot reproduce it. A viewer must display these numbers as given.
