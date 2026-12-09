# Environment composition pass, 2026-12-09

## References and decisions

- [Dead Cells environment artist Gwenaël Massé](https://www.gamedeveloper.com/production/art-design-deep-dive-giving-back-colors-to-cryptic-worlds-in-i-dead-cells-i-) describes authoring background sections to keep doors, alcoves, and lights coherent under procedural generation. Here, every theme gets an authored bank landmark and an accent, with deterministic placements that leave gate scenes and jet fixtures clear.
- [Hyper Light Drifter creative director Alex Preston](https://blog.playstation.com/2014/03/14/creating-the-world-of-hyper-light-drifter-on-ps4-and-ps-vita/) discusses using distinct palettes to emphasize landmarks and building atmosphere through architectural details. Here, the Market gets a cargo punt, the Archive gets tall shelving, the Cistern gets a spillway, the Foundry gets a slag gantry, the Crypt gets votive stonework, and the Boiler gets a manifold. The shapes and uses differ even with color removed.
- [Enter the Gungeon's official game page](https://store.steampowered.com/app/311690/Enter_the_Gungeon/) highlights designed rooms within procedural progression and using the environment as cover. The lesson for this project is to separate actual cover from atmosphere: raised dressing stays off the main floor. Flat wear patterns can extend into it, but do not have collider-like outlines. Existing gate, cover, and warning silhouettes keep their established draw order.

The environmental treatment is baked with the same cached scenery that the map assembly samples. Lighting, layout collision and combat tuning are independent. The Forge uses industrial dressing while keeping its shrine behavior. No external art assets are used.
