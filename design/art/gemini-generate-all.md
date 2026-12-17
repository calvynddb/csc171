# Below the Bell: generate everything

## How to use
1. New Gemini chat (the one that gave you the ZIP). Attach `design/art/gemini/_style/player-approved.jpg`. Paste block 1.
2. Paste one character block per message, in the order below.
3. Save each ZIP into `design/art/gemini/` and tell me.

Try the Warden first and send it to me before doing the rest. If frames drift late in a long chat, start a new chat and repeat step 1.
The hero is already done. Room art (section 4) is optional.

## 1. Setup prompt (paste once)
```
You are the sprite animator for my 2D pixel-art action game, set in a drowned bell-tower. Use image generation for all art, never code-drawn art. The attached image is the approved hero: it is the STYLE reference for everything (rendering, outline weight, shading, palette mood). Copy its style, not its design.

I will send one character per message. For each, first make a single MASTER image (idle pose), then make every animation from that master, then give me one ZIP.

STYLE
- Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, no anti-aliasing, bold dark outline, 3-4 hard-edged tones per material, light from upper left, limited palette.
- Compact, chunky, solid anatomy like the reference (humanoids about 4 heads tall). Not a bobblehead, not a mascot, not thin, not a stiff mannequin.
- Three-quarter view facing RIGHT.
- Flat solid magenta #ff00ff background (or true transparency). No ground, shadow, speed lines, dust, effects, text, numbers or borders.

ANIMATION: you have freedom
- Use as many frames as the motion needs to look smooth. No frame limit. At least 8 for loops, at least 6 for one-shot actions.
- I only guide the general motion. You choose the poses and in-betweens.
- Use anticipation, ease in and ease out (tight spacing near holds, wide spacing mid-action), arcs, a stretched or squashed frame at peak speed, overshoot, follow-through, settle.
- Loose parts (cloth, chains, bells, tails, whiskers) lag behind the body and settle last.
- Loops must join: the last frame flows into the first.
- Walk and run: the legs MUST alternate. In the first half one leg leads; in the second half the OTHER leg leads. Check this before delivering.

CONSISTENCY (most important)
- The same design, colours, proportions and scale in every frame of every animation.
- Every frame of a character uses the same canvas size.
- The ground line is at the same pixel height in every frame, and the torso stays at the same horizontal position (animate in place). Only real jumps or falls leave the ground line.
- Nothing cropped.

DELIVERY
- ZIP layout: <id>/master.png, <id>/<animation>/frames/01.png, 02.png ..., and <id>/manifest.json.
- manifest.json lists for each animation: fps, loop (true/false), frame files in order, and for strike the "hitFrame" number.
- If you cannot keep consistency, use fewer frames and tell me. Never deliver duplicated frames as in-betweens.

Reply "ready" and wait for the first character.
```

## 2. Characters
### Warden (`warden`)
```
CHARACTER "warden" (size in game: large).
Design: the Warden, a drowned gaoler in heavy barnacle-crusted slate-grey plate armour, a domed helmet with one narrow visor slit glowing green, a rust leather strap across the chest, a tower shield made from a cracked iron-banded wooden door with a big brass ring handle held in front, and a short iron club in the other hand.
Movement personality: ponderous; every step sinks, the shield has inertia, chains rattle late
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: door shield raised high overhead in both hands, body arched back, visor blazing green.
- strike (once): explode into this, overshoot, then recover to idle: shield slammed down into the ground in front, body lunging forward.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: collapsed on its side, shield fallen flat beside it, visor dark.
Deliver the ZIP.
```

### Mudskipper (`mudskipper`)
```
CHARACTER "mudskipper" (size in game: small).
Design: the Mudskipper, a predatory mudfish walking on two thick muscular fin-arms, a wide flat head with two bulging glowing green eyes on top, a wide frowning mouth, a ridged dorsal fin, a thick curled tail, wet mottled mud-brown skin and a pale belly.
Movement personality: twitchy; snaps between poses with few in-betweens, the tail whips through after every move
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: coiled back on the tail, head raised, mouth opening, eyes flared.
- strike (once): explode into this, overshoot, then recover to idle: leaping forward fully stretched, mouth wide open, fins swept back.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: belly-up and still, eyes dark.
Deliver the ZIP.
```

