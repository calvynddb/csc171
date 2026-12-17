# Below the Bell: Sprite Production Prompts for Gemini

This document lists every sprite and animation the game needs, with a ready-to-paste prompt for each one. It is written for an image model (Gemini) that you will drive by hand, one asset at a time, and then clean up in a pixel editor.

Status: draft of 2026-12-06. Names, sizes and frame counts come from the code in `src/crawler/` (`content.ts`, `art.ts`). Anything marked **inferred** was not stated in the design and was guessed from the enemy's stats or name; check it before you spend image credits on it.

## 0. Read this first: what an image model can and cannot do

Image models are good at a single attractive picture and weak at exact pixel grids and frame-to-frame consistency. A request for "an 8-frame walk cycle at exactly 32 by 32 pixels" will usually come back as a nice picture whose pixels are not on a grid, whose frames drift in size and colour, and whose character changes slightly in every frame. Plan for that:

1. **Generate large, then reduce.** Ask for pixel-art-style art at a large working size (a multiple of the final size, see section 2), then shrink it with nearest-neighbour scaling in a pixel editor (Aseprite, LibreSprite or Pixelorama), and hand-fix.
2. **Lock the character first.** For each actor, generate one approved "reference sheet" image before any animation. Every animation prompt then attaches that reference image and says "same character, same palette, same proportions".
3. **Animate one state at a time**, with the reference attached, and ask for the frames in a single horizontal strip so the lighting and size stay consistent within the strip.
4. **Expect to clean up.** Budget time for: removing the background, snapping to the palette, fixing stray anti-aliased pixels, and aligning every frame to the same foot position (the anchor point).
5. **Reject drift.** Use the checklist in section 9. A frame that fails it gets regenerated or hand-painted.

If a prompt keeps failing, the fallback is to ask Gemini for a single clean frame (the "key pose"), and build the in-between frames by hand or by shifting and mirroring pixels in the editor. The game already animates with small body offsets (lean, stride, bob), so a good key pose per state plus two or three small shifts is acceptable.

## 1. Game facts the artist needs

