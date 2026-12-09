# Rendering, sprites, UI, and audio

[Player guide](README.md) · [Rooms and gates](rooms.md) · [Visual reference](visual-reference.md)

## Drawing the world

React draws menus and the field HUD. The game world is a pixel-art Canvas 2D view. The renderer caches room scenery, snaps the camera to physical pixels, and draws visible chunks. Pointer input uses the same camera conversion. Layered wall faces, shadows, and body clipping create depth while actor positions and collisions stay on a flat plane. Gate jambs and foreground cover can hide part of a sprite as its feet cross behind them. For a gate bug, test passage with the slab open and compare the actor's feet to the visible jamb in both directions. [World renderer](../../src/crawler/render.ts) · [Pointer handling](../../src/crawler/StripPlay.tsx) · [Depth scenery](../../src/crawler/roomScenography.ts)

The field view adds theme-specific scenery, ambient lighting, and lit sprites. Setpieces reserve gate paths and hazard fittings. For a flickering torch or sliding water mark, check the animation clock and camera offsets in scenery and lighting first. Keep bright environmental effects below the salience of attack tells. [Lighting](../../src/crawler/roomLighting.ts) · [Sprite lighting](../../src/crawler/spriteLighting.ts) · [Art composition notes](../../design/art/environment-composition.md)

The effects layer reads simulation events and timing. `juice.ts`, `juiceFx.ts`, and the VFX modules own camera shake, particles, and draw-only feedback. For example, the attack shape and hit timing come from combat, and the warning art reads those values. A particle, animation frame, or camera movement must never consume simulation RNG or change hitboxes, damage, or input position. [Effects timing](../../src/crawler/juice.ts) · [PixelFX integration](../../src/crawler/juiceFx.ts) · [Enemy warning art](../../src/crawler/vfx/enemyWarning.ts)

The map assembly is presentation only: Descent masonry starts in the center; later visible rooms build from the entrance. Each room assembles once per presentation lifecycle, normally over roughly 1.6 seconds, and reduced or disabled motion skips it. This effect does not open the gate, move a collider, or admit a wave. Compare a normal entry with reduced motion if the two seem coupled. [Assembly timing and easing](../../src/crawler/vfx/mapAssembly.ts)

## Author and review a sprite

1. Edit the actor rig under [scripts/art/rig3d/actors](../../scripts/art/rig3d/actors/). The actor contract defines cell size, foot anchor, rows, and pose functions. The equipped rigs incorporate the held weapon and render weapon-specific poses. [Rig contract](../../scripts/art/rig3d/README.md) · [Equipped rig source](../../scripts/art/rig3d/equipped.js)
2. Run `node scripts/art/rig3d/build.mjs <actor-id>` from the repository root for a review sheet. Check the build prints `ok`. If it prints `CLIPPED`, adjust the cell and foot in the actor source before baking again.
3. The preview shows all eight facings for idle but only a selected facing for other rows. Use the gallery or live play to check every facing, then check the preview at game scale and after transitions from movement to windup, release, or recovery. In the running game, test opposite directions, diagonals, and a dodge. Check weapon contact with the hand through the whole attack. A still frame can verify anchors and silhouettes. Only movement can reveal jumps between poses or reversal of facing.
4. The integrator installs the approved bake with the rig build's `--install` option. The generated PNG and sprite-manifest entry belong to that pipeline. [Build script](../../scripts/art/rig3d/build.mjs) · [Sprite manifest](../../public/sprites/manifest.json) · [Asset loader](../../src/crawler/art.ts)

Use the development [sprite gallery](http://localhost:3000/?gallery) for a visual inventory. See [local verification](development.md) for how to judge an animation within a run.

## Interface and accessibility

The free-play field HUD and prompts are React components. The study view uses its own controls and presentation path. Settings include Atmospheric, Brighter and Classic lighting, brightness, separate animation, flash and shake options, damage numbers, a high-contrast player outline, sprint behavior, and pause on focus loss. Free-play preferences are stored in the browser and fall back to defaults when storage is unavailable. Device reduced motion disables effects animation, flashes, and shake without rewriting the saved preferences. Test warning readability with both normal and reduced motion. [HUD](../../src/crawler/RunHud.tsx) · [Field interface](../../src/crawler/FieldInterface.tsx) · [Settings UI](../../src/crawler/PlayPreferences.tsx) · [Preference defaults](../../src/crawler/gamePreferences.ts)

Defaults are Atmospheric at 100% brightness, 100% camera shake, damage numbers on, outline off, hold-to-sprint, and pause on blur. Brightness is 85–130% in steps of five and unavailable in Classic. Reduced motion keeps warning geometry and quantizes the wind-up meter into quarters rather than hiding it.

## Audio and attribution

The music layer selects cues for title, landing, rooms, landmarks, combat and the end of a run. The current player can use packaged tracks and synthesizes a score when the packaged cue is unavailable. Browser audio is unlocked by a user gesture. Check music and effects separately when diagnosing silence. The mixer exposes independent levels and the title provides a quick mute. [Mixer and cue playback](../../src/game/audio/music.ts) · [Packaged cue mapping](../../src/game/audio/licensedScore.ts) · [Theme arrangements](../../src/game/audio/roomScores.ts) · [Audio design notes](../../design/art/audio-direction.md)

The packaged OGG cue takes over from synthetic playback when ready; the six procedural room arrangements are fallback compositions, not six distinct licensed files. Victory is synthesized. During browser checks, cross the first gate and step back: the Descent cue should not return during the same run. Then pause and resume and check track continuity. A late decoded cue must not replace the current scene. [Room arrival checks](../../tests/room-arrival.test.ts) · [Licensed score checks](../../tests/licensed-score.test.ts)

- Bundled pixel tiles, generated sprite and icon provenance, and the vendored PixelFX notice are recorded together. [Art credits](../../public/CREDITS.md) · [PixelFX license](../../src/crawler/pixelfx/LICENSE)
- The bundled chiptunes use Aureolus_Omicron's CC0 tracks with a track-by-track mapping. [Score credits](../../public/audio/score/CREDITS.txt)
- Pixelify Sans includes its SIL Open Font License. [Font license](../../public/fonts/pixelify-sans-OFL.txt)