### Caster (`caster`)
```
CHARACTER "caster" (size in game: medium).
Design: the Caster, a drowned hierophant in a heavy deep-violet robe with a tall pointed cowl, a black void face with two pale violet eye-lights, tarnished brass chain belt and shoulder clasps, ragged robe hem, thin grey hands with long fingers, one hand raised with violet light at the fingertips.
Movement personality: floaty and gliding; the hands lead, the robe hem lags heavily, motion is smooth like a sine wave
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: both arms drawn back over the shoulder, a violet orb forming in the palm.
- strike (once): explode into this, overshoot, then recover to idle: arm thrust forward, palm open, the orb just released at the fingertips, robe flaring back.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: an empty robe crumpled on the ground with the brass belt on top.
Deliver the ZIP.
```

### Lamprey (`lamprey`)
```
CHARACTER "lamprey" (size in game: small).
Design: the Lamprey, a thick muscular eel rearing upright in an S-curve like a cobra, its tail coiled on the ground, a round sucker mouth ringed with pale bone teeth, small dark eyes, gill holes along the neck, slick teal-grey skin with wet highlights and a pale underside.
Movement personality: whip-like; every move is an S-wave travelling from the head down to the tail
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: coiled tight and low, head pulled far back, sucker mouth wide open.
- strike (once): explode into this, overshoot, then recover to idle: body launched straight out to the right, mouth open, tail trailing.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: lying in a loose limp spiral.
Deliver the ZIP.
```

### Acolyte (`acolyte`)
```
CHARACTER "acolyte" (size in game: medium).
Design: the Acolyte, a stooped bell-cult servant in a heavy bone-white and ochre robe with a stiff high collar, a smooth pale ceramic mask with no mouth on a bald head, a rope belt with three tiny brass bells, bare grey feet, and a brass censer swinging on a chain from one hand, glowing warm pale yellow with pale smoke.
Movement personality: a shuffling sway; the censer pendulum is the main secondary motion and always lags and overshoots
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: the censer swung high overhead, body arched back, glow brighter.
- strike (once): explode into this, overshoot, then recover to idle: the censer held out at arm's length with a ring of pale yellow smoke puffing out.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: face-down, mask cracked, the censer tipped over beside it, glow out.
Deliver the ZIP.
```

### Diver (`diver`)
```
CHARACTER "diver" (size in game: medium).
Design: the Diver, a drowned salvage diver in a heavy deep-blue canvas diving suit, a big round brass helmet with one front porthole glowing cyan and bolted side windows, brass collar bolts, a rusty air hose to a small back tank, holding a long harpoon gun with a clearly barbed tip.
Movement personality: deliberate and stiff; heavy boots, a big recoil, and the air hose sways late
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: kneeling on one knee, the harpoon gun at the shoulder aimed right, porthole glowing brighter.
- strike (once): explode into this, overshoot, then recover to idle: firing, the gun kicked up, the barrel empty, body rocked back.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: lying on its back, porthole dark, the gun beside it.
Deliver the ZIP.
```

### Silt Mortar (`siltMortar`)
```
CHARACTER "siltMortar" (size in game: medium).
Design: the Silt Mortar, a squat living mound of packed river silt and stacked stones with a short wide rusted iron mortar tube set into its top, angled up to the right. Two small glowing green eyes in the front, gill slits on the sides, pale shells stuck to it, and thick root-like legs gripping the ground.
Movement personality: a sloshing mass; squash and stretch, a slow build then a violent pop.
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- (no walk: it never moves)
- windup (once): ease slowly into this pose and hold it: the mound squashed low, the tube tilted steeply up, a dull amber glow inside the tube mouth.
- strike (once): explode into this, overshoot, then recover to idle: the mound jolted up, the tube recoiled, a grey-brown puff of silt smoke at the mouth.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: a flat spread pile of silt and stones with the rusty tube lying on its side.
Deliver the ZIP.
```

