# Abstract room footprints (design sandbox)

These six prototypes are deliberately distinct from both the production visual fixtures and the current live layout motifs. They keep the sewer spine and both gates fixed, squeeze the walkable area in different places, and reserve obvious open fight pockets. Test with **big pockets first, short necks second**.

- Market: a broad square between two short necks.
- Archive: an S-shaped switchback with offset shelf arms and reading bays.
- Cistern: an octagonal reservoir with flanks around an isolated valve island.
- Foundry: a U-shaped casting bay and outside escape flanks.
- Crypt: stepped terraces that lead the eye diagonally instead of a central box.
- Boiler: two courts joined by a three-way waist.

The dev renderer can stage geometry using `__btb.dev.visualFixture(theme, undefined, 'warn', undefined, 'abstract')` once a run is active. It uses a frozen copy with the draft collision rectangles for visuals and enemy aim layout; it never replaces the active encounter, seeds or planner output. Tests use the real path validator at standard and tall room sizes. Before promotion, check actual enemy wave landing pads, traps, threat directions and replay/version compatibility, not just static navigation.
