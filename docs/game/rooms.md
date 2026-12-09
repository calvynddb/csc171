# Rooms, gates, and hazards

[Player guide](README.md) · [Architecture](systems.md) · [Presentation](presentation.md)

## From encounter plan to walkable room

The Descent is a lobby south of the first fight. The strip streams north in a contiguous sequence of chunks. Each chunk holds a committed room plan, its world position, wave cursors, and gate state. A plan's coordinates are local to its room. `buildStripArena` translates the walls into world space and adds the banks, end walls and gate jambs. It rebuilds collision when a chunk commits or a gate changes. The far north edge of the committed prefix has a solid cap while more rooms are pending. [Strip state and arena](../../src/crawler/strip.ts)

In a gated fight, entering starts its waves. A wave can use entry, time or clear triggers, with separate admission rules for the strip. The north gate opens only after every planned spawn has been admitted and no living enemy belongs to the room. A boss room also requires the boss to fall. An ordinary enemy still counts against its home chunk if the stream parks it. A cursor stays pending if no safe pad is available or the active-enemy cap intervenes. Only the active chunk's encounter clock advances. A clear-triggered wave waits until preceding spawns are admitted and there are no living enemies in the room. Safe shrine and Forge stops use the same shrine landmark type and enter with an open north gate; a Forge interaction is optional, not a second gate. Free play has side canals and no pursuing tide. [Wave and gate logic](../../src/crawler/strip.ts) · [Gate tests](../../tests/strip-gates.test.ts)

## Themed geometry and navigation

Eligible non-study combat chunks from index 2 onward use the seeded cover motifs. Opening chunks 0 and 1 use authored layouts even when visually dressed. The six fight themes have seeded cover motifs with different routes and sightlines. For example, Market splits the middle lane, Archive uses staggered bars, and Foundry has a U-shaped bay. Cistern uses a pillar hall, Crypt a diagonal chain, and Boiler a central block between twin pipes.

1. The encounter director supplies an authored room and its wave pads. `shapeStripCommit` handles landmarks first and assigns a theme to eligible gated fights.
2. `generateStripLayout` tries to fit the theme around the required points. The optional hill climb can move, resize, add, or remove cover while retaining the theme motif and any existing weapon opening. A themed candidate must also keep a way north along each side. Invalid candidates fall back to an authored plan.
3. `stretchRoom` can insert an empty middle band by shifting lower walls and spawn pads, then validates again. Free play requests an extra quarter of the base height, capped at twice that height. If the stretched candidate fails validation, the previous layout survives.

The layout validator checks that both gate mouths, all spawn disks, and alternative landing pads share a navigable component. These checks concern room geometry. Enemy steering runs during combat and also needs room around real colliders. For example, free-play Bell Keeper navigation can route around cover under its own compatibility flag. Test an actual chase around either side of a new obstacle. [Commit shaping](../../src/crawler/stripPlanning.ts) · [Layout generation and validation](../../src/crawler/stripLayouts.ts) · [Room stretching](../../src/crawler/rooms.ts) · [Boss behavior](../../src/crawler/bosses.ts)

## Hazards and room quirks

The first three fight-depths suppress traps and quirks. Later rooms can use spikes, steam, water jets, a swinging clapper, or a triggered crumble tile. Normal periodic hazards share a tick-based warning and active clock between rendering and hit tests. Crumble starts when triggered, and clapper collision follows the rotating arm. The modern themed placement prefers hazards from a theme palette and reserves door and wave approaches. It tests connectivity with every hazard's footprint treated as closed, so a dry route survives even when the hazards overlap in time. Placement can stop below its requested quota when nothing fits. [Placement and palettes](../../src/crawler/rooms.ts) · [Hazard timing and damage](../../src/crawler/traps.ts) · [Themed placement tests](../../tests/themed-trap-placement.test.ts)

Periodic spikes warn for 0.8 s and activate for 0.6 s; jets use 0.8/0.5 s, and steam uses 1/1 s. Spikes and jets damage at most once per cycle; steam remains a continuous hazard subject to normal protection. The continuously rotating clapper uses a one-second local hit cooldown. A stepped-on crumble cracks for 0.7 s, becomes a pit for three seconds, and can later retrigger. Trap damage respects dodge and invulnerability and cannot take the final HP. Dry free play removes the Low Tide quirk. Dark and Echo remain presentation conditions. [Rendered trap models](../../src/crawler/vfx/trapModel.ts)

For example, when placing a Boiler side jet, validate the full lane and nozzle position, not just the mark on the floor. Check that the warning and active jet share the same footprint and that the player can reach the north gate without crossing it.

For a draw-only comparison after entering the first fight on plain localhost, use `window.__btb.dev.visualFixture('boiler','jet','warn')`, repeat with `'active'`, and exit with `window.__btb.dev.endVisualFixture()`. The fixture freezes a copy for visual inspection. It does not prove collision, damage, or live placement, which need the regression and ordinary play checks in the [verification matrix](verification-matrix.md).

## Where to tune

| Change | Source | Check |
| --- | --- | --- |
| Cover motif or routes | [stripLayouts.ts](../../src/crawler/stripLayouts.ts) | Both flank routes in themed rooms, the approach to both gates, enemy pads, and sightlines around cover |
| Room height, hazard periods, placement limits | [difficulty.ts](../../src/crawler/difficulty.ts) and [rooms.ts](../../src/crawler/rooms.ts) | Stretch fallback, hazard warning timing, and dry navigation |
| Gate opening or seam collision | [strip.ts](../../src/crawler/strip.ts) | Last spawn admitted, last room enemy dead, closed slab solid, opened gap passable |
| Cover face, arch, water, or landmark dressing | [roomScenography.ts](../../src/crawler/roomScenography.ts) and [roomSetpieces.ts](../../src/crawler/roomSetpieces.ts) | Player crossing in both directions, correct occlusion and stable water while the camera scrolls |

Abstract room shapes are render fixtures in the development visual preview. Actual live geometry comes from the committed plan. Keep scenery-only edits out of simulation walls and seeded decisions. [Shape drafts](../../src/crawler/roomShapeDrafts.ts) · [Development preview](../../src/crawler/StripPlay.tsx) · [Room visuals](visual-reference.md)