### Mirror Crab (`mirrorCrab`)
```
CHARACTER "mirrorCrab" (size in game: medium, wide).
Design: the Mirror Crab, a wide heavy crab whose back is one big polished slab of dark mirror-stone with a sharp pale diagonal reflection streak across it. Two thick claws firmly attached and raised, the right claw bigger. Six jointed slate-grey legs with teal joints, and small stalked eyes with green points.
Movement personality: a sideways scuttle with staccato leg ripples; the shell stays level and stable; the claw snaps
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: claws pulled in, the mirror shell tilted up with the streak flaring bright.
- strike (once): explode into this, overshoot, then recover to idle: the big claw snapped forward to the right, fully open.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: flipped on its back, legs curled, mirror cracked.
Deliver the ZIP.
```

### Net Weaver (`netWeaver`)
```
CHARACTER "netWeaver" (size in game: medium).
Design: the Net Weaver, a spider crab with six sturdy jointed legs, a spiny dusty-rose shell, small glowing green eye points, and two strong front arms holding a bundled fishing net of pale bone-coloured cord with brass float weights.
Movement personality: eerie and tall; the legs ripple in sequence, the body rises and falls, the net drapes with lag
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: reared back on its hind legs, the net swung high behind it.
- strike (once): explode into this, overshoot, then recover to idle: lunging forward, the net flung out to the right as a wide open mesh.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: flat on the ground, legs curled in, the net tangled over it.
Deliver the ZIP.
```

### Swarmling (`swarmling`)
```
CHARACTER "swarmling" (size in game: tiny, very simple shapes).
Design: the Swarmling, a small fish-grub with a dark green back, a glowing pale green underside and tail tip, two tiny dark eyes, a short mouth of needle teeth, and two little fins it skitters on. No red at all.
Movement personality: frantic; constant wiggle, snap poses, very simple shapes
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: curled back, mouth open, glow brighter.
- strike (once): explode into this, overshoot, then recover to idle: lunged straight right, fully stretched.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: belly-up, glow out.
Deliver the ZIP.
```

### Barbel (`barbel`)
```
CHARACTER "barbel" (size in game: small).
Design: the Barbel, a heavy armoured catfish walking on four short thick lizard legs, a broad flat head with four long drooping whiskers, a wide lipped mouth, small glowing green eyes, bony plates down the back, slate-teal skin and a pale belly.
Movement personality: a bulldog swagger; low-slung shoulders roll, and the whiskers lag heavily and whip
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: reared up on its back legs, mouth open, whiskers flared.
- strike (once): explode into this, overshoot, then recover to idle: slammed forward head-first, mouth wide.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: belly-up, whiskers limp, eyes dark.
Deliver the ZIP.
```

### Harrier (`harrier`)
```
CHARACTER "harrier" (size in game: medium).
Design: the Harrier, a hovering spined pufferfish held up by four beating teal fins drawn as clear fan shapes, a body covered in long sharp bone-white spines, a small hard beak, two narrow glowing green eyes, violet-slate skin (not bright blue) and a paler belly. It floats above the ground.
Movement personality: a hovering bob; the fins flap in a cycle, and inflation is the big squash and stretch
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: puffed up bigger with every spine standing straight out, eyes flared.
- strike (once): explode into this, overshoot, then recover to idle: deflating with a jolt, several spines missing from the right side, body tilted back.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: lying deflated, spines flat, eyes dark.
Deliver the ZIP.
```

### Snapjaw (`snapjaw`)
```
CHARACTER "snapjaw" (size in game: medium, long).
Design: the Snapjaw, a low river predator with a crocodile-like snout as long as half its body, lined with an uneven row of bone-white teeth, small glowing green eyes on heavy brows, four thick clawed legs splayed wide, a ridged armoured back, and mud-tan hide with darker bands and a pale throat. No pink, no red.
Movement personality: patient and low; dead still, then sudden; the jaw carries the motion and the tail counterbalances
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: jaws gaping wide open, body pulled back low, back legs coiled.
- strike (once): explode into this, overshoot, then recover to idle: lunged fully forward, jaws slammed shut, body stretched long.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: belly-up, jaw hanging open, eyes dark.
Deliver the ZIP.
```

### Bellows (`bellows`)
```
CHARACTER "bellows" (size in game: medium).
Design: the Bellows, a hulking toad-like creature whose whole back is a living leather bellows with brass ribs, a wide head with a long brass-ringed nozzle snout pointing right, small glowing green eyes, thick front legs, warty slate-green skin and a pale belly.
Movement personality: breathing rhythm drives everything; the bellows inflate and deflate and the belly wobbles
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: bellows fully inflated and tall, leaning back, nozzle raised.
- strike (once): explode into this, overshoot, then recover to idle: bellows crushed flat, nozzle thrust forward, a round pale grey puff at the tip.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: on its side, the bellows torn and empty, eyes dark.
Deliver the ZIP.
```

