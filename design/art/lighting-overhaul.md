# Below the Bell: “Lanterns in the Undercroft”
## Lighting overhaul brief · December 8, 2026

**Recommendation:** Keep the Canvas 2D renderer for the first production pass. Replace the mostly uniform room treatment with authored light sources, directional shadows, and selective reflections. Don't switch engines, apply a darkness filter across the screen, or add bloom to every bright pixel. The bell chamber should feel lit by a handful of things you could point at.

**Implementation status:** Standard free play uses room light anchored to visible wall sconces, open gates, and lit Shrine and Forge fixtures. Raised cover occludes their light, and canal reflections sit under the corresponding wall lights. Player, enemies, bosses, and interactive props use the same lighting field for directional sprite shading, contact shadows, and height-based cast shadows. Combat warnings and UI are outside that pass. Cache up to five room textures per renderer and reuse one sprite buffer without reading back pixels. Settings offers Atmospheric, Brighter, and Classic plus a brightness slider. Study mode and simulation are unchanged. No WebGL or normal maps were required; the performance goals below are not measured device benchmarks.

## What the current build gives us

- `roomScenography.ts` already has theme material palettes, a consistent upper-left directional key for raised cover, and canal/foreground parallax. Keep those. The weakness is that fixtures rarely change the wall, floor, and figures together; the rooms still read like tinted surfaces rather than spaces with light sources.
- `render.ts` already separates cached scenery, depth/actor composition, effects and critical telegraphs in places. The Cistern is the most advanced: it already has a multiply light mask and actor treatment, while Dark uses a separate cutout pass. These are integration points, not reasons to stack another global grade on top.
- `viewport.ts` caps backing scale and preserves aspect ratio. All masks should use the same logical camera, including shake, and snap samples to the art grid before nearest-neighbor upscale. No new simulation RNG, changes to vision/collision, or reinterpretation of archived study runs.

## Research translated into decisions