- Game: a top-down 2D roguelike dungeon shooter. The player descends north through flooded stone rooms under a fictional Philippine riverside town. Bell machinery, brass, jade and shell colours. The mood is quiet, damp and slightly eerie, never gory.
- View: overhead three-quarter view (the camera looks down at about 45 degrees, like *Link's Awakening* or *Soul Knight*). Actors are drawn standing, seen from slightly above. The game mirrors a sprite horizontally for left and right, so **every actor is drawn facing right** and there are no separate left frames.
- The game canvas is 800 by 448 logical pixels, scaled up by a whole number to the screen. One logical pixel is one art pixel. Do not draw detail smaller than one pixel and do not use sub-pixel anti-aliasing.
- Enemies enter by hopping out of water channels on the left and right sides of the room, flying in an arc and landing. This is why enemies need `hop` and `land` animations.
- Lighting: soft teal-dark ambient light with warm lantern light (amber). Light comes from the upper left; shadows fall down and to the right. Every actor has a soft elliptical ground shadow drawn by the game, so **do not paint a ground shadow into actor sprites**.
- Content rating: all ages. No blood. Defeated enemies dissolve into ripples, bubbles and shell dust.

## 2. Technical specification for every file

| Item | Rule |
| --- | --- |
| Final format | PNG, 32-bit with transparent background, no embedded colour profile. |
| Scaling | Final files are at native size (1 art pixel = 1 file pixel). Never ship upscaled sprites. |
| Working size | Ask Gemini for the large size, then reduce. Use 8 times the final size when it will accept it (a 32 by 32 sprite is requested as 256 by 256), otherwise 4 times. |
| Anti-aliasing | None. Every pixel is fully opaque or fully transparent. Edges are hard. |
| Outline | One-pixel dark outline in the outline colour `#20242b` around every actor and prop, on the outside edge. Inner lines use a darker shade of the local colour, not black. |
| Shading | Three tones per material (shadow, base, highlight), light from the upper left. Add one extra accent tone at most. |
| Palette | Draw from the shared game palette in section 3. At most 16 colours per actor, including the outline. |
| Facing | Right. |
| Anchor point | Centre of the feet at the bottom-centre of the cell, 3 pixels above the bottom edge. Keep it in the same place in every frame of an actor. |
| Cell size | 32 by 32 for normal actors, 16 by 16 for the swarmling, 64 by 64 for bosses, 32 by 32 for items and icons unless noted. |
| Sheet layout | One PNG per actor. One row per animation state, in the order listed for that actor. Frames run left to right with no gaps and no margin. Unused cells are fully transparent. |
| Frame timing | The game plays frames evenly across the state's duration. The frame counts below are the ones the engine already expects. |

Frame counts per state (from the engine, `FRAMES` in `src/crawler/art.ts`):

| State | Frames | Meaning |
| --- | --- | --- |
| idle | 3 | Standing, a slow breathing or bobbing loop. |
| walk | 4 | Moving, a loop. |
| dodge | 4 | Player only: a quick low roll or slide. |
| fire | 3 | Player only: weapon kick when shooting. Does not loop. |
| telegraph | 3 | Enemy winds up an attack. This is the warning the player reacts to; it must be readable. |
| active | 4 | The attack itself. |
| recover | 3 | Enemy is exposed and slow after attacking. |
| death | 4 | Does not loop. The last frame holds. |
| hop | 4 | Enemy arc through the air from the water to the landing. |
| land | 3 | Landing impact and settling. |

## 3. Shared palette

These are the colours the existing game art already uses. New sprites must sit next to the current tiles and HUD, so use them as your base and derive shades from them.

| Role | Hex | Notes |
| --- | --- | --- |
| Outline / deepest dark | `#20242b` | Outline colour. |
| Shadow stone | `#444849` | Cool dark grey. |
| Steel | `#6d7479` and `#b9c0c2` | Armour shadow and light. |
| Brass | `#c89051` | Bell metal base. |
| Gold highlight | `#f2c77a`, `#ffd492`, `#fff3c2` | Brass lights, lantern glow. |
| Jade teal | `#5fb3a8`, `#3f8f85`, `#a4ebce` | The player's and tide's colour: base, shadow, highlight. |
| Tide water | `#7ad1bf` | Water highlight. |
| Cloth violet | `#8d6fb0` | Casters and the Matron. |
| Moss green | `#58715f` | Acolyte robes, moss. |
| Rust / terracotta | `#b5523f`, `#ff967a` | Warm danger colour, enemy projectiles, swarmlings. |
| Wood brown | `#7a5a3c`, `#96603d` | Handles, crates, mortar. |
| Pale bone | `#d9d2b0`, `#fff1cd` | Eyes, shells, masks. |
| Cornflower blue | `#6f8fd6` | Diver suit. |
| Dusty rose | `#c58c8c` | Net Weaver. |
| Night blue | `#2b3a4a`, `#151a1c`, `#22323e` | Deep shadow, water depth. |
| Floor stone | `#34444e`, `#3a4a53`, `#3c4b53`, `#344550` | Floor tiles. |

## 4. The style preamble (paste at the start of every prompt)

Paste this block as the first paragraph of every prompt. It is long on purpose; image models forget the style unless it is repeated each time.

```
STYLE PREAMBLE
Create original pixel art for a top-down 2D roguelike dungeon game. The setting is a flooded stone dungeon under a fictional Philippine riverside town, with bell-machinery, aged brass, jade-teal water and damp mossy stone. Mood: quiet, damp, slightly eerie, all ages, no blood.
View: overhead three-quarter view, as if the camera looks down at about 45 degrees (like Link's Awakening or Soul Knight). The character stands upright and is seen from slightly above. The character faces RIGHT. Light comes from the upper left, so shadows fall to the lower right. Do NOT draw a ground shadow under the character.
Pixel rules: strict hand-made pixel art. No anti-aliasing, no blur, no gradients, no dithering unless I say so, no glow, no smoothing. Every pixel fully opaque or fully transparent. A one-pixel outline in very dark blue-grey (#20242b) around the outside of the character. Inside the character use three tones per material (shadow, base, highlight) and at most 16 colours in total. Chunky readable silhouette, large head and clear eyes, strong shape language so the character is identifiable at a size of 32 by 32 pixels.
Background: a single flat solid magenta (#ff00ff) so I can key it out. No scenery, no floor, no text, no watermark, no border, no frame.
Palette to stay close to: outline #20242b, shadow stone #444849, steel #6d7479 and #b9c0c2, brass #c89051 with highlights #f2c77a and #fff3c2, jade teal #5fb3a8 with shadow #3f8f85 and highlight #a4ebce, water #7ad1bf, violet #8d6fb0, moss green #58715f, rust #b5523f and #ff967a, wood #7a5a3c, pale bone #d9d2b0 and #fff1cd, blue #6f8fd6, dusty rose #c58c8c.
```

## 5. The workflow, step by step

For each actor (player, enemy, boss, shopkeeper):

1. **Reference sheet.** Use the actor's "Reference prompt" below. Ask for four variations if the tool offers it. Pick one. This is the approved design. Save it as `reference.png` in the actor's folder.
2. **Key pose per state.** For each state, attach `reference.png` and use the "Animation prompt" template in section 6 with that state's frame notes. Ask for a single horizontal strip of N frames.
3. **Clean up** in the pixel editor: remove the magenta, reduce to the final size with nearest-neighbour, snap colours to the palette, fix outlines, align feet to the anchor.
4. **Assemble the sheet** in the row order for that actor and export to `public/assets/sprites/<id>.png`.
5. **Write the manifest entry** (section 10).
6. **Check** with the checklist in section 9.

Keep one chat per actor so Gemini keeps the reference in context. If the character starts drifting, start a new chat and re-attach the reference.

## 6. The animation prompt template

Use this for every state of every actor. Replace the bracketed parts.

```
[STYLE PREAMBLE]

Attached is the approved reference of [ACTOR NAME]. Keep exactly the same character: same silhouette, same proportions, same colours, same outline, same level of detail.

Draw the "[STATE]" animation as a sprite strip: [N] frames side by side in one horizontal row, left to right, each frame in its own square cell of equal size ([CELL] by [CELL] pixels at final size, drawn at [WORKING] pixels per cell), with no gaps and no overlap. The strip must be [N times WORKING] wide and [WORKING] tall. Every frame shows the character in the same size, with the feet centre at the same spot at the bottom centre of its cell, so that the frames line up when played in sequence.

Frame by frame:
[FRAME NOTES, one line per frame]

Timing and feel: [FEEL]
The animation [loops | does not loop].
Remember: facing right, no ground shadow, flat magenta background, hard pixel edges, no blur.
```

## 7. Player

Cell 32 by 32. Rows, in order: idle (3), walk (4), dodge (4), fire (3), death (4). Output `public/assets/sprites/player.png`, 4 frames wide by 5 rows tall, so 128 by 160 pixels.

**Character brief.** The Bell-Ringer: a young person in a hooded jade-teal rain cloak, a brass-banded waist, dark leather boots, and a small brass hand-bell charm hanging at the belt. A wide woven reed hat is pushed back, so the face shows: warm brown skin, dark hair, determined eyes. They carry the current weapon in the right hand (the weapon is drawn separately by the game, so the hands hold nothing in the sprite; leave the right hand slightly forward and open). The cloak is the strongest colour, so the player reads clearly against the stone.

**Reference prompt.**

```
[STYLE PREAMBLE]

Character reference sheet for the player character "the Bell-Ringer", on one canvas 256 by 256 pixels (final size 32 by 32). One single character facing right, standing neutrally, full body. A young person in a hooded jade-teal rain cloak (#5fb3a8 base, #3f8f85 shadow, #a4ebce highlight), brass bands at the waist (#c89051, #f2c77a), dark leather boots, a small brass hand-bell charm hanging at the belt. A wide woven reed hat pushed back on the head so the face is visible: warm brown skin, dark hair, determined eyes. The right hand is forward and open (it will hold a weapon that is added later); the left hand is relaxed. Readable at 32 by 32 pixels.
```

**Frame notes by state.**

- **idle (3 frames, loops).** Frame 1: neutral. Frame 2: the whole body drops one pixel and the cloak hem lifts a pixel (breathing in). Frame 3: back to neutral with the bell charm swung one pixel. Feel: slow, calm, about one second per loop.
- **walk (4 frames, loops).** Frame 1: contact, left foot forward, cloak trails back one pixel. Frame 2: passing pose, body rises one pixel, feet together. Frame 3: contact, right foot forward. Frame 4: passing pose again. Feel: brisk, a small bob. The hat and bell charm sway slightly behind the motion.
- **dodge (4 frames, does not loop).** Frame 1: crouch and lean forward, cloak whipped back. Frame 2: low horizontal slide or roll, body about half normal height, a bubble of water spray (a few pale-teal pixels) behind. Frame 3: still low, rolling out, cloak flaring. Frame 4: rising back to standing. Feel: fast and slippery. The player is invulnerable here, so the body can look slightly translucent only in your head; keep the sprite solid.
- **fire (3 frames, does not loop).** Frame 1: the weapon arm pulls back one pixel and the body leans back one pixel. Frame 2: the arm snaps forward, body leans forward one pixel, a small pale-gold muzzle flash of 3 to 4 pixels at the hand. Frame 3: recovering to neutral. Feel: a crisp kick of about 0.15 seconds. The muzzle flash is also drawn by the game, so keep it tiny or omit it.
- **death (4 frames, does not loop, the last frame holds).** Frame 1: flinch back, eyes squeezed shut. Frame 2: knees give way, hat falls off. Frame 3: slumps forward, the cloak settles around. Frame 4: lying folded on the ground in a small low shape, a few teal bubbles above. Feel: soft and sad, not violent.

## 8. Enemies

Each enemy is a 32 by 32 actor (the swarmling is 16 by 16) with these rows, in order: idle (3), walk (4), telegraph (3), active (4), recover (3), death (4), hop (4), land (3). That is 8 rows by up to 4 frames. Output size 128 by 256 pixels (swarmling: 64 by 128).

Design notes shared by all enemies:

- Enemies must be told apart by silhouette first, colour second. Keep each silhouette unique.
- The telegraph pose is the player's warning. It must be exaggerated: a clear wind-up, a flash of the warning colour (rust `#ff967a`) on the weapon or mouth, or the body visibly swelling or drawing back.
- The hop animation shows the enemy leaping out of the water: frame 1 crouched with water streaming off, frames 2 and 3 airborne with the body stretched along the arc and water drops falling, frame 4 beginning to descend. The land animation shows the impact: frame 1 squashed low with a small ring of dust and water droplets, frame 2 rebounding, frame 3 settled.
- The death animation is a dissolve into ripples, bubbles and shell dust, ending with a few teal bubbles and a faint ring. No gore.
- **Inferred:** the exact attack of each enemy was not written down in the design. The notes below are inferred from the enemy's stats and counters in `content.ts`. Confirm them before generating.

Each enemy below gives: role, silhouette, colours, state notes, and a reference prompt. Use the template in section 6 for the state prompts, filling the frame notes from the table of that enemy plus the shared notes above.

### 8.1 Mudskipper (`mudskipper`)

Cheap melee runner. Hit points 34, speed 95, telegraph 0.55 s, active 0.42 s. Weak to the Shell Fan, Silt Mortar and Wake Step. Counters strafing and range.

- Silhouette: a wide, low, fat amphibian, wider than it is tall, with big bulging eyes on top of the head and short front fins used as arms. Currently drawn in brass `#c89051` with pale eyes.
- Colours: brass-orange body (`#c89051`, shadow `#8a5a2e`, highlight `#f2c77a`), pale bone eyes with dark pupils, a pale belly (`#fff1cd`).
- idle: eyes blink on frame 2, throat puffs on frame 3.
- walk: hops forward on its fins in a low skipping motion; body squashes on contact.
- telegraph: rears up and inflates the throat sac, eyes turn rust-red, front fins pull back (the lunge warning).
- active: lunges forward with the mouth open, body stretched long, motion streak of two pale pixels.
- recover: slumped on the ground, panting, tongue out; it is vulnerable here.
- death, hop, land: shared notes.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Mudskipper", canvas 256 by 256 pixels (final size 32 by 32). A wide, low, plump amphibian wider than it is tall, facing right. Brass-orange skin (#c89051 base, #8a5a2e shadow, #f2c77a highlight), a pale cream belly (#fff1cd), two big bulging pale eyes on top of the head with dark pupils, a wide mouth, and short front fins that it uses like arms. Wet-looking highlights on the back. Friendly but threatening, like a cheerful pest. Silhouette must clearly read as a low round frog-like shape.
```

### 8.2 Warden (`warden`)

Slow armoured melee brute. Hit points 70, speed 70. Weak to the Silt Mortar, Tide Chakram and Wake Step. Counters sustained fire and bank shots.

- Silhouette: a tall rounded-shield figure; mostly a huge helmet and shoulders, nearly square. Drawn in steel greys with a slit visor.
- Colours: steel (`#6d7479`, `#b9c0c2`), dark visor slit, brass rivets, a stripe of teal moss at the base.
- idle: a slow shift of weight, visor glints on frame 2.
- walk: heavy stomp, the whole body drops one pixel on each step.
- telegraph: lifts a huge steel shield overhead, visor glows rust, a spark on the rim.
- active: slams the shield down in front, a flat shockwave line on the ground (three pixels).
- recover: leans on the shield, helmet tilted, exposed back.
- death: armour plates fall apart into the water as the shell dust rises.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Warden", canvas 256 by 256 pixels (final size 32 by 32). A heavy square-shouldered armoured guard facing right: a huge rounded steel helmet with a narrow dark visor slit, a very broad body, and a large steel tower shield held in front. Steel greys (#6d7479 shadow, #9ba3a6 mid, #b9c0c2 highlight), brass rivets (#c89051), a slight teal moss stain at the bottom. Slow and immovable. The silhouette should be nearly a rounded rectangle, the widest of all small enemies.
```

### 8.3 Caster (`caster`)

Ranged magic user. Hit points 40, speed 92, telegraph 0.8 s. Weak to the Echo Bell, Reed Blowpipe and Brine Lance. Counters closing in and burst damage.

- Silhouette: a tall, tapering robed figure in a pointed hood, a staff with a glowing gold tip on the right side.
- Colours: violet robe (`#8d6fb0`, shadow `#5d4478`, highlight `#b79fd0`), pale face hidden in shadow with two small bright eyes, gold staff tip (`#f2c77a`).
- idle: robe hem sways, staff tip pulses on frame 2.
- walk: glides rather than walks; the hem trails and the body bobs gently.
- telegraph: raises the staff, the tip swells to 6 pixels and turns rust-red, a ring of three small sparks gathers.
- active: thrusts the staff forward, a bolt leaves the tip (the projectile is drawn separately).
- recover: lowers the staff, the tip dims, shoulders slump.
- death: robe collapses to the floor and the hood empties into a puff of violet mist.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Caster", canvas 256 by 256 pixels (final size 32 by 32). A tall tapering robed figure in a pointed hood, facing right. Violet robe (#8d6fb0 base, #5d4478 shadow, #b79fd0 highlight), the face hidden deep in the hood with two small bright pale eyes, a long wooden staff held on the right with a glowing gold tip (#f2c77a). Frayed hem that trails as if floating. Mysterious and cunning. The silhouette is a tall narrow triangle with a staff sticking out.
```

### 8.4 Lamprey (`lamprey`)

Very fast, fragile, melee. Hit points 22, speed 150, telegraph 0.4 s. Weak to the Shell Fan, Wake Step, Silt Mortar. Counters range, standing still and sustain.

- Silhouette: a long thin eel that is vertical in its idle pose, a round sucker mouth ringed with tiny teeth. Drawn in teal.
- Colours: teal body (`#5fb3a8`, shadow `#3f8f85`, belly `#a4ebce`), pale eyes, a ring of pale teeth in the mouth.
- idle: body undulates in an S curve, mouth opens and closes slowly.
- walk: fast wriggle, a travelling S wave along the body.
- telegraph: coils back into a tight spring, mouth wide with the teeth ring visible and a rust-red glint in the throat.
- active: darts forward, body straight like an arrow, a pale streak behind.
- recover: limp and curled, sucker mouth gasping.
- death: uncoils and goes limp, then ripples away.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Lamprey", canvas 256 by 256 pixels (final size 32 by 32). A long thin eel-like creature, a vertical S-shaped body, facing right, with a round sucker mouth full of a ring of tiny pale teeth and two small pale eyes. Teal skin (#5fb3a8 base, #3f8f85 shadow), a pale mint belly stripe (#a4ebce), a wet glossy highlight. It looks fast even when standing still. Silhouette: a thin curved S-shape, clearly different from the round enemies.
```

### 8.5 Acolyte (`acolyte`)

Support caster that does no direct damage (damage 0, ranged). Hit points 46, speed 55. Weak to the Brine Lance, Silt Mortar and Echo Bell. Counters burst and sustain. **Inferred:** it buffs or heals other enemies from a distance.

- Silhouette: a stout hooded monk with a swinging brass censer (a hanging incense burner) on a chain at its right.
- Colours: moss-green robe (`#58715f`, shadow `#3b4d40`, highlight `#7d9a82`), pale parchment face-mask (`#d9d2b0`), brass censer (`#c89051`, `#f2c77a`) with a wisp of smoke.
- idle: censer swings one pixel, smoke wisp rises.
- walk: slow shuffle, censer swings out.
- telegraph: lifts the censer overhead, it glows gold and smoke thickens, a small gold rune appears above.
- active: swings the censer in a circle, a ring of gold sparks spreads out (the buff pulse).
- recover: censer hangs low, dim and dull, shoulders slumped.
- death: the censer drops and spills embers, the robe collapses.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Acolyte", canvas 256 by 256 pixels (final size 32 by 32). A stout hooded monk facing right in a moss-green robe (#58715f base, #3b4d40 shadow, #7d9a82 highlight), a pale parchment mask with two dark eye holes (#d9d2b0), and a brass censer hanging on a chain from the right hand (#c89051, highlights #f2c77a) trailing a thin wisp of smoke. Calm, devout, creepy. Silhouette: a wide bell-shaped robe with a small circular object swinging at the side.
```

### 8.6 Diver (`diver`)

Ranged enemy with a long recovery (1.4 s). Hit points 38, speed 90. Weak to the Shell Fan, Brine Lance and Silt Mortar. Counters sustain and range. **Inferred:** it fires a harpoon or spits a water jet.

- Silhouette: an old brass-and-steel diving suit with a round helmet and a porthole face, a hose trailing from the back.
- Colours: blue-grey suit (`#6f8fd6` accent, steel `#6d7479`), brass helmet ring (`#c89051`), a mint glass porthole (`#a4ebce`, highlight `#fff1cd`), dark boots.
- idle: porthole glints, small bubbles leak from the helmet valve.
- walk: slow heavy plod in weighted boots, the hose sways behind.
- telegraph: raises a harpoon gun to the right, the porthole glows rust-red, the hose goes taut.
- active: fires the harpoon, recoil pushes the body back two pixels.
- recover: long recovery: tipped back, reloading, a cloud of bubbles.
- death: helmet pops, bubbles stream out and the suit sinks.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Diver", canvas 256 by 256 pixels (final size 32 by 32). An old-fashioned deep-sea diver facing right: a round brass helmet (#c89051, highlights #f2c77a) with a mint-green glass porthole face (#a4ebce, highlight #fff1cd), a chunky blue-grey canvas suit (#6f8fd6 shadow #4a65a8), steel weighted boots, a rubber air hose trailing behind from the back of the helmet, and a short harpoon gun in the right hand. Silhouette: a round head on a bulky body with a hose loop.
```

### 8.7 Silt Mortar (`siltMortar`)

A stationary turret (speed 0). Hit points 44, telegraph 1.1 s. Weak to the Reed Blowpipe, Brine Lance and Tide Chakram. Counters taking cover and standing still. It lobs mud shells.

- Silhouette: a squat clay mortar bowl on a mossy mound, barrel pointing up and right, with a pale eye in the mud.
- Colours: wood and clay brown top (`#7a5a3c`, `#96603d`, dark rim `#3a2a1c`), moss-green mound (`#58715f`), a pale eye (`#fff1cd`).
- It does not walk. Do not draw a walk row: leave row 2 empty in the sheet and mark it unused in the manifest. Its `hop` and `land` still apply when it enters the room.
- idle: the eye blinks, mud bubbles on the mound.
- telegraph (long, 1.1 s): the barrel tilts up, glows rust-red inside, the whole mortar swells and shakes, mud drips.
- active: the barrel fires a recoil kick, a puff of dust and mud, the body sinks one pixel.
- recover: the barrel droops, steam rises, the eye half-closes.
- death: the mortar collapses into a mud puddle with a ripple.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Silt Mortar", canvas 256 by 256 pixels (final size 32 by 32). A stationary living artillery turret facing right: a squat clay mortar with a wide bowl-shaped barrel pointing up and to the right (#7a5a3c base, #96603d highlight, dark rim #3a2a1c), sitting on a mound of wet mossy mud (#58715f), with one large pale eye (#fff1cd) set in the mud at the front. Small bubbles of mud around it. Heavy, patient, grumpy. Silhouette: a squat bowl with a diagonal tube.
```

### 8.8 Mirror Crab (`mirrorCrab`)

Armoured melee enemy that reflects shots. Hit points 60, speed 60. Weak to the Silt Mortar, Tide Chakram and Wake Step. Counters bank shots and sustain (it deflects).

- Silhouette: a wide flat crab with two big claws raised, a polished pale shell on its back.
- Colours: pale reflective shell (`#d9d2b0`, highlight `#fff1cd`), mint claws (`#a4ebce`, `#5fb3a8`), dark legs, small pale eyes on stalks.
- idle: claws open and close slowly, the shell shows a diagonal glint on frame 2.
- walk: sideways scuttle, legs alternating.
- telegraph: claws raised high and the shell tilts toward the player, the shine brightens to white.
- active: claws snap shut forward with a small impact spark.
- recover: claws dangling, shell dulled.
- death: the shell cracks into two halves, the legs curl up.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Mirror Crab", canvas 256 by 256 pixels (final size 32 by 32). A wide flat crab facing right with a polished pale mirror-like shell (#d9d2b0 base, #fff1cd highlight with a diagonal shine), two large mint-teal claws held up (#a4ebce, #5fb3a8, dark #3f8f85), short dark legs, and two small eyes on stalks. Armoured and smug. Silhouette: a wide oval body with two big circles (claws) at the top corners.
```

### 8.9 Net Weaver (`netWeaver`)

Ranged enemy that does no direct damage (damage 0). Hit points 36, speed 70. Weak to the Echo Bell, Reed Blowpipe and Brine Lance. Counters dodging and closing in. **Inferred:** it throws nets that slow or snare the player.

- Silhouette: a spider-like body with eight long thin legs spread wide, a net bundled on its back.
- Colours: dusty rose body (`#c58c8c`, shadow `#8a5560`, highlight `#e8b8b8`), dark thin legs, pale eyes, a pale-silver net (`#d9d2b0`).
- idle: legs twitch in turn, the net sways.
- walk: skittering leg ripple.
- telegraph: rears up on the hind legs, holds a net with the front legs and spins it, the net glows pale.
- active: throws the net forward, legs extended, the thread trailing.
- recover: tangled in its own thread, legs scrambling.
- death: legs fold in, the net unravels.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Net Weaver", canvas 256 by 256 pixels (final size 32 by 32). A spider-like creature facing right with a small round dusty-rose body (#c58c8c base, #8a5560 shadow, #e8b8b8 highlight), eight long thin dark legs spread wide with bent knees, several pale eyes, and a bundle of pale silver net thread (#d9d2b0) on its back. Patient and tricky. Silhouette: a small round body with a wide spidery spread of legs.
```

### 8.10 Swarmling (`swarmling`)

Tiny fast melee (final cell 16 by 16). Hit points 9, speed 140. Weak to the Shell Fan, Silt Mortar, Tide Chakram, Piercing and Wake Step. Arrives in groups. All art is half scale: 16 by 16 cell, 64 by 128 sheet.

- Silhouette: a small round bug-like blob with two tiny wings and a big angry grin.
- Colours: rust red (`#b5523f` base, `#ff967a` highlight), dark outline, tiny pale eyes.
- Keep states simple: reduce frame counts if hand-painting. Minimum: idle 2, walk 2, telegraph 2, active 2, death 3.

```
[STYLE PREAMBLE]

Character reference sheet for an enemy called "Swarmling", canvas 128 by 128 pixels (final size 16 by 16). A very small round bug-like blob facing right with two tiny translucent-looking wings, rust-red skin (#b5523f base, #ff967a highlight), two tiny pale eyes and a wide angry grin. Cute but annoying, drawn with as few pixels as possible. Silhouette: a circle with two tiny wing ticks.
```

## 9. Bosses

Bosses are 64 by 64 cells. Rows in order: idle (3), walk (4), telegraph (3), active (4), recover (3), death (4). Output 256 by 384 pixels. Bosses also need a large portrait for the boss intro (section 12).

**Inferred:** the three bosses are the Bell Keeper (`keeper`), the Matron (`matron`) and the Choir (`choir`). The keeper is the endless-run boss every 10th room. The attack list is chosen by minimax at run time (`champion.ts`), so the visual attack states are generic: telegraph, active and recover must work for any attack, so keep them readable and not too specific.

### 9.1 Bell Keeper (`keeper`)

The guardian of the bell chamber. Drawn today as a gold-crowned brass hulk shaped like a bell.

- Silhouette: a large bell-shaped body, wider at the base, with a crown of small gold spikes or a bell clapper, thick arms holding a hammer or mallet, a stern face under a brass dome.
- Colours: brass (`#c89051`, `#f2c77a`, `#fff3c2`), dark rivets, jade-teal corrosion streaks (`#5fb3a8`), pale eyes.
- idle: slow heave of the whole body, a faint toll shimmer around the dome.
- walk: heavy, rocking steps, the body tilts side to side.
- telegraph: raises the mallet high, the dome glows, three concentric bell-wave lines gather at the base.
- active: slams the mallet, a ring of three sound-wave arcs radiates (also drawn by the game; keep your arcs short).
- recover: the mallet drags, steam vents from the seams, the head drops.
- death: the bell cracks open along a seam, brass flakes fall, the clapper tolls once (silent in art), a bright mint flash.

```
[STYLE PREAMBLE]

Boss reference sheet for "The Bell Keeper", canvas 512 by 512 pixels (final size 64 by 64). A towering guardian shaped like a great bronze bell, facing right: a wide flared base, a domed brass head with a stern pale-eyed face, a crown of small gold spikes (#f2c77a), thick brass arms, and a huge wooden-handled bronze mallet held in the right hand. Aged brass (#c89051 base, #8a5a2e shadow, #f2c77a and #fff3c2 highlights), rivets, and streaks of jade-green corrosion (#5fb3a8). Imposing, solemn, ancient, not scary-gory. Silhouette: a big bell shape with a mallet.
```

### 9.2 The Matron (`matron`)

A violet-robed mother figure with many arms. **Inferred:** summons helpers.

- Silhouette: a large wide cloaked figure with a veil, several thin arms raised, a hem fringed with small hooks.
- Colours: violet (`#8d6fb0`, `#5d4478`, `#b79fd0`), dusty-rose details (`#c58c8c`), dark hem, pale eyes behind the veil.
- idle: the veil breathes, the extra arms sway slightly out of sync.
- walk: glides, the hem fringe trails.
- telegraph: all arms rise and fan out, small violet motes gather.
- active: arms sweep forward and release a wave (projectiles drawn by the game).
- recover: arms hang, the veil sags.
- death: the cloak collapses into a pile and the motes drift away.

```
[STYLE PREAMBLE]

Boss reference sheet for "The Matron", canvas 512 by 512 pixels (final size 64 by 64). A large wide veiled matriarch facing right, in a huge violet cloak (#8d6fb0 base, #5d4478 shadow, #b79fd0 highlight) with a hem fringed with tiny hooks, a veil over the face with two pale glowing eyes, and four slender arms spread wide with dusty-rose gloves (#c58c8c). Elegant, maternal, unsettling, not gory. Silhouette: a wide triangle with arms fanned out like a peacock.
```

### 9.3 The Choir (`choir`)

A cluster of singing bell-shaped heads. **Inferred:** attacks with sound.

- Silhouette: a tall tiered stack of small bell heads that look like a choir, mouths open, on one shared base.
- Colours: teal (`#5fb3a8`, `#3f8f85`), pale-yellow faces (`#d9d2b0`), dark open mouths.
- idle: the heads sway up and down in a wave, one after another.
- walk: the stack tilts and shuffles.
- telegraph: all mouths open wide, a note-symbol glow, the stack inflates.
- active: all heads sing at once, concentric rings drawn by the game; the sprite shakes with the sound.
- recover: the heads droop, mouths closed, some heads shut their eyes.
- death: the stack topples head by head into bubbles.

```
[STYLE PREAMBLE]

Boss reference sheet for "The Choir", canvas 512 by 512 pixels (final size 64 by 64). A tall stack of five bell-shaped singing heads facing right on one shared base, in three tiers (two, two, one). Teal skin (#5fb3a8 base, #3f8f85 shadow, #a4ebce highlight), pale yellow faces (#d9d2b0), dark round open mouths mid-song, small brass hanging chains between the tiers (#c89051). Eerie but charming. Silhouette: a pyramid of bells.
```

## 10. NPCs and props that act

### 10.1 Shopkeeper (`shopkeeper`)

Sells permanent upgrades in the descent room. Cell 32 by 32, rows: idle (3), talk (3), happy (3). Output 96 by 96. Faces the player (right).

**Character brief.** The Ferrywoman-Merchant, a weathered, kind, shrewd elder behind a barrel-and-plank counter, wearing a wide woven salakot-style reed hat, a patched teal apron over a brown shirt, a brass lantern on a hook, a pipe or small bell necklace. The counter is part of the sprite (a plank counter 24 pixels wide with jars on it).

```
[STYLE PREAMBLE]

Character reference sheet for a friendly shopkeeper NPC "the Ferrywoman-Merchant", canvas 256 by 256 pixels (final size 32 by 32). An elderly weathered woman with warm brown skin and silver hair tied back, under a wide woven reed hat, wearing a patched teal apron over a brown shirt, a small brass bell necklace, standing behind a plank-and-barrel counter on which sit a few clay jars and a hanging brass lantern (#f2c77a glow). Facing right. Warm, shrewd, welcoming. The counter is part of the picture.
```

- idle: she wipes a jar, the lantern flickers on frame 2.
- talk: mouth moves, a gesturing hand, three frames.
- happy: after a purchase: smile, a coin flips, the lantern brightens.

### 10.2 Weapon racks (`rack`)

Six wall or standing racks, one per weapon, 32 by 32 each, with two states: unselected and selected (selected glows with a pale gold outline and a bobbing arrow). Output one PNG, 6 columns by 2 rows, 192 by 64. The weapon itself is the icon in section 11.

```
[STYLE PREAMBLE]

A small wooden weapon rack for a roguelike lobby, final size 32 by 32 (canvas 256 by 256), seen from the front, three-quarter overhead. Two wooden posts with a crossbar, brass hooks, worn wood (#7a5a3c base, #96603d highlight, dark #3a2a1c), a plain empty hook area in the middle where a weapon icon will be overlaid later. No weapon in it.
```

## 11. Icons, projectiles, pickups

All icons are 32 by 32 with a transparent background and no outline box (the game draws frames). Output one PNG per group.

### 11.1 Weapons (six): `weapon-<id>.png`

For each weapon give two images: the held weapon (seen in the player's right hand, pointing right, 24 by 24) and the inventory icon (32 by 32, tilted 40 degrees). Make a 2 by 6 sheet, 384 by 64.

| id | Name | Look |
| --- | --- | --- |
| `echo` | Echo Bell | A small brass hand-bell with a wooden handle and a gold clapper. |
| `reed` | Reed Blowpipe | A slim bamboo-reed repeating crossbow with a brass trigger and a small ammo magazine. |
| `fan` | Shell Fan | A fan made of five pale seashells opening like a hand fan on a short wooden grip, a hand-held shotgun feel. |
| `lance` | Brine Lance | A long thin spear with a teal crystal tip and a brass-wrapped handle, a faint pale-teal glow at the tip. |
| `mortar` | Silt Mortar | A short fat clay mortar tube with a brass collar, a rope handle on top. (Distinct from the Silt Mortar enemy: this is hand-held.) |
| `chakram` | Tide Chakram | A thin round steel ring blade with a brass grip bridge and teal wave patterns etched in it. |

```
[STYLE PREAMBLE]

A set of six hand-held fantasy weapons as pixel art icons, each on its own 32 by 32 cell (canvas 1536 by 256 pixels at 8x, 6 across). Left to right: 1 Echo Bell (a small brass hand-bell with a short wooden handle and a gold clapper), 2 Reed Blowpipe (a slim bamboo repeating crossbow with a brass trigger), 3 Shell Fan (a hand fan made of five pale seashells on a short wooden grip), 4 Brine Lance (a long thin spear with a teal crystal tip and brass-wrapped handle), 5 Silt Mortar (a short fat clay mortar tube with a brass collar and a rope handle), 6 Tide Chakram (a thin round steel ring blade with a brass grip and teal wave etching). Each tilted about 40 degrees up and to the right, centered in its own cell, no background grid lines.
```

### 11.2 Projectiles: `projectiles.png`

Cell 16 by 16, 4 frames each. Rows: echo shot (a bell-shaped pale gold ring), reed bolt (thin bamboo dart with teal tip), fan pellet (small pale shell), lance (long teal needle, 32 wide), mortar shell (clay ball with fuse spark), chakram (spinning ring, 4 rotation frames), enemy bolt (rust-red orb), enemy lob (mud ball), caster bolt (violet orb). Output 9 rows by 4 frames, 64 by 144 (the lance uses 32-wide cells, so give it its own row of 2 cells, 64 wide).

```
[STYLE PREAMBLE]

A sprite sheet of nine small projectile animations for a pixel-art shooter, final size 16 by 16 per frame, four frames per row, nine rows (canvas 512 by 1152 at 8x). Rows: 1 a pale-gold bell-shaped ring pulsing; 2 a thin bamboo dart with a teal tip; 3 a small pale seashell pellet spinning; 4 a long thin teal-glowing needle; 5 a clay ball with a sparking fuse; 6 a spinning thin steel ring blade with teal waves, rotating 90 degrees per frame; 7 a rust-red glowing orb; 8 a brown mud ball with splatter pixels; 9 a violet glowing orb. Each centered, hard pixel edges, magenta background.
```

### 11.3 Perk icons (twelve): `perks.png`

Output 4 by 3, 128 by 96. Style: a single clear symbol per perk, big and bold, each on a transparent background, brass-and-teal. Use these:

1. `secondEcho`, Second Echo: two pale-teal bell rings, one inside the other, with a bounce arrow.
2. `quickRecovery`, Quick Recovery: a brass hourglass with a lightning crack.
3. `wakeStep`, Wake Step: two footprints with a ring of ripples.
4. `piercing`, Piercing: an arrow going through two stacked discs.
5. `heavyShell`, Heavy Shell: a big pale shell with two small shells beside it.
6. `lanternHeart`, Lantern Heart: a heart-shaped lantern with a flame in it.
7. `undertow`, Undertow: a spiral wave pulling downward.
8. `riptide`, Riptide: a long wave curling to the right with a distance mark.
9. `brineSkin`, Brine Skin: a teal water drop with a shield outline.
10. `echoMark`, Echo Mark: a target reticle with a small bell at the centre.
11. `bellToll`, Bell Toll: a bell with a lightning stun star above it.
12. `stillWater`, Still Water: a calm circle with a single ripple dot, a leaf floating.

```
[STYLE PREAMBLE]

A sheet of twelve pixel-art perk icons for a roguelike, each 32 by 32 final size, in a grid of 4 columns by 3 rows (canvas 1024 by 768 at 8x). Each icon shows one bold symbol in brass (#c89051, #f2c77a) and jade teal (#5fb3a8, #a4ebce) on a transparent area. Row one: two nested pale-teal bell rings with a bounce arrow; a brass hourglass with a lightning crack; two footprints inside ripple rings; an arrow passing through two stacked discs. Row two: a big pale seashell with two small ones beside it; a heart-shaped lantern with a flame inside; a downward spiral wave; a long curling wave with a distance tick. Row three: a teal water drop over a shield outline; a target reticle with a small bell in the centre; a bell with a stun star above it; a calm circle with one ripple and a floating leaf. Equal visual weight across all twelve, icon fills about 24 by 24 pixels of the cell.
```

### 11.4 Item icons (four): `items.png`

Output 4 by 1, 128 by 32, plus active glow frames for each as a second row (2 frames) giving 128 by 64.

1. `smokeLantern`, Smoke Lantern: a brass lantern with a grey smoke plume.
2. `tideWard`, Tide Ward: a round teal shield made of water with a ring of ripples.
3. `anchorMine`, Anchor Mine: a small iron anchor with a red blinking light.
4. `blinkShell`, Blink Shell: a pearly spiral shell with a pale sparkle.

### 11.5 Pickups and currency: `pickups.png`

Cell 16 by 16, 4 frames each, looping bob: heart pickup (red heart with pale shine, rust `#b5523f`, `#ff967a`), shard (the currency: a teal crystal shard `#5fb3a8` with a white spark, slightly rotating), small shard, large shard, perk pedestal glow (32 by 32, 4 frames). Output 5 rows by 4 frames, 64 by 80 (the pedestal glow uses 32 cells, so give it its own sheet `pedestal-glow.png`, 128 by 32).

## 12. Environment tiles and props

The game paints rooms in code today. For a richer look you want real tiles. The room is 800 by 448 pixels, a floor area between two side water channels and a north gate. The base grid is 16 by 16.

### 12.1 Floor and wall tiles: `tiles-dungeon.png`

16 by 16 tiles, in a 8 by 6 grid (128 by 96):

1. Floor stone: 4 plain variants (dark teal-grey, `#34444e`, `#3a4a53`, `#3c4b53`, `#344550`).
2. Floor with moss patch: 2 variants.
3. Floor with crack: 2 variants.
4. Floor with a puddle (animated, 3 frames, reflective teal).
5. Wall top (stone bricks seen from above, 6 variants including corners and straight pieces for all four sides).
6. Wall face (the vertical face of a wall, with brick lines and seep stains, 4 variants).
7. Inner and outer corners (4 pieces).
8. Shadowed floor next to walls (4 pieces, a darker gradient strip).

```
[STYLE PREAMBLE]

A seamless tileset for a top-down pixel-art dungeon, each tile 16 by 16 pixels final (canvas 1024 by 768 at 8x, 8 columns by 6 rows). Flooded stone dungeon under a river town: dark teal-grey stone floor tiles (#34444e, #3a4a53, #3c4b53, #344550) with tiny cracks and moss patches (#58715f), stone brick walls seen from above with lighter top edges (#6d7479, #444849) and a vertical wall face with brick lines and damp seep stains, inner and outer corner pieces, and floor tiles darkened next to walls. Each tile must tile seamlessly with its neighbours of the same type. Hard pixel edges, no outline between floor tiles, outline only on wall silhouettes.
```

### 12.2 Water and channels: `tiles-water.png`

The side channels where enemies hop out. 16 by 16 tiles, 4 frames each for animation: deep water (teal-black with slow ripples), shallow water (lighter teal with sparkles), water edge to stone (a foam line, 4 orientations), lily pads and reed clumps (decoration, 3 variants), splash particles (entry splash, 4 frames, 32 by 32). Output about 128 by 160.

```
[STYLE PREAMBLE]

An animated water tileset for a pixel-art dungeon, each tile 16 by 16 pixels final, four animation frames per tile arranged left to right (canvas 512 by 1280 at 8x). Rows: deep water (very dark teal #151a1c to #2b3a4a with slow darker ripple lines), shallow water (lighter teal #3f8f85 to #7ad1bf with tiny white sparkle pixels), water-to-stone edge with a white foam line (four orientations on four rows), lily pads and reed clumps (three decoration variants), an entry splash (32 by 32, rising pale water drops). Tiles must loop seamlessly and tile seamlessly with neighbours.
```

### 12.3 Gate: `gate.png`

Two states plus transitions. 48 by 32 cell: closed iron-bar portcullis in a stone arch with a brass padlock plate; opening (4 frames, bars rise); open (dark doorway with a faint light); locked-by-enemies variant with a glowing rust-red seal. Output 6 frames, 288 by 32.

```
[STYLE PREAMBLE]

A dungeon gate for a top-down pixel-art game, each frame 48 by 32 pixels final (canvas 384 by 256 at 8x), six frames in a row. A stone arch with a heavy dark iron portcullis. Frame 1: closed, bars down, a brass lock plate in the centre. Frame 2 to 4: the portcullis rising in three steps with dust falling. Frame 5: fully open, a dark doorway with a faint warm light beyond. Frame 6: a locked variant of frame 1 with a glowing rust-red seal (#ff967a) on the lock plate. Weathered stone (#6d7479, #444849), iron (#20242b, #3a4a53), brass (#c89051).
```

### 12.4 Props: `props.png`

Each prop on a 32 by 32 cell unless noted. List (16 cells): clay jar (breakable), clay jar broken, chain (hanging, 4 frames), brazier (lit, 4 frame flicker, 32 by 48), wall lantern (4 frame flicker), rune stone (glowing teal, 3 frames), iron grate (floor), crate, barrel, pillar (stone column, 32 by 48), cover block (large stone block, tileable 16 by 16 corners), bell statue (the lobby centerpiece, 64 by 64), shrine pedestal (empty and with offering, 32 by 32), stairs (descent arch, 64 by 48).

```
[STYLE PREAMBLE]

A sheet of sixteen environment props for a flooded stone dungeon, top-down pixel art, mostly 32 by 32 final per cell (canvas 2048 by 1024 at 8x, 8 by 4 cells of 256 pixels). Props: a clay jar, the same jar shattered, a hanging iron chain (4-frame sway), a lit brass brazier with 4-frame flame flicker, a wall lantern with 4-frame flicker, a glowing teal rune stone with 3-frame pulse, an iron floor grate, a wooden crate, a wooden barrel, a stone pillar, a large stone cover block, a bronze bell statue, an empty shrine pedestal, a shrine pedestal with a glowing offering, a descent stairway arch, and a mossy low wall segment. Warm amber light on the left side of each prop, cool teal shade on the right. Hard pixel edges, outline #20242b.
```

### 12.5 Lobby set pieces: `lobby.png`

The descent room (the player's home). Cell 64 by 64: the great bell (a huge bronze bell hung from a frame, the centrepiece, 4 frames of a gentle sway and a toll flash), the descent gate (a bigger version of the gate, 64 by 48), a lantern string (decor), a stack of supply crates, a rowboat tied at the dock (the ferrywoman's boat), a notice board with torn papers. Output as individual PNGs: `lobby-bell.png` (256 by 64), `lobby-gate.png` (384 by 48), `lobby-boat.png`, `lobby-crates.png`, `lobby-board.png`.

## 13. Effects (VFX)

All effects are separate sheets, additive-looking but drawn as plain opaque pixels (no real transparency gradients).

| File | Content | Cell | Frames |
| --- | --- | --- | --- |
| `fx-splash.png` | Enemy entering from water: rising spray column and a ring. | 32 by 32 | 5 |
| `fx-hop-shadow.png` | Soft oval shadow that shrinks as the enemy rises and grows as it falls. | 32 by 16 | 5 |
| `fx-landing-dust.png` | Landing ring: dust and water drops thrown outward. | 32 by 32 | 5 |
| `fx-hit-spark.png` | Player shot hits an enemy: a pale-gold starburst. | 16 by 16 | 4 |
| `fx-hit-player.png` | Player is hit: a rust-red flash ring. | 32 by 32 | 4 |
| `fx-muzzle.png` | Muzzle flash for each weapon (6 rows). | 16 by 16 | 3 |
| `fx-bell-toll.png` | Bell Toll stun and boss sound waves: expanding concentric arcs. | 64 by 64 | 6 |
| `fx-tide-front.png` | The rising tide's leading edge: a foam line (tile 16 wide, 4 frames, loops horizontally). | 16 by 32 | 4 |
| `fx-dissolve.png` | Death dissolve: bubbles and shell dust. | 32 by 32 | 6 |
| `fx-pickup.png` | Pickup sparkle and heal pulse. | 32 by 32 | 5 |
| `fx-gate-open.png` | Dust and light when a gate opens. | 48 by 32 | 5 |

```
[STYLE PREAMBLE]

A sheet of pixel-art visual effects for a shooter, each frame small and exactly aligned in a grid, with frames running left to right. Each row is one effect, centred in its cell, drawn with hard pixel edges and a limited palette. Rows (final cell size and frame count in brackets): 1 water splash, a rising spray column with a ring and drops, pale teal and white (32x32, 5 frames); 2 a soft dark oval shadow that shrinks then grows (32x16, 5 frames); 3 landing dust ring with water drops thrown outward (32x32, 5 frames); 4 a pale-gold starburst hit spark (16x16, 4 frames); 5 a rust-red ring flash (32x32, 4 frames); 6 a bell sound wave of concentric brass arcs expanding (64x64, 6 frames); 7 a foam line that loops left to right (16x32, 4 frames); 8 dissolving bubbles and shell dust (32x32, 6 frames). Magenta background.
```

## 14. UI

### 14.1 HUD parts: `hud.png`

Pixel-art frames consistent with the existing HUD: dark navy panel with a brass corner trim. 9-slice panel (24 by 24 with 8-pixel corners), heart (full, half, empty, 16 by 16), health bar fill segments, dodge pip (charged, empty), shard icon, bell icon, tide icon (a wave), boss bar frame, button states (normal, hover, pressed; 64 by 24, 9-slice), a pixel-art key-cap for E, Space, Q, Esc (16 by 16 each, pressed and not pressed).

```
[STYLE PREAMBLE]

A UI kit for a pixel-art game HUD, final sizes in pixels shown in brackets, in one sheet on a magenta background: a dark navy panel with a thin brass corner trim as a 9-slice frame (24x24, 8-pixel corners, colours #151a1c fill, #2b3a4a inner line, #c89051 trim), a heart icon in three states (full red #ff967a with #b5523f, half, empty, 16x16), a health bar track and a segmented fill (96x8), two dodge-charge pips (16x8), a teal crystal shard currency icon (16x16), a small bell icon (16x16), a wave icon for the tide (16x16), a boss health bar frame (160x16), a button in normal, hover and pressed states (64x24), and four keyboard keycaps showing E, Space, Q and Esc in pressed and unpressed states (16x16).
```

### 14.2 Fonts

Two bitmap fonts (a 5 by 7 body font and an 8 by 8 title font) as a glyph sheet of ASCII 32 to 126, monochrome white so the game can tint them. The game currently uses a system monospace font; a bitmap font would stay crisp at any scale.

```
A monospaced pixel font sheet of the printable ASCII characters from space to tilde, laid out in a 16 by 6 grid of 8 by 8 pixel cells (canvas 1024 by 768 at 8x), white glyphs on a transparent background, no outlines, a slightly rounded friendly look with strong legibility at small sizes. Keep a consistent baseline and spacing.
```

### 14.3 Title art and backgrounds

- `title-scene.png`: the title and lobby background plate, 800 by 448, a flooded stone chamber with a huge bronze bell hanging in the centre, shafts of teal light from above, the dock and ferry boat in the foreground. Not an animation; the game animates ripples with code.
- `boss-portrait-<id>.png`: three portraits, 96 by 96 each, for the boss intro (bust shot of keeper, matron, choir).
- `logo.png`: the words BELOW THE BELL in an engraved brass pixel lettering, 192 by 48.

```
[STYLE PREAMBLE]

A title background plate for the game "Below the Bell", 800 by 448 pixels final (canvas 3200 by 1792 at 4x). A vast flooded stone chamber seen from slightly above. A colossal aged bronze bell hangs in the centre from rusted iron beams, shafts of teal light fall from holes in the ceiling, black water fills the lower half with ripples, a small wooden dock and a ferry boat with a hanging lantern in the foreground at the lower left. Quiet and awe-inspiring. Hard pixel edges, palette from the style preamble, no characters, no text.
```

## 15. Master checklist: every file the game needs

| # | File | Contents | Final size |
| --- | --- | --- | --- |
| 1 | `player.png` | idle 3, walk 4, dodge 4, fire 3, death 4 | 128 by 160 |
| 2 | `mudskipper.png` | 8 states | 128 by 256 |
| 3 | `warden.png` | 8 states | 128 by 256 |
| 4 | `caster.png` | 8 states | 128 by 256 |
| 5 | `lamprey.png` | 8 states | 128 by 256 |
| 6 | `acolyte.png` | 8 states | 128 by 256 |
| 7 | `diver.png` | 8 states | 128 by 256 |
| 8 | `siltMortar.png` | 7 states (no walk) | 128 by 256 |
| 9 | `mirrorCrab.png` | 8 states | 128 by 256 |
| 10 | `netWeaver.png` | 8 states | 128 by 256 |
| 11 | `swarmling.png` | 8 states at 16 by 16 | 64 by 128 |
| 12 | `keeper.png` | 6 states at 64 by 64 | 256 by 384 |
| 13 | `matron.png` | 6 states at 64 by 64 | 256 by 384 |
| 14 | `choir.png` | 6 states at 64 by 64 | 256 by 384 |
| 15 | `shopkeeper.png` | idle 3, talk 3, happy 3 | 96 by 96 |
| 16 | `rack.png` | 6 weapons, 2 states | 192 by 64 |
| 17 | `weapons.png` | 6 held and 6 icons | 384 by 64 |
| 18 | `projectiles.png` | 9 projectile types | 64 by 144 |
| 19 | `perks.png` | 12 perk icons | 128 by 96 |
| 20 | `items.png` | 4 item icons, 2 frames | 128 by 64 |
| 21 | `pickups.png` | heart, shards | 64 by 80 |
| 22 | `pedestal-glow.png` | 4 frames at 32 by 32 | 128 by 32 |
| 23 | `tiles-dungeon.png` | floor, wall, corners | 128 by 96 |
| 24 | `tiles-water.png` | animated water | 64 by 80 plus |
| 25 | `gate.png` | 6 frames at 48 by 32 | 288 by 32 |
| 26 | `props.png` | 16 props | 256 by 128 |
| 27 | `lobby-bell.png`, `lobby-gate.png`, `lobby-boat.png`, `lobby-crates.png`, `lobby-board.png` | descent room set pieces | varies |
| 28 | `fx-*.png` | 11 effect sheets (section 13) | varies |
| 29 | `hud.png` | UI kit | 256 by 128 |
| 30 | `font-body.png`, `font-title.png` | bitmap fonts | 128 by 48 |
| 31 | `title-scene.png`, `logo.png`, `boss-portrait-keeper.png`, `boss-portrait-matron.png`, `boss-portrait-choir.png` | title art | varies |

## 16. Quality checklist: reject a frame if any item fails

- [ ] The background is fully transparent after keying. No magenta fringe pixels.
- [ ] Every pixel is fully opaque or fully transparent. No half-transparent edge pixels.
- [ ] The outline is one pixel wide, `#20242b`, and unbroken.
- [ ] Colours are within the palette. Count: 16 or fewer per actor.
- [ ] The character faces right in every frame.
- [ ] The feet anchor is at the same pixel in every frame of the actor.
- [ ] Body height and width stay within 1 pixel between frames of the same state, except where the motion changes it (dodge, death, hop).
- [ ] The light comes from the upper left in every frame.
- [ ] No ground shadow is painted in.
- [ ] The silhouette in the telegraph frames is clearly different from idle. Test: at 32 by 32 on a mid-grey background, can you tell telegraph from idle in under half a second?
- [ ] The loop states (idle, walk) loop smoothly: last frame leads into first.
- [ ] The death states end in a pose that can hold without looking broken.
- [ ] Enemy silhouettes are told apart when shown as solid black shapes in a row.
- [ ] The sprite looks right on the floor colour `#34444e` and on the water colour `#2b3a4a`.

## 17. How the sheets will be hooked into the game (for the programmer)

The game currently draws actors from 16 by 16 character grids inside `src/crawler/art.ts` (`GRIDS`, `frameOf`) and animates them with code-driven offsets. To use these sheets:

1. Put the PNGs in `public/assets/sprites/`.
2. Add a loader that reads `public/assets/sprites/manifest.json` (below) and keeps the images as ImageBitmaps.
3. Replace `frameOf` so that, when a sheet exists for an actor, it returns the right cell: column from the frame index, row from the state's row index in the manifest, falling back to the code-drawn grid when a sheet or state is missing. This keeps the game playable during the transition, one actor at a time.
4. Keep the cell size and anchor from the manifest in the draw call; do not hard-code 16.
5. Re-bake the cached scenery layers if tiles are replaced (`artVersion()` already invalidates caches).

Manifest format (one entry per sheet; example for a standard enemy):

```json
{
  "mudskipper": {
    "file": "mudskipper.png",
    "cell": [32, 32],
    "anchor": [16, 29],
    "facing": "right",
    "rows": ["idle", "walk", "telegraph", "active", "recover", "death", "hop", "land"],
    "frames": { "idle": 3, "walk": 4, "telegraph": 3, "active": 4, "recover": 3, "death": 4, "hop": 4, "land": 3 }
  }
}
```

For Silt Mortar, set `"walk": 0` and leave that row empty. For the player the rows are `["idle","walk","dodge","fire","death"]`. For bosses the cell is `[64, 64]` and the anchor `[32, 61]`.

Licensing note for your records: images made with a generative model may carry terms of the model's provider; check Gemini's current terms for commercial use before you ship, and keep `public/assets/CREDITS.md` up to date. The six Kenney tiles already in `public/assets/` are CC0 and can stay.
