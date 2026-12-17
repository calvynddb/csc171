# Below the Bell: title art

`bell-cistern.svg` is the original pixel-art master: 480x270, integer-coordinate stepped paths, hand-authored. Self-contained, with no external images, fonts, text or third-party material.

## Composition
- One asymmetric hero: the bell, centred at x=326 (68%), spanning y=56 to 206. Arch, oculus, yoke beam and light shafts all point to it.
- Left 40% (x<192) is shaded to near-black for the live title and menu. It holds only quiet shapes: vault rib, broken column, roots.
- Depth, back to front: masonry wall, great arch, receding arcade, piers, bell, water and steps, lantern bearer, dark foreground silhouettes.
- The lantern bearer gives scale and is the only warm point besides the bronze.

## Value and colour
- Cool teal for air and stone, umber for timber and foreground, bronze reserved for the bell, its reflection and the lantern.
- Brightest values: oculus, bell gloss, falling water. Darkest: foreground and title side.
- Bell volume is stepped bands (teal bounce, core shadow, key, gloss, rim), not gradients.

## Surface story
Verdigris drips from the mouldings, barnacles crowd the lip and left flank, a crack climbs from the sound bow, weed hangs below. Reflections are separate broken dashes that thin with depth. Plain bosses replace inscriptions: no runes or glyphs.

## Use
`preserveAspectRatio="xMidYMid slice"` fills the container. Aspects narrower than 16:9 crop both sides, so set the background position toward the right (about 68%) on portrait layouts. Scale by whole multiples (x2, x3, x4) for the cleanest pixels.

## Motion
`bell-cistern-motion.svg` is an animated copy of the master (embedded CSS only; later art edits to the master must be copied over). Bell and architecture stay still. Added: a gold light crossing the shoulder (11s), a 1px clapper shift (8s), six water glints (7s) and three phased lip drops with ripples (6s), all in whole-pixel steps. `prefers-reduced-motion: reduce` turns every animation off, leaving the static picture.