### Shell Drake (`shellDrake`)
```
CHARACTER "shellDrake" (size in game: large).
Design: the Shell Drake, a massive old river turtle with a domed barnacle-crusted slate shell, three short rusted iron chimneys growing from the shell, a beaked head with small glowing green eyes on a thick wrinkled neck, four elephant-like legs, and olive-grey skin.
Movement personality: glacial and heavy; the head telescopes in and out, the chimneys puff
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: head pulled into the shell, legs braced, chimneys glowing dull amber inside.
- strike (once): explode into this, overshoot, then recover to idle: shell jolted down, a dark grey smoke puff from each chimney.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: shell cracked and flat on the ground, head out and still, one chimney broken off.
Deliver the ZIP.
```

### Bell Keeper (`keeper`)
```
CHARACTER "keeper" (size in game: boss, huge).
Design: the Bell Keeper, a giant whose torso IS a huge cracked bronze church bell flaring wide at the hem, with teal verdigris in the cracks. From the bell's crown rises a small hooded head with two glowing green eyes under a little stone belfry roof. Long arms in dark chain-mail and slate cloth swing a long-handled iron hammer with a big block head. Armoured legs stand under the bell hem, and a heavy iron clapper hangs between them.
Movement personality: titanic weight; long anticipation, delayed follow-through of the bell sway and clapper
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: hammer raised high overhead in both hands, bell tilted back, eyes blazing.
- strike (once): explode into this, overshoot, then recover to idle: hammer slammed into the ground in front, body bent forward, stone chips at the hammer head.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: fallen to its knees, the bell split down the middle, hammer dropped, eyes dark.
Deliver the ZIP.
```

### The Matron (`matron`)
```
CHARACTER "matron" (size in game: boss, huge).
Design: the Matron, a towering drowned abbess in a heavy dripping deep-violet gown with a tall dark veil, a narrow pale grey face with closed eyes glowing faint green under the lids, and a high brass collar. She has four arms: the upper pair grips a crooked driftwood staff topped with a caged glowing violet orb; the lower pair is folded in prayer at the waist. Kelp strands and tiny brass bells hang from the sleeves.
Movement personality: regal and floating; the gown ripples from the bottom up, the four arms move in staggered sequence 1 frame apart
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: staff raised high, lower arms spread with glowing violet palms, eyes open and glowing green.
- strike (once): explode into this, overshoot, then recover to idle: staff swept forward, the orb flaring, three small violet orbs leaving it in a fan.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: the gown collapsed in a heap, veil across it, staff broken, orb dark.
Deliver the ZIP.
```

### The Choir (`choir`)
```
CHARACTER "choir" (size in game: boss, huge).
Design: the Choir, three drowned singers hanging by their wrists from a broken brass bell-yoke beam that rests on two short stone posts. Left: a tall singer. Middle: the leader, with a cracked brass halo. Right: a small hunched singer. They wear tattered slate-blue choir robes with bone-white collars, have pale grey faces, and sing with wide open mouths glowing green. Kelp hangs from the beam.
Movement personality: pendulum swinging; the three singers move offset in phase (left first, middle 1 frame later, right 2 frames later) and their chests swell as they breathe
Make the master first, then these animations:
- idle (loop): breathing and small shifts in that personality.
- walk (loop): a complete, seamless travel cycle in that personality.
- windup (once): ease slowly into this pose and hold it: all three heads thrown back, mouths shut, robes drawn in.
- strike (once): explode into this, overshoot, then recover to idle: all three singing at full force, mouths wide and blazing green, robes blown outward, beam shaking.
- hit (once): snaps back, then rebounds and settles.
- death (once): stagger, collapse, come to rest. Final pose: yoke broken in the middle, all three singers fallen in a heap under it, mouths dark.
Deliver the ZIP.
```

