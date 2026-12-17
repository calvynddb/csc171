# Letter-map actor pipeline

Author only `<id>.mjs` in this directory. Export `parts` (named rectangular letter-grid strings) and `poses` (a table of rows). Layers are painted in array order. Each layer names a `part`, integer `x` and `y` offsets from the cell's top left, and optional `mirror: true` for a horizontal flip inside that part's rectangle. Leave one pixel around visible parts for the outline. Leading indentation and blank lines around a map are ignored; use `.` for every transparent pixel inside it. Case matters; Greek palette keys are single characters.

```js
export const parts = {
  block: `
    XXYY
    XXYY
    XXXX
    XXXX
  `,
};
export const poses = {
  idle: [{ hold: 12, layers: [{ part: 'block', x: 30, y: 52 }] }],
  // Supply every other manifest row too, with holds totaling 12 per row.
};
// Optional integer shadow radius; default is one fifth of the cell width.
export const shadow = 12;
```

This block is a format example, not actor art. Hand-author lighting, material tones, internal lines, and pose changes. The pipeline outlines the assembled silhouette once: ink on its bottom/right, darkest material tones on top/left. It adds no automatic shading. Parts and offsets own the hop, squash and smear poses. The shared rig supplies death dissolve, warning flash, and a ground-shadow ellipse; its letter-map mode snaps effects to the master palette and leaves authored shading alone.

## Palette letters

The following keys run dark to light, exactly matching the ramps and hex values in [palette.mjs](../palette.mjs). `.` is transparent. No custom colors or antialiasing.

| Material | Keys, dark to light |
| --- | --- |
| Ink | `A B` |
| Slate stone | `C D E F G H` |
| Warm stone | `I J K L M N` |
| Tide teal | `O P Q R S T U` |
| Player cloak | `V W X Y Z` |
| Brass / bell | `a b c d e f` |
| Leather / skin | `g h i j k` |
| Bone | `l m n o p` |
| Rust / iron | `q r s t` |
| Arcane violet | `u v w x y` |
| Abyss blue | `z α β γ δ` |
| Bio glow | `ε ζ η θ` |
| Danger, reserved | `ι κ λ μ ν` |

Danger is reserved for telegraphs, enemy projectiles, hit flashes and telegraph rims. Follow the full craft rules in [sprite-direction.md](../../../design/art/sprite-direction.md).

## Rows and frames

`public/sprites/manifest.json` is authoritative for cell size, feet anchor, row order and frame count; do not edit it as a painter. Every listed row requires exactly **12 output frames**. Use holds to repeat key poses; for example idle has 4 poses held 3 frames each, walk has 6 held 2 each. Missing/extra rows and incorrect hold totals fail the build. The current manifest's swarmling cell is **32×32**, so follow that manifest cell rather than assuming every enemy is 64×64.

| Actors | Required rows, in order |
| --- | --- |
| player | idle, walk, dodge, fire, death |
| All 15 enemies | idle, walk, telegraph, active, recover, death, hop, land |
| keeper, matron, choir | idle, walk, telegraph, active, recover, death |
| shopkeeper | idle, talk, happy |

Section 5's unique-pose targets: idle 4; walk 6; player dodge 4, fire 3, death 6; enemy telegraph 3, active 2–3, recover 3, hop 4, land 3; boss telegraph 4, active 3, recover 3, death 8. For enemy death author collapse poses and let the rig dissolve. Use explicit holds totaling 12, including the final telegraph hold. Approval of idle comes before painting animation.

## Build and review

Run from the repository root:

```sh
node scripts/art/build-actor.mjs warden --out production/qa/evidence/sprites/warden-candidate.png
node scripts/art/review-sheet.mjs warden
# Optional custom review destination:
node scripts/art/review-sheet.mjs warden --out production/qa/evidence/sprites/warden-review-v2.png
# Tiny placeholder pipeline check, with temporary files only:
node --test scripts/art/actors/pipeline.test.mjs
```

The builder defaults to `public/sprites/<id>.png` when `--out` is omitted, but **refuses to overwrite any existing output**. Use a fresh candidate path for each build; replacement of shipped art is a separate reviewed step. No production actor maps ship with this pipeline.

Build checks reject unknown letters, nonrectangular maps, fractional offsets, cell clipping, off-palette pixels and more than 3 orphan pixels per authored pose or finished frame. An orphan here means an opaque pixel with no opaque neighbour in its eight surrounding cells; the stricter tone-cluster and glint rules still need art review. Final dissolve frames must also pass this check.

Review reads the candidate directly from its source module without writing a public sprite. It writes `production/qa/evidence/sprites/<id>-review.png`: all rows at 4×, idle at 1× on six theme floors with normal/dark lighting, a black silhouette lineup against every shipped actor, and idle beside the final telegraph (or a no-telegraph label). Floor motifs and quantized light are local review studies using the renderer's theme hues, not a captured game scene. Keep an in-game screenshot alongside the review sheet for the final in-situ checklist. Review never changes renderer or simulation code.
