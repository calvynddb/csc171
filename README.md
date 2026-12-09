# Below the Bell

**Documentation:** [Player guide](docs/game/README.md) | [Game systems](docs/game/systems.md) | [Study and reproduction](docs/game/research-reproduction.md)

Run `npm run dev` and open the local URL shown by Vite. Move with WASD, aim with the mouse, hold the left mouse button to fire, press Space to dodge, E to interact, and Esc to pause. Q uses the held item. In the seamless descent, clear every wave to open the north gate. A shrine follows every two regular fights, and a stronger Bell Keeper guards every tenth room. The descent continues until you die.

In Room descent, walk up to a rack to preview its firing pattern. Equip a weapon, try it on the practice bell, then cross the north arch. The opening uses seed `171`. To try a different layout, add `?seed=172` to the URL.

Run `npm test` with Node 24 to check the headless simulation and planners. Run `npm run build` for a production build.

# High Ground

Same Rain, Different Damage: Using Particle Swarm Optimization to Discover Flood Vulnerabilities in Simulated Settlements

Run the game:

    .venv\Scripts\python -m highground.game

Play: pick a map, Play (preset town, short undefended intro, skippable) or Sandbox (free houses, no stars).
On defend: "Challenge settlement" runs a PSO search (search effort 140 / 420 / 1120 simulations), then re-runs all saved storms on the current layout. "Retry same storm" replays the last storm. "Score my town" is the only way to earn stars.

Run an experiment (writes `results/NAME/`; PSO per seed against the fixed 140-storm library, 2 maps x 2 layouts):

    .venv\Scripts\python -m highground.experiments.run --maps riverside flat --layouts A B --seeds 5 --budget 140 --out results/NAME

Analyze an experiment:

    .venv\Scripts\python -m highground.experiments.analyze results/NAME

Export a replay for the web viewer (file only, no viewer in this build):

    .venv\Scripts\python -m highground.experiments.export --map riverside --layout A --layout B --storm FILE --out DIR

Run tests:

    .venv\Scripts\python -m pytest -q

Notes:

- The riverside river is fixed: the storm does not shift or rescale it (storm genes = 15, genome version 2).
- Search is particle swarm optimization (20 particles). Budget must be at least 20.
- Rainfall, defence, damage-curve, star-threshold and flood-depth values in `highground/engine/params.json` are unverified placeholders (see each entry's `source`).
