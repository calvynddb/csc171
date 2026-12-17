# rig3d actors

Each `actors/<id>.js` default-exports `{ id, cell, foot, rows, build(), pose(model, row, t) }`.
`actors/player.js` is the reference. API comments are in `core.js`. Style approved by the user.

Build and review: `node scripts/art/rig3d/build.mjs <id>`, then look at
`production/qa/evidence/sprites/rig3d/<id>-view.png` (rows facing south-east, last row: idle in 8 directions).
Never use `--install`; the integrator does that.

- Units are logical game pixels. One art pixel = 1.5 units (`PIXEL`), so detail under 2 units vanishes.
- Faces +Z, left side +X. Ground is y=0 (the renderer drops the lowest point of `model.grounded` to it).
- `cell`/`foot` are art pixels. Height guide (units tall / cell / foot):
  tiny 20 / [32,32] [16,26]; small 36 / [48,48] [24,38]; medium 52 / [64,64] [32,52];
  large 68 / [80,80] [40,66]; boss 120 / [128,128] [64,108].
  Long creatures may use a wider square cell. The build must print `ok`, not `CLIPPED`.
- Enemy rows: `idle walk telegraph active recover death hop land`. Bosses: `idle walk telegraph active recover death`.
  Loops (idle, walk): t in [0,1), must join. Others: t in [0,1].
  telegraph ends in the held warning pose; active starts from it; recover ends in idle pose;
  death ends lying/collapsed; hop is a leap (use `model.lift`); land is squash, rebound, settle.
- `pose` must reset every transform it ever changes (rows render in sequence).
- Motion: anticipation, easing (`ease`, `span`), overshoot, loose parts lagging.
- Silhouette first: each actor must be recognisable at 1x from every direction. Big simple shapes,
  strong value contrast on a dark teal-grey floor. No red or orange-red on bodies (reserved for danger).
  Telegraph must read clearly: big pose change plus brighter glow (eyes/weapon).
- Designs, personalities and attack poses: `design/art/gemini-generate-all.txt`.
