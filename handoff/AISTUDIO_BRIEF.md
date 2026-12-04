# Brief for Google AI Studio: High Ground replay viewer

Paste this file into Google AI Studio and attach `EXPORT_SCHEMA.md` and everything in `handoff/sample/`.

## Task
Create a React and TypeScript replay viewer for High Ground, a flood simulation of a small settlement. Render the 40 × 40 grid as a small low-poly diorama in Three.js. The sample files were produced by a Python engine, which remains the only simulator.

## Required
- Fixed orthographic camera, tilted, with a top-down toggle.
- Terrain from `terrain_elevation_m`, with one consistent vertical exaggeration, stated on screen.
- Houses at `buildings`, defences from each layout. A 0.5 m barrier must stay clearly visible on a 25 m tile; show its real height on inspection.
- Water surface at ground elevation plus depth (add barrier height, subtract pond depth on those cells). Hide cells below 0.02 m. Do not interpolate water across a barrier.
- Play, pause, speed control and time scrubbing. Rain chart from `storm.block_mean_mmh` for the first 60 minutes.
- Depth legend. Depth must be readable without relying on colour alone.
- Tile and house inspection: elevation, current depth, house value and final loss.
- Compare layouts `A` and `B` under the same storm at matching times, and highlight houses whose final loss differs.

## Rules
- Read all depths and damage from the files. Do not simulate water, compute damage, search for storms or score.
- If a field you need is missing, say which one. Do not invent data.
- Label the data as a synthetic simulation, not a forecast or engineering assessment.

## Acceptance checks
1. `total_loss` and every house loss shown match `replay.json` exactly.
2. For three tiles at the first, middle and last frame, displayed depth matches the value read from the binary file.
3. Row 0 is drawn at the north (top in top-down view) and column 0 at the west.
4. The time shown equals `frame_times_s`.
5. If the tilted view hides why a house flooded, the top-down view shows it.

## Not in this milestone
Layout editing, live simulation, a server, accounts.
