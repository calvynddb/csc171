# Motion direction: Below the Bell

**Rule:** Every motion communicates an intention or a state. Read it at in-game scale, with particles off, before increasing brightness or adding detail. Use silhouette, center of mass, limbs, attached equipment, cloth and hair in that order. Rest is a pose. Do not add motion to a surface whose stillness keeps combat readable.

## Combat motion

- **Actors** load visibly, commit with the full silhouette, and settle into a different shape. Fast bodies coil and travel through a narrow line; heavy bodies plant and follow through; ritual bodies gather before releasing. The authored rig still controls anatomy and local gestures. The pose layer adds individual weight transfer and shape change before the existing foot anchor is resolved.
- **Player** weapons are distinct: Bell Sling arcs; Reed braces; Fan opens laterally; Lance lunges; Mortar hunkers and recoils; Chakram winds across the body and regains balance on catch. The pose peak uses the existing strike frame, not a new action timer. Existing movement, collision, and shot timing are untouched.
- **Bosses** keep distinct mass. The Choir staggers the hanging bodies around planted posts; Flood Smith loads and crashes with the hammer without pushing it through the atlas boundary. Warden and Mudskipper retain the hand-tuned Cistern pilot. The shopkeeper's offer comes through the torso, head and outstretched arm, not a blinking highlight.

## Environmental meaning

| Element | What its motion tells the player |
| --- | --- |
| Gate and bell | The gate's existing travel displays a state change; the bell's sway and toll acknowledge an action. |
| Rack and shrine | The selected item lifts as a whole, and has the larger silhouette. Unselected offerings wait. Used pedestals lose their signal. |
| Spikes and steam | A compressed warning is physically smaller than the release. Never fake a safe gap in the active hazard. |
| Crumble and jet | Debris falls into broken tiles; the jet has a directional pressure core. Both keep their current sim-defined boundaries and states. |
| Clapper and tide | The Clapper is continuously active; its actual arm is the cue. Tide foam follows the actual waterline. |
| Equipment, projectiles, pickups and impact effects | Weapon motion follows the body or projectile path; feedback belongs to impact or acquisition. Preserve distinct hazard and reward shapes and don't add a second attention cue to a moving object. |
| Rooms, floor, props and portraits | Readable material, depth and purpose come first. Static fixtures are intentionally still; ambient motion remains below hazards, interactions and characters. |

## Review gate

Confirm all eight facings, no clipping, same atlas cells/rows/frame counts and no fighting with the environment at gameplay zoom. Inspect real-time combat and slow atlas playback separately. Render-only fixtures must leave the live simulation tick unchanged. Replays and study rules do not change; never run held-out study seeds. Reduce the overlap of effects before asking animation to solve a noisy shot.