## 3. Shopkeeper (`shopkeeper`): master only
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky semi-chibi game sprite with solid, believable anatomy, about 4 heads tall, the same size as the reference hero. NOT a bobblehead, NOT a tiny cute mascot, NOT a stiff mannequin.
Subject: an old riverboat trader standing behind a small wooden market stall: a wide woven conical salakot hat, a long grey beard, a patched indigo coat with brass buttons, hands resting on the counter, and a brass lantern on a pole at the stall corner glowing warm pale yellow. On the counter: clay jars, a coil of rope and a small brass scale. The stall must not hide most of the figure.
Pose: leaning on the counter, friendly, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Subject fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no signs, no border.
```

---

### Weapons (1 image, held separately by the game)
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood. One item sheet for a 2D action game, in detailed hand-crafted pixel art: six separate hand-held weapons in a 3-by-2 grid with wide gaps, each pointing right, each roughly the same length, chunky and readable at small size.
(1) Echo Horn: a flared brass bell-trumpet with a short grip. (2) Reed Blowpipe: a long bamboo blowpipe with brass bands. (3) Tide Fan: a large folding war fan with seashell-pink paper and dark wood ribs. (4) Brine Lance: a short spear with a wrapped shaft and a glowing teal crystal tip. (5) Silt Mortar: a stubby rusted-iron hand mortar with a wooden stock. (6) Chakram: a steel ring blade with notched teeth and a leather grip.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette, no bright red. Flat solid magenta #ff00ff background. No hands, no ground, no shadow, no text, no labels, no border.
```

---

## 4. Room art (3 images per theme, cistern first)

Room art is less proven than characters, so check each sheet in game before doing the next theme. Torch flames and water animation stay in code.

For each theme, copy the three prompts below and replace only the `[THEME]` parts using this table:

| Theme | Floor | Wall | Props (6) |
|---|---|---|---|
| cistern | wet teal-grey brick, moss in the seams, small puddles | slate blocks with a green waterline stain | iron floor grate, hanging chain, wooden bucket, moss mound with mushrooms, brass valve wheel, broken leaking pipe |
| crypt | bone-grey flagstones, cracked slabs | carved slate niches with urns | urns, bone pile, candle cluster, stone coffin, broken statue, reliquary |
| market | warm worn cobblestones | warm brick | crates, clay jars, awning stall, banner pole, grain sacks, baskets |
| archive | violet-grey slate tiles with worn rugs | dark panelled stone | bookshelf, scroll pile, lectern, candle stand, map table, iron chest |
| foundry | riveted iron plates with rust stains | soot-black brick | anvil, ingot rack, cooled slag heap, crucible, chain hoist, coal cart |
| boiler | blue-steel floor plates | walls lined with pipes and gauges | valve cluster, steam vent, pressure tank, gauge panel, pipe junction, coal pile |

**Floor** (`tiles-<theme>/<theme>-floor.png`)
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood. A square pixel-art floor tile sheet for a top-down 2D dungeon game: an 8-by-8 grid of 64 square floor tiles of [THEME floor], seen straight from above, including plain variants, cracked ones and a few with details. Every tile joins seamlessly to every other tile on all edges, with no gaps or grid lines. Keep the floor low in contrast and mid-dark so characters stand out. Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, 3 to 4 hard-edged tones, light from upper left, limited palette, no bright red. No text, no characters, no props, no lighting effects, no border.
```
**Wall** (`tiles-<theme>/<theme>-wall.png`)
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood. A pixel-art wall kit for a top-down three-quarter-view 2D dungeon game, made of [THEME wall]: a dark wall-top cap strip seen from above, a tall wall face seen from the front at a 45-degree camera in four variants that tile side by side, the wall base meeting the floor with a dark contact edge, outer and inner corners, a stone doorway arch, and an iron wall torch bracket with an unlit torch (no flame). Pieces are separated by gaps. Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette, no bright red. Flat solid magenta #ff00ff background. No text, no characters, no flames, no glow, no border.
```
**Props** (`tiles-<theme>/<theme>-props.png`)
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood. A pixel-art prop sheet for a top-down three-quarter-view 2D dungeon game: six separate props in a 3-by-2 grid with wide gaps, each about one third the height of the reference hero: [THEME props]. Camera 45 degrees above, light from upper left. Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, limited palette, no bright red. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no labels, no border.
```

Icons are on hold: `perks.png` and `items.png` were rated keep.

---