| Reference | What I would borrow here |
|---|---|
| [Godot: 2D lights and shadows](https://docs.godotengine.org/en/stable/tutorials/2d/2d_lights_and_shadows.html) | Start with ambient, place explicit local sources, and give lights actual occluders. Snap light samples for pixel art; nearest-neighbor filtering alone does not turn smooth lighting into deliberate pixel clusters. Keep normals optional until the core art works. |
| [Unity: 2D lighting overview](https://docs.unity.com/en-us/engine/6000.3/manual/unity2d/2d-urp/2d-index/lights-2d-intro) | Separate layers that receive lighting and build small reusable shadow masks. Player silhouettes, attack tells and UI need different treatment from stone. |
| [MDN: Optimizing Canvas](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas) and [compositing reference](https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/globalCompositeOperation) | Cache repeated work on offscreen canvases, use integer positions, and keep full-screen compositing passes few. Multiply the ambient/shadow mask; reserve screen/additive-style light for a bounded emissive pass, not everything. |
| [Hades official gameplay showcase and media](https://www.supergiantgames.com/games/hades/) | Art reference, not a claim about their implementation: separate warm and cool masses, leave danger readable over the environment, and use focal lighting to direct your eye before text does. |
| [Xbox guidance: contrast](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/102) and [visual distractions/motion](https://learn.microsoft.com/en-us/gaming/accessibility/xbox-accessibility-guidelines/117) | Keep the player, hazards and routes identifiable without hue alone. Reduced motion freezes decorative movement; it never removes a mechanical tell. |

## Art rules and room recipes

1. **One key, one reason for every secondary light.** Upper-left key establishes height. A lantern, furnace mouth, window shaft or reflected canal light motivates each stronger accent. Two or three value steps on cover before shine; a long shadow for tall pillars, tight contact for chests and low rails.
2. **Gate lit, lane legible, banks dark.** Make the traversable floor a calmer midtone. Keep decorative highlights quieter than aim lines and enemy wind-ups. The far wall and canals can go dark; never turn the playable center into a black vignette.
3. **Materials respond differently.** Wet stone gets sparse stepped specular pixels; bronze gets a warm edge and a dark body; water receives broken reflected stripes only beneath a source. Glass/steam may have an emissive edge, not a giant opaque halo. Cold fill on the player keeps their silhouette continuous through warm pools.
4. **Color scripts, not blanket tints:** Cistern: cyan reflection below, amber doorway above; Foundry: orange furnace on an offset wall, readable gray route; Archive: tall violet window shaft and small brass lamp; Crypt: bone-white door pools against green-black bays; Boiler: editorial cool steam bands against small copper gauges; Market/Landing: honey shop pool, dark stalls; Shrine: restrained jade spill; Forge: warm anvil endpoint; Bell Chamber: one high shaft across the boss approach.

## Proposed renderer design

Keep emitter data and masks render-only. Start `lightingPalette.ts` (ambient floor/ceiling, key, rim and emissive caps) and `roomLighting.ts` (authoring and compositing) next to existing scenery. Anchor lamps to the same world positions used to paint physical fixtures. A lamp definition has position, height, radius/shape, palette, receiver groups, and a shadow/animation policy. Large room ornaments and gate jambs reuse the existing silhouette/height calculations; doors invalidate the cache only when opening state changes.

1. **Backing plate:** Draw cached unlit room artwork and material groups (walkable stone, raised faces, water). No broad geometry recoloring at draw time.
2. **World light:** Bake a room-local ambient/local-light texture and directional occluder silhouettes; start at half logical resolution (400×224 per viewport, approximately 0.34 MiB per RGBA surface). Compose in a small shared offscreen buffer. Use stepped falloff levels and integer sampling so illumination keeps the sprite grain. Cache chunks by art/geometry/gate state, palette and render scale; evict outside the stream window.
3. **Actors:** Sample the room light consistently at the feet; add a restrained warm/cool edge without tinting whole sprites black. Keep height-driven shadows below feet. Player, hostile projectiles and enemy telegraphs retain a minimum contrast treatment. Avoid per-sprite pixel reads; sample the analytical anchor field or a coarse cached grid.
4. **Dynamic/emissive:** Limit decorative glints, impact light and reflections to a few short-lived sources intersecting the camera. Bolt and spell cores, warning outlines, the HUD, and adaptation text composite last, ungraded. Cosmetic flashes can be reduced without affecting timings or danger shapes.
5. **Fallback:** Provide Standard and Simplified lighting plus brightness calibration, with no shadow animation in reduced-motion mode. Simplified uses static masks plus the same gameplay cues. Only consider WebGL2 render textures if the Canvas profiling targets fail after batching and caching; no physics port.

## Sequence and gates

| Pass | What gets built | What must pass before expanding |
|---|---|---|
| 0. Baseline | Capture identical camera poses in Cistern, Foundry, Archive and Bell Chamber; add a stress view with multiple enemies, warnings, pillars and a gate. Log room-render timing on Desktop Edge at 1080p and phone-sized viewport/device. | These images and timing traces exist; do not compare different rooms or camera positions. |
| 1. Vertical slice | Cistern plus Foundry: one authored key per room, physical sources, seam-correct occlusion, wet-stone response, stable player exposure; no bloom. | A grayscale still shows the player, enemy, gate and active hazard at a glance. A moving clip has no crawling seams or light leaking through unopened gates. Readability remains with effects off. |
| 2. Roster and transitions | Roll out palettes and anchors to all themes, Landing, Shrine/Forge and the boss. Make light independent of geometry/collision. | Side-by-side with the old build at 320/390 CSS px and 1080p. Mask builds on room/gate changes only; big fights still read in grayscale and common color-vision simulations. Test tall rooms and accelerated crossings. |
| 3. Finish and budget | Selective reflection glints, reduced-motion and brightness controls, debug receiver/mask views and stable screenshots. | Initial goals, not measured claims: 60 fps on test desktop, at least 30 fps on representative low-power hardware, at most +3 ms p95 lighting cost after warmup, and no steadily growing cache during a long run. Run replay/hash regression checks; leave the study visual baseline available. |

**First pass I’d build:** amber gate and cyan canal in the Cistern, paired with one hot furnace pool and dark machinery in the Foundry. If those rooms still read as flat colored tiles in grayscale or make attacks harder to see, fix the light shapes before adding any effects or rolling it out.
