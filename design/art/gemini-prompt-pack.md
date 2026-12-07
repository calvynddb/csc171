# Below the Bell: Gemini Prompt Pack (v2, approved style)

Rewritten 2026-12-07 by the art director, after the user approved one Gemini player image. This version replaces v1. Its 6.5-head proportions, tiny grids and block-size rules produced a stiff mannequin and are dropped.

## 0. How to use this pack

**Style anchor.**
- Save the approved image as `design/art/gemini/_style/player-approved.jpg`. It comes from the user's Downloads folder as `Untitled.jpg`.
- **Attach it to every prompt** as the STYLE reference.
- Never attach the sample images from the Downloads `samples` folder. They are other people's work.

**What the approved style is:**
- compact, chunky semi-chibi, about 4 heads tall;
- solid anatomy, big gloves, boots and gear;
- a low, wide, dynamic stance;
- bold dark outline, big clean pixel clusters, 3-4 hard tones per material;
- light from the upper left, deep teal / slate / leather / brass palette;
- one glowing accent (the eyes).

**Images per actor:**

| Actor | Images |
|---|---|
| Enemies | 2: a master, then an action strip (wind-up, strike, death) |
| Bosses | 2, plus 1 optional second-attack strip |
| Player | 1 edit (empty hands), plus 1 strip |

Code fakes everything else: idle breathing and bob, walk (bob, lean and stride shuffle), hop arc, landing squash, recoil, hit flash, telegraph rim, the dissolve after the death pose, and left-facing frames (mirror).

**Walk caveat.** A faked walk can look like sliding. If it does for a given actor, run that actor's optional walk prompt (section 2).

**Honest limits:**
- **Consistency.** Gemini keeps a character's design about 70-80% the same across images. Attach that actor's own master to its strip, and expect 1-3 re-rolls.
- **Pixel size.** Gemini's "pixel size" varies between images. The importer re-grids everything to the in-game height, so this is fixed by code. Proportion drift is not fixed by code: reject it.
- **Detail at small size.** Tiny actors lose detail when shrunk. Their prompts ask for few, large shapes.

**Files.** Save to `design/art/gemini/<id>/` as `<id>-master.png` and `<id>-action.png`, plus `<id>-walk.png` and `<id>-attack2.png` when used. Re-rolls are `-v2`, `-v3` and so on; never overwrite.

---

## 1. In-game size classes (relative to the player)

Gemini fills about 80% of every image whatever the subject, so in-game size is set by the importer, not by the prompt. Prompts still say "huge" or "small" so that proportions and detail suit the size.

| Class | Height vs player | In-game height (px) | Cell | Actors |
|---|---|---|---|---|
| Tiny | 0.35x | 20 | 64 | swarmling |
| Small | 0.6-0.7x | 34-40 | 96 | mudskipper, lamprey, barbel |
| Medium | 0.85-1.0x | 48-56 | 96 | player 56, caster, acolyte, diver, harrier, netWeaver, mirrorCrab, siltMortar, bellows, snapjaw |
| Large | 1.15-1.25x | 64-70 | 96 | warden, shellDrake |
| Boss | 2.0-2.4x | 112-134 | 160 | keeper, matron, choir |
| NPC | 1.0x | 56 | 96 | shopkeeper |

**Render changes (Codex).** There is no change to hit areas or simulation.
- `manifest.json`: 96x96 cells with anchor 48,90; bosses 160x160 with anchor 80,152; add a `height` field per actor.
- `drawSprite` in `art.ts` already reads cell and anchor from the manifest.
- `render.ts`: anything drawn above a head (bars, labels, telegraph marks) uses `height`. Actors are depth-sorted by foot y; check this exists and add it if not.
- Footprint rule: stance width at the feet should be about the hit diameter. The importer reports it.

---

## 2. Player (`player`). Master approved: `_style/player-approved.jpg`

**2a. Empty hands** (attach the approved player image; use Gemini's edit mode)
```
Generate an image (use image generation, not code). Edit the attached pixel-art character. Remove the harpoon-spear completely: the spear head above, the shaft behind the hood and the shaft in the right hand. Both hands are now empty: the right gloved hand held forward at chest height in a half-closed grip as if holding a weapon, the left armoured fist at the hip. Repaint the areas the spear covered with the matching hood, cloak and shoulder armour, or with background. Keep everything else exactly identical: the teal hood with glowing cyan eyes, steel pauldron and bracer, brass chest bell, leather belts and pouches, torn teal cloak, boots, the low wide combat stance, about 4 heads tall, chunky semi-chibi proportions, bold dark outline, big clean pixel clusters, crisp square pixels, the same colours and size. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

**2b. Action strip** (attach the empty-hands result)
```
Generate an image (use image generation, not code). Use the attached image as the exact character reference. A wide 16:9 image with three panels side by side, evenly spaced, the same character at the same size in each, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette.
Panel 1, dodge: a low forward roll to the right, body tucked, cloak wrapped around, hood visible.
Panel 2, aim: feet planted wide, both empty hands raised forward at chest height as if aiming a weapon to the right, body leaning in.
Panel 3, death: collapsed face-down, cloak spread over the body, eye glow out.
Keep identical: teal hood, cyan eyes, steel pauldron and bracer, brass chest bell, belts, torn cloak, boots, chunky semi-chibi about 4 heads tall, empty hands (NO weapon). Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

**Optional walk strip** (any actor whose faked walk slides; attach that actor's master)
```
Generate an image (use image generation, not code). Use the attached image as the exact character reference. A wide 16:9 image with three panels side by side, the same character at the same size, the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. The character walks to the right in three-quarter view: panel 1 left foot forward, panel 2 feet passing under the body, panel 3 right foot forward. Keep every detail, colour and proportion identical. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

---

## 3. Enemies

Every enemy has two prompts:
- **Master.** Attach `player-approved.jpg` as STYLE only.
- **Action strip.** Attach that enemy's own master as CHARACTER, plus `player-approved.jpg` as STYLE.

Reserved colour: no orange-red or bright red on any body. That hue belongs to danger effects only.

### 3.1 Warden (`warden`): large, armoured shield tank
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky semi-chibi game sprite with solid, believable anatomy, about 4 heads tall, bigger and heavier than the reference hero. Massive armoured shoulders and chest, thick arms, huge gauntlets and boots, sturdy legs. Head slightly large but not oversized. NOT a bobblehead, NOT a tiny cute mascot, NOT tall and thin, NOT a stiff mannequin, NOT a box.
Subject: the Warden, a drowned gaoler in heavy barnacle-crusted slate-grey plate armour, a domed helmet with one narrow visor slit glowing green, a rust leather strap across the chest, a tower shield made from a cracked iron-banded wooden door with a big brass ring handle held in front, and a short iron club in the other hand.
Pose: braced wide guard stance behind the shield, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Warden master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, evenly spaced, the same Warden at the same size in each, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Facing right, three-quarter view.
Panel 1, wind-up: door shield raised high overhead in both hands, body arched back, visor blazing green.
Panel 2, strike: shield slammed down into the ground in front, body lunging forward.
Panel 3, death: collapsed on its side, shield fallen flat beside it, visor dark.
Keep identical: domed helmet, barnacles, rust strap, door shield with brass ring, club, slate colours, chunky heavy proportions. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.2 Mudskipper (`mudskipper`): small, fast hopping melee
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. NOT cute, NOT a mascot, NOT a blob, NOT thin and spindly. It is small in the game, so use few, large, clear shapes.
Subject: the Mudskipper, a predatory mudfish walking on two thick muscular fin-arms, a wide flat head with two bulging glowing green eyes on top, a wide frowning mouth, a ridged dorsal fin, a thick curled tail, wet mottled mud-brown skin and a pale belly.
Pose: crouched ready to pounce, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Mudskipper master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right, three-quarter view.
Panel 1, wind-up: coiled back on the tail, head raised, mouth opening, eyes flared.
Panel 2, strike: leaping forward fully stretched, mouth wide open, fins swept back.
Panel 3, death: belly-up and still, eyes dark.
Keep identical: head, green eyes, dorsal fin, mud-brown skin, pale belly, chunky anatomy. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.3 Caster (`caster`): medium, ranged bolt thrower
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky semi-chibi game sprite with solid, believable anatomy, about 4 heads tall, slightly taller and leaner than the reference hero but still sturdy. NOT a bobblehead, NOT a tiny cute mascot, NOT tall and thin, NOT a stiff mannequin, NOT a plain triangle.
Subject: the Caster, a drowned hierophant in a heavy deep-violet robe with a tall pointed cowl, a black void face with two pale violet eye-lights, tarnished brass chain belt and shoulder clasps, ragged robe hem, thin grey hands with long fingers, one hand raised with violet light at the fingertips.
Pose: casting stance, feet apart, raised hand forward, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Caster master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same character at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right, three-quarter view.
Panel 1, wind-up: both arms drawn back over the shoulder, a violet orb forming in the palm.
Panel 2, strike: arm thrust forward, palm open, the orb just released at the fingertips, robe flaring back.
Panel 3, death: an empty robe crumpled on the ground with the brass belt on top.
Keep identical: pointed violet cowl, void face, violet eye-lights, brass belt and clasps, ragged hem, chunky proportions. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.4 Lamprey (`lamprey`): small, very fast lunging eel
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. NOT cute, NOT a mascot, NOT a noodle, NOT thin and spindly. It is small in the game, so use few, large, clear shapes.
Subject: the Lamprey, a thick muscular eel rearing upright in an S-curve like a cobra, its tail coiled on the ground, a round sucker mouth ringed with pale bone teeth, small dark eyes, gill holes along the neck, slick teal-grey skin with wet highlights and a pale underside.
Pose: reared up ready to strike, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no water, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Lamprey master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: coiled tight and low, head pulled far back, sucker mouth wide open.
Panel 2, strike: body launched straight out to the right, mouth open, tail trailing.
Panel 3, death: lying in a loose limp spiral.
Keep identical: sucker mouth and teeth ring, gills, teal-grey skin, pale underside, thick body. Flat solid magenta #ff00ff background. No ground, no shadow, no water, no text, no border.
```

### 3.5 Acolyte (`acolyte`): medium, support that buffs other enemies
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky semi-chibi game sprite with solid, believable anatomy, about 4 heads tall, hunched. NOT a bobblehead, NOT a tiny cute mascot, NOT tall and thin, NOT a stiff mannequin. Must NOT look like the teal-hooded hero: no hood, no teal.
Subject: the Acolyte, a stooped bell-cult servant in a heavy bone-white and ochre robe with a stiff high collar, a smooth pale ceramic mask with no mouth on a bald head, a rope belt with three tiny brass bells, bare grey feet, and a brass censer swinging on a chain from one hand, glowing warm pale yellow with pale smoke.
Pose: hunched, the censer swung forward, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Acolyte master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same character at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right, three-quarter view.
Panel 1, wind-up: the censer swung high overhead, body arched back, glow brighter.
Panel 2, strike: the censer held out at arm's length with a ring of pale yellow smoke puffing out.
Panel 3, death: face-down, mask cracked, the censer tipped over beside it, glow out.
Keep identical: bone-white ochre robe, high collar, ceramic mask, rope belt with bells, censer, chunky hunched proportions. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.6 Diver (`diver`): medium, harpoon shooter with a slow reload
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky semi-chibi game sprite with solid, believable anatomy, about 4 heads tall counting the helmet. Broad chest, thick arms, big gloves and lead boots, sturdy legs. NOT a bobblehead, NOT a tiny cute mascot, NOT tall and thin, NOT a stiff mannequin.
Subject: the Diver, a drowned salvage diver in a heavy deep-blue canvas diving suit, a big round brass helmet with one front porthole glowing cyan and bolted side windows, brass collar bolts, a rusty air hose to a small back tank, holding a long harpoon gun with a clearly barbed tip.
Pose: braced wide stance, the harpoon gun aimed right at hip height, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no bubbles, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Diver master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same character at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right, three-quarter view.
Panel 1, wind-up: kneeling on one knee, the harpoon gun at the shoulder aimed right, porthole glowing brighter.
Panel 2, strike: firing, the gun kicked up, the barrel empty, body rocked back.
Panel 3, death: lying on its back, porthole dark, the gun beside it.
Keep identical: brass helmet, cyan porthole, blue suit, collar bolts, hose and tank, harpoon gun, chunky proportions. Flat solid magenta #ff00ff background. No ground, no shadow, no muzzle flash, no text, no border.
```

### 3.7 Silt Mortar (`siltMortar`): medium, stationary artillery that lobs shells
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable form, rendered exactly like the reference. NOT cute, NOT a mascot, NOT a smooth blob.
Subject: the Silt Mortar, a squat living mound of packed river silt and stacked stones with a short wide rusted iron mortar tube set into its top, angled up to the right. Two small glowing green eyes in the front, gill slits on the sides, pale shells stuck to it, and thick root-like legs gripping the ground.
Pose: planted and heavy, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Silt Mortar master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: the mound squashed low, the tube tilted steeply up, a dull amber glow inside the tube mouth.
Panel 2, strike: the mound jolted up, the tube recoiled, a grey-brown puff of silt smoke at the mouth.
Panel 3, death: a flat spread pile of silt and stones with the rusty tube lying on its side.
Keep identical: silt and stone mound, rusty tube, green eyes, shells, root legs. Flat solid magenta #ff00ff background. No projectile, no ground, no shadow, no text, no border.
```

### 3.8 Mirror Crab (`mirrorCrab`): medium-wide, tanky, reflects shots
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. NOT cute, NOT a mascot, NOT a dome blob.
Subject: the Mirror Crab, a wide heavy crab whose back is one big polished slab of dark mirror-stone with a sharp pale diagonal reflection streak across it. Two thick claws firmly attached and raised, the right claw bigger. Six jointed slate-grey legs with teal joints, and small stalked eyes with green points.
Pose: low defensive crouch, claws raised, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Mirror Crab master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same crab at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: claws pulled in, the mirror shell tilted up with the streak flaring bright.
Panel 2, strike: the big claw snapped forward to the right, fully open.
Panel 3, death: flipped on its back, legs curled, mirror cracked.
Keep identical: mirror shell and streak, claws, slate legs with teal joints, green eye points. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.9 Net Weaver (`netWeaver`): medium, throws slowing nets, deals no damage
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. Legs thick enough to read at small size. NOT cute, NOT a mascot, NOT thin and spindly.
Subject: the Net Weaver, a spider crab with six sturdy jointed legs, a spiny dusty-rose shell, small glowing green eye points, and two strong front arms holding a bundled fishing net of pale bone-coloured cord with brass float weights.
Pose: reared up on its legs with the net raised, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Net Weaver master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: reared back on its hind legs, the net swung high behind it.
Panel 2, strike: lunging forward, the net flung out to the right as a wide open mesh.
Panel 3, death: flat on the ground, legs curled in, the net tangled over it.
Keep identical: dusty-rose spiny shell, sturdy legs, green eyes, bone-cord net with brass floats. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.10 Swarmling (`swarmling`): tiny, fast swarm biter
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: chunky game creature, rendered like the reference. It is tiny in the game, so use only a few very large, simple shapes. NOT cute, NOT a mascot, NOT a round blob.
Subject: the Swarmling, a small fish-grub with a dark green back, a glowing pale green underside and tail tip, two tiny dark eyes, a short mouth of needle teeth, and two little fins it skitters on. No red at all.
Pose: skittering forward, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 hard-edged tones per material, light from upper left, very limited palette. Strong silhouette that reads at a tiny size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Swarmling master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same chunky pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, light from upper left. Facing right.
Panel 1, wind-up: curled back, mouth open, glow brighter. Panel 2, strike: lunged straight right, fully stretched. Panel 3, death: belly-up, glow out.
Keep identical: dark green back, glowing underside, needle teeth, fins, simple big shapes. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.11 Barbel (`barbel`): small, close-range brawler
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. NOT cute, NOT a mascot, NOT a blob. It is small in the game, so use few, large, clear shapes.
Subject: the Barbel, a heavy armoured catfish walking on four short thick lizard legs, a broad flat head with four long drooping whiskers, a wide lipped mouth, small glowing green eyes, bony plates down the back, slate-teal skin and a pale belly.
Pose: head low, ready to charge, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Barbel master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: reared up on its back legs, mouth open, whiskers flared.
Panel 2, strike: slammed forward head-first, mouth wide.
Panel 3, death: belly-up, whiskers limp, eyes dark.
Keep identical: four whiskers, flat head, back plates, slate-teal skin, pale belly. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.12 Harrier (`harrier`): medium, hovering strafer that shoots spines
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. NOT cute, NOT a mascot, NOT a smooth ball.
Subject: the Harrier, a hovering spined pufferfish held up by four beating teal fins drawn as clear fan shapes, a body covered in long sharp bone-white spines, a small hard beak, two narrow glowing green eyes, violet-slate skin (not bright blue) and a paler belly. It floats above the ground.
Pose: hovering, tilted toward the right, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Harrier master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: puffed up bigger with every spine standing straight out, eyes flared.
Panel 2, strike: deflating with a jolt, several spines missing from the right side, body tilted back.
Panel 3, death: lying deflated, spines flat, eyes dark.
Keep identical: violet-slate skin, bone spines, teal fins, beak, green eyes. Flat solid magenta #ff00ff background. No projectiles, no ground, no shadow, no text, no border.
```

### 3.13 Snapjaw (`snapjaw`): medium-long, lunging biter that punishes dodging
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. NOT cute, NOT a mascot, NOT a blob.
Subject: the Snapjaw, a low river predator with a crocodile-like snout as long as half its body, lined with an uneven row of bone-white teeth, small glowing green eyes on heavy brows, four thick clawed legs splayed wide, a ridged armoured back, and mud-tan hide with darker bands and a pale throat. No pink, no red.
Pose: low and coiled, ready to lunge, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Snapjaw master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: jaws gaping wide open, body pulled back low, back legs coiled.
Panel 2, strike: lunged fully forward, jaws slammed shut, body stretched long.
Panel 3, death: belly-up, jaw hanging open, eyes dark.
Keep identical: long toothed snout, brows, green eyes, ridged back, mud-tan banded hide, pale throat. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.14 Bellows (`bellows`): medium, sustained ranged that breathes puffs
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference. Clearly a living creature, NOT an object, NOT a coin or shield, NOT cute, NOT a mascot.
Subject: the Bellows, a hulking toad-like creature whose whole back is a living leather bellows with brass ribs, a wide head with a long brass-ringed nozzle snout pointing right, small glowing green eyes, thick front legs, warty slate-green skin and a pale belly.
Pose: squatting, bellows half-inflated, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Bellows master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: bellows fully inflated and tall, leaning back, nozzle raised.
Panel 2, strike: bellows crushed flat, nozzle thrust forward, a round pale grey puff at the tip.
Panel 3, death: on its side, the bellows torn and empty, eyes dark.
Keep identical: leather bellows with brass ribs, brass nozzle, green eyes, slate-green warty skin. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 3.15 Shell Drake (`shellDrake`): large, slow artillery that stays in cover
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body enemy creature for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game creature with solid, believable anatomy, rendered exactly like the reference, big and heavy. NOT cute, NOT a mascot, NOT a cartoon turtle.
Subject: the Shell Drake, a massive old river turtle with a domed barnacle-crusted slate shell, three short rusted iron chimneys growing from the shell, a beaked head with small glowing green eyes on a thick wrinkled neck, four elephant-like legs, and olive-grey skin.
Pose: planted, head out, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no smoke, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Shell Drake master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same creature at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: head pulled into the shell, legs braced, chimneys glowing dull amber inside.
Panel 2, strike: shell jolted down, a dark grey smoke puff from each chimney.
Panel 3, death: shell cracked and flat on the ground, head out and still, one chimney broken off.
Keep identical: barnacle shell, three rust chimneys, beaked head, olive skin. Flat solid magenta #ff00ff background. No projectiles, no ground, no shadow, no text, no border.
```

---

## 4. Bosses

Each boss has a master and an action strip. An attack-2 strip is optional.

### 4.1 Bell Keeper (`keeper`): hammer slams and self-tolls
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body boss character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game sprite with solid, believable anatomy, a hulking giant more than twice the reference hero's size, about 4 heads tall with a small head for its bulk. Huge arms, massive armoured hands, thick legs, big boots. NOT a bobblehead, NOT cute, NOT a robot, NOT a stack of boxes, no ball joints.
Subject: the Bell Keeper, a giant whose torso IS a huge cracked bronze church bell flaring wide at the hem, with teal verdigris in the cracks. From the bell's crown rises a small hooded head with two glowing green eyes under a little stone belfry roof. Long arms in dark chain-mail and slate cloth swing a long-handled iron hammer with a big block head. Armoured legs stand under the bell hem, and a heavy iron clapper hangs between them.
Pose: low wide stance, hammer held across the body, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Bell Keeper master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same boss at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right, three-quarter view.
Panel 1, wind-up: hammer raised high overhead in both hands, bell tilted back, eyes blazing.
Panel 2, strike: hammer slammed into the ground in front, body bent forward, stone chips at the hammer head.
Panel 3, death: fallen to its knees, the bell split down the middle, hammer dropped, eyes dark.
Keep identical: cracked bronze bell torso with teal cracks, hooded head, belfry roof, chain-mail arms, iron hammer, clapper, hulking chunky proportions. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Attack-2 strip (optional): the toll**
```
Generate an image (use image generation, not code). Attached: the Bell Keeper master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with two panels side by side, the same boss at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, light from upper left. Facing right.
Panel 1, wind-up: hammer drawn back sideways at shoulder height, aimed at its own bell, body twisted.
Panel 2, strike: hammer striking its own bell, two thin pale ring arcs around the bell.
Keep every detail identical. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 4.2 The Matron (`matron`): arcane volleys and summons
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body boss character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game sprite with solid, believable anatomy, a towering figure more than twice the reference hero's height, tall and imposing but still solid and heavy-robed. NOT a bobblehead, NOT cute, NOT a blob, NOT a cluster of orbs, NOT thin and spindly.
Subject: the Matron, a towering drowned abbess in a heavy dripping deep-violet gown with a tall dark veil, a narrow pale grey face with closed eyes glowing faint green under the lids, and a high brass collar. She has four arms: the upper pair grips a crooked driftwood staff topped with a caged glowing violet orb; the lower pair is folded in prayer at the waist. Kelp strands and tiny brass bells hang from the sleeves.
Pose: imposing upright stance, staff planted, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette, no magenta or hot pink on her. Strong silhouette that reads at small size. Figure fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Matron master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same boss at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: staff raised high, lower arms spread with glowing violet palms, eyes open and glowing green.
Panel 2, strike: staff swept forward, the orb flaring, three small violet orbs leaving it in a fan.
Panel 3, death: the gown collapsed in a heap, veil across it, staff broken, orb dark.
Keep identical: violet gown, veil, pale face, brass collar, four arms, orb staff, kelp and bells. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```

### 4.3 The Choir (`choir`): three singers, ring pulses
**Master**
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body boss group for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky game sprites with solid, believable anatomy, each singer about 4 heads tall like the reference hero, the whole group more than twice the hero's size. NOT cones, NOT Christmas trees, NOT cute, NOT bobbleheads.
Subject: the Choir, three drowned singers hanging by their wrists from a broken brass bell-yoke beam that rests on two short stone posts. Left: a tall singer. Middle: the leader, with a cracked brass halo. Right: a small hunched singer. They wear tattered slate-blue choir robes with bone-white collars, have pale grey faces, and sing with wide open mouths glowing green. Kelp hangs from the beam.
Pose: hanging and singing, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Group fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no border.
```
**Action strip**
```
Generate an image (use image generation, not code). Attached: the Choir master as the exact CHARACTER reference, and the hero image as the STYLE reference. A wide 16:9 image with three panels side by side, the same group at the same size, in the same detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left. Facing right.
Panel 1, wind-up: all three heads thrown back, mouths shut, robes drawn in.
Panel 2, strike: all three singing at full force, mouths wide and blazing green, robes blown outward, beam shaking.
Panel 3, death: yoke broken in the middle, all three singers fallen in a heap under it, mouths dark.
Keep identical: three distinct singers, cracked halo, slate-blue robes, bone collars, brass yoke, stone posts, kelp. Flat solid magenta #ff00ff background. No rings or effects, no ground, no shadow, no text, no border.
```

---

## 5. Shopkeeper (`shopkeeper`): master only
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood, not its design. One full-body character for a 2D action game, in detailed hand-crafted pixel art. Style: compact, chunky semi-chibi game sprite with solid, believable anatomy, about 4 heads tall, the same size as the reference hero. NOT a bobblehead, NOT a tiny cute mascot, NOT a stiff mannequin.
Subject: an old riverboat trader standing behind a small wooden market stall: a wide woven conical salakot hat, a long grey beard, a patched indigo coat with brass buttons, hands resting on the counter, and a brass lantern on a pole at the stall corner glowing warm pale yellow. On the counter: clay jars, a coil of rope and a small brass scale. The stall must not hide most of the figure.
Pose: leaning on the counter, friendly, three-quarter view facing right.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette. Strong silhouette that reads at small size. Subject fills about 80% of the image. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no signs, no border.
```

---

## 6. Weapons (1 image, held separately by the game)
```
Generate an image (use image generation, not code). The attached image is a STYLE reference only: match its pixel-art rendering, outline weight, shading and palette mood. One item sheet for a 2D action game, in detailed hand-crafted pixel art: six separate hand-held weapons in a 3-by-2 grid with wide gaps, each pointing right, each roughly the same length, chunky and readable at small size.
(1) Echo Horn: a flared brass bell-trumpet with a short grip. (2) Reed Blowpipe: a long bamboo blowpipe with brass bands. (3) Tide Fan: a large folding war fan with seashell-pink paper and dark wood ribs. (4) Brine Lance: a short spear with a wrapped shaft and a glowing teal crystal tip. (5) Silt Mortar: a stubby rusted-iron hand mortar with a wooden stock. (6) Chakram: a steel ring blade with notched teeth and a leather grip.
Pixel art rules: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 to 4 hard-edged tones per material, light from upper left, limited palette, no bright red. Flat solid magenta #ff00ff background. No hands, no ground, no shadow, no text, no labels, no border.
```

---

## 7. Room art (3 images per theme, cistern first)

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

## 7A. Animation strips (supersede every "Action strip" and "walk strip" above)

The **masters** in sections 2-5 still apply. Save the player's empty-hands edit as `player/player-master.png`.

Each action below is **one image of 4-6 frames**. More than 6 frames per image makes Gemini drift (the character changes between panels), so no strip goes above 6.

Gemini only draws the *poses*. Timing and easing live in code: the importer holds each frame for the time given in the tables in 7A.1. That is where ease-in and ease-out happen, together with the pose spacing each prompt asks for:
- **small pose changes** next to holds (slow in, slow out);
- **large pose changes** in the middle of an action (fast).

**Save names:**
- Enemies and bosses: `design/art/gemini/<id>/<id>-idle.png`, `-walk.png`, `-windup.png`, `-strike.png`, `-hit.png`, `-death.png`.
- Player: `-idle`, `-run`, `-aim`, `-dodge`, `-hit`, `-death`.

**How each strip prompt is built.** Each one says:
- attach the actor's master (as CHARACTER) plus `player-approved.jpg` (as STYLE);
- the actor's movement personality;
- every frame;
- the spacing;
- the secondary motion;
- what stays identical;
- the same scale and ground line;
- magenta background, frame order left to right.

**Image count:**

| What | Images |
|---|---|
| 18 actors × 6 strips | 108 |
| Player strips | 6 |
| Masters (player done) | 18 |
| Shopkeeper, weapons, room art | 21 |
| **Total** | **about 153** |

**If patience runs out:**
- Skip **idle** (code breathing works) and **hit** (code flash plus 3 px knockback).
- Skip **walk** for siltMortar (it never moves), harrier and choir (code bob).
- Minimum set: wind-up, strike and death for each enemy and boss, plus the player's run, aim, dodge and death. That is about 58 strips.

### 7A.1 Timing and easing tables (for the importer, `frames.json`)

**Loops and one-shots (ms per frame):**

| Action | Frames | Hold per frame (ms) | Notes |
|---|---|---|---|
| idle | 4 | 500, 300, 500, 300 | Long holds on the two extremes (frames 1 and 3) give ease in and out at the breath peaks. |
| walk / run | 6 | contacts (1, 4) ×1.2, passing (2, 5) ×0.8, the rest ×1.0 of the per-actor step time | Loop. |
| hit | 4 | 60, 100, 100, 140 | Frame 1 is the impact. Code adds the white flash on frame 1 and a 3 px knockback that eases out. |
| death | 5 | 80, 120, 200, 150, 400 | Then the `_rig` dissolve over 8 frames. |
| player aim/fire | 4 | 60 raise, hold frame 2 while firing, 50 recoil (frame 3 = shot frame, loops 2-3 per shot), 90 settle | |
| player dodge | 5 | 10%, 20%, 30%, 25%, 15% of the dodge duration | Frame 3 is the smear at peak speed. |

**Phase-mapped attack rows** (percent of the state's duration from `content.ts`):

| Row | Frames used | Split | Hit frame |
|---|---|---|---|
| telegraph (wind-up strip) | 1-4 | 15 / 15 / 25 / **45** | none. Frame 4 is the readable hold; code adds the danger rim from 60% of the telegraph. |
| active (strike strip) | 1-3 | 20 / **35** / 45 | **strike frame 2** = contact or release |
| recover (strike strip) | 4-6 | 25 / 35 / 40 | none |

**Per-actor timings** (seconds, from `content.ts`; "SS" = read from `STRIP_SETTINGS.live`, "BT" = read `bossTiming` in `champion.ts`):

| Actor | Telegraph | Active | Recover | Step time per walk frame (ms) |
|---|---|---|---|---|
| player | n/a | n/a | n/a | run 90 |
| mudskipper | 0.55 | 0.42 | 0.8 | 100 |
| warden | 0.5 | 0.2 | 0.8 | 160 |
| caster | 0.8 | 0.2 | 0.9 | 150 |
| lamprey | 0.4 | 0.25 | 0.7 | 100 |
| acolyte | 0.6 | 0.2 | 0.9 | 170 |
| diver | 0.6 | 0.2 | 1.4 | 170 |
| siltMortar | 1.1 | 0.2 | 0.9 | no walk |
| mirrorCrab | 0.5 | 0.2 | 0.8 | 100 |
| netWeaver | 0.8 | 0.2 | 0.9 | 140 |
| swarmling | 0.3 | 0.15 | 0.5 | 60 |
| barbel, harrier, snapjaw, bellows, shellDrake | SS | SS | SS | 120, 120, 140, 160, 200 |
| keeper, matron, choir | BT | BT | BT | 200, 200, 240 |

### 7A.2 Player (`player`): nimble, light on the feet, leads with the shoulder

Secondary motion on every strip:
- the brass chest bell lags 1 frame behind the torso;
- the three cloak tails lag 2 frames and overshoot before settling;
- the hood tip lags 1 frame.

**Idle (4 frames)**
```
Generate an image (use image generation, not code). Attached: player-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a looping combat-ready idle of the same hooded hero, empty hands.
Personality: alert and light, weight shifting side to side, never still.
Frame 1: low wide stance, weight on the back leg, chest down (exhale), cloak tails hanging.
Frame 2: a small change only: chest rising, weight drifting toward centre, bell swinging back slightly.
Frame 3: the opposite extreme: chest up (inhale), shoulders 1 pixel higher, weight on the front leg, cloak tails lifting slightly.
Frame 4: a small change only: chest sinking, the bell catching up and swinging forward, the tails still lifting (lagging).
Asymmetry: the shoulders tilt opposite to the hips. Keep identical: teal hood, cyan eyes, steel pauldron and bracer, brass chest bell, belts, torn cloak, boots, about 4 heads tall chunky proportions, empty hands.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Run (6 frames)**
```
Generate an image (use image generation, not code). Attached: player-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a looping run cycle to the right, empty hands.
Personality: low, quick, leaning forward, pumping arms.
Frame 1 (contact): left heel striking forward, right leg pushing off behind, body at its lowest, leaning forward.
Frame 2 (down-passing): body dips lower, knee bent, the right leg swinging through, arms crossing.
Frame 3 (up-passing): body at its highest, the right knee high, the left foot pushing off, cloak tails streaming back flat.
Frame 4 (contact): mirror of frame 1, right heel strikes, left leg behind.
Frame 5: mirror of frame 2. Frame 6: mirror of frame 3.
Arcs: the head moves in a gentle wave, low at the contacts and high at the passing frames. Secondary: the cloak tails trail 2 frames behind and whip up at the high frames; the bell bounces 1 frame late. Arms swing opposite to the legs. Keep identical: hood, eyes, armour, bell, belts, cloak, boots, proportions, empty hands.
Same character, same size, the planted foot on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Aim / fire (4 frames)**
```
Generate an image (use image generation, not code). Attached: player-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the hero raising empty hands to aim and fire a weapon to the right (the game draws the weapon, so draw NO weapon).
Frame 1 (raise): a small change from idle: hands lifting toward the chest, weight moving onto the front leg.
Frame 2 (aim hold): both hands forward at chest height gripping an invisible weapon, elbows locked, torso leaning in, feet planted wide, very stable.
Frame 3 (shot, recoil): shoulders and hands kicked back and up by about 3 pixels, head jolted back, the cloak and bell snapping forward from inertia.
Frame 4 (settle): halfway back between frames 3 and 2, a slight overshoot forward, the cloak still swinging.
Keep identical: hood, eyes, armour, bell, belts, cloak, boots, chunky proportions, empty hands.
Same character, same size, feet on the same ground line, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No weapon, no muzzle flash, no ground, no shadow, no speed lines, no text, no border.
```
**Dodge (5 frames)**
```
Generate an image (use image generation, not code). Attached: player-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: a fast dodge roll to the right.
Frame 1 (anticipation): crouched low, knees deeply bent, arms pulled in, body squashed a little wider and shorter.
Frame 2 (launch): diving forward and low, body stretched long, the back leg straight, the cloak lifting.
Frame 3 (smear, fastest): tucked into a ball mid-roll, the body and cloak stretched horizontally into a longer oval, the hood a blur of teal shapes (a stretched shape, not speed lines).
Frame 4 (unroll): coming out of the roll on one knee, the cloak wrapping around and still flying forward (follow-through).
Frame 5 (settle): rising into a low wide stance, a slight overshoot forward, the cloak tails swinging back down.
Spacing: frames 2 to 4 are big jumps; frames 1 and 5 are near-idle holds. Keep identical: hood, eyes, armour, bell, cloak colours, boots, proportions.
Same character, same scale (a squash or stretch of at most 15%), the ground line the same in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no dust, no text, no border.
```
**Hit (4 frames)**
```
Generate an image (use image generation, not code). Attached: player-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the hero taking a hit from the right.
Frame 1 (impact): the body snapped back and squashed, the head whipped back, eyes squeezed into slits, arms flung out.
Frame 2 (knockback peak): leaning far back on the back heel, the front foot lifted, the cloak and bell flung forward.
Frame 3 (rebound): swinging forward past upright (overshoot), crouching slightly, the cloak still flying back.
Frame 4 (settle): back in a guarded low stance, the cloak tails still swaying down.
Keep identical: hood, eyes, armour, bell, belts, cloak, boots, proportions, empty hands.
Same character, same size, the planted foot on the same ground line, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no impact effects, no ground, no shadow, no text, no border.
```
**Death (5 frames)**
```
Generate an image (use image generation, not code). Attached: player-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the hero's death.
Frame 1 (struck): jolted upright and stiff, the head thrown back, arms out.
Frame 2 (buckle): knees giving way, the body twisting toward the viewer, the bell swinging wide.
Frame 3 (fall): falling forward and down onto the knees, hands reaching toward the ground, the cloak billowing up behind (lag).
Frame 4 (impact): face down on the ground, the body flattened slightly, the cloak still in the air above.
Frame 5 (rest): still, the cloak settled over the body, the eye glow out.
Arcs: the head travels in a curve downward and forward. Keep identical: hood, armour, bell, cloak colours, boots.
Same character, same scale, the same ground line, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no border.
```

### 7A.3 Enemies and bosses: six strips each

Every prompt below ends with the same closing line, written out in full inside each prompt:

> Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.

**Spacing rule written into each prompt:**
- Wind-up: frames 1-2 change slightly from idle (slow out); frame 3 is a big jump; frame 4 is the extreme held pose.
- Strike: frames 1-2 are big jumps (fast), frame 3 overshoots, frames 4-6 ease back with small changes.

#### Warden (`warden`): ponderous; every step sinks, the shield has inertia, chains rattle late
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: warden-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a heavy breathing guard idle.
Frame 1: braced behind the door shield, shoulders down. Frame 2: a small change only: the chest rising, the shield lifting 1 pixel. Frame 3: shoulders at their highest, the visor slit brighter, the club swaying back. Frame 4: a small change only: sinking, the club swinging forward late (lag).
Keep identical: domed helmet, green visor slit, barnacles, rust strap, door shield with brass ring, iron club, slate colours, heavy chunky proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: warden-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a slow, heavy stomping walk to the right behind the shield.
Frame 1: the left foot slams down, knees bent, the body sinking to its lowest (weight landing). Frame 2: the right leg lifting, the body still low. Frame 3: the right leg passing, the body at its highest, the shield tipped back slightly. Frame 4: mirror of frame 1 with the right foot. Frame 5: mirror of frame 2. Frame 6: mirror of frame 3.
Secondary: the shield lags 1 frame behind the body's up-and-down; the club swings opposite to the legs. Keep identical: helmet, visor, barnacles, strap, shield, club, colours, proportions.
Same character, same size, the planted foot on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: warden-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Warden winding up a shield slam.
Frame 1: a small change from idle: crouching slightly, gripping the shield with both hands. Frame 2: a small change: the shield starting to rise, weight going back. Frame 3: a big change: the shield above the shoulders, the body arching back. Frame 4 (held extreme): the shield raised high overhead, the body arched far back on the back leg, the visor blazing green, a huge silhouette change from idle.
Keep identical: helmet, visor, barnacles, strap, door shield with brass ring, club, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: warden-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the Warden slamming the shield down in front of it, then recovering.
Frame 1 (smear): the shield halfway down in a fast arc, the body and shield stretched along the arc. Frame 2 (contact): the shield bottom smashed into the ground in front, the body lunged forward, knees bent, the body squashed. Frame 3 (overshoot): the body tipping further forward past the shield, the club swinging forward late. Frame 4: a small change: the shield dragging upright, the body pulling back. Frame 5: shoulders slumped, the head low, exposed. Frame 6: nearly back to idle guard, the club still swaying.
Keep identical: helmet, visor, barnacles, strap, shield, club, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: warden-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Warden taking a hit from the right; it barely moves because it is heavy.
Frame 1: the shield jolted back into its chest, the head tucked. Frame 2: rocked back onto its heels by a small amount. Frame 3: a heavy rebound forward past upright. Frame 4: settled into the guard, the club still swinging.
Keep identical: helmet, visor, barnacles, strap, shield, club, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: warden-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Warden's death, a slow toppling of a heavy body.
Frame 1: stiffened, the visor flaring. Frame 2: dropping to one knee, the shield sliding away. Frame 3: tipping sideways, the club falling from the hand. Frame 4: crashing onto its side, the body squashed flat on impact, the shield bouncing up. Frame 5: still on its side, the shield flat beside it, the visor dark.
Keep identical: helmet, barnacles, strap, shield, club, colours, proportions.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no speed lines, no text, no numbers, no border.
```

#### Mudskipper (`mudskipper`): twitchy; snaps between poses with few in-betweens, the tail whips through after every move
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: mudskipper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a twitchy idle.
Frame 1: crouched, the eyes looking forward. Frame 2: the head jerked up, the eyes swivelled left. Frame 3: back down, the eyes looking right, the throat puffed out. Frame 4: the tail flicking to the other side, the gills fluttering.
Keep identical: flat head, bulging green eyes, dorsal fin, fin-arms, mud-brown skin, pale belly, chunky anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: mudskipper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a lurching fin-crawl to the right.
Frame 1: the left fin-arm planted forward, the body low. Frame 2: heaving forward over the fin, the tail swinging right. Frame 3: the body lifted, the tail whipping (lagging). Frame 4: the right fin-arm planted forward. Frame 5: heaving forward, the tail swinging left. Frame 6: lifted, the tail whipping the other way.
Keep identical: head, eyes, dorsal fin, colours, anatomy.
Same character, same size, the planted fin on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: mudskipper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Mudskipper coiling to pounce.
Frame 1: a small change from idle: the eyes locking forward. Frame 2: a small change: sinking lower, the fins spreading. Frame 3: a big change: coiled back on the tail like a spring, the head raised. Frame 4 (held extreme): compressed to the maximum, the body squashed wide and short, the mouth opening, the eyes flared.
Keep identical: head, eyes, dorsal fin, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: mudskipper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a lunging bite, then a recovery.
Frame 1 (smear): leaping forward, the body stretched long and thin, the fins swept back. Frame 2 (contact): the mouth wide open at full reach, the body at maximum stretch. Frame 3 (overshoot): landing on its chin, the tail whipping up over its back. Frame 4: flopped flat on its belly, the tail slapping down. Frame 5: panting, the fins splayed. Frame 6: a small change: pushing back up toward the crouch.
Keep identical: head, eyes, dorsal fin, colours, anatomy.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: mudskipper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Mudskipper hit from the right.
Frame 1: squashed flat, the eyes squeezed. Frame 2: knocked onto its tail, the head thrown back. Frame 3: springing forward past its normal pose. Frame 4: back in the crouch, the tail still wagging.
Keep identical: head, eyes, dorsal fin, colours, anatomy.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: mudskipper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Mudskipper's death.
Frame 1: stiff, the eyes wide. Frame 2: flipping up in the air, the body curled. Frame 3: falling, rotated onto its side. Frame 4: landed belly-up, the body squashed on impact. Frame 5: still, the fins limp, the eyes dark.
Keep identical: head, dorsal fin, colours, anatomy.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no speed lines, no text, no numbers, no border.
```

#### Caster (`caster`): floaty and gliding; the hands lead, the robe hem lags heavily, motion is smooth like a sine wave
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: caster-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a hovering, swaying idle.
Frame 1: upright, the raised hand glowing softly. Frame 2: a small change: drifting 1 pixel up, the hem lagging below. Frame 3: at its highest, the fingers curling, the glow brighter. Frame 4: a small change: drifting down, the hem still rising (lag).
Keep identical: pointed violet cowl, void face, violet eye-lights, brass belt and clasps, ragged hem, chunky proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: caster-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a gliding walk to the right, the feet barely visible under the robe.
Frames 1 to 3: the left foot steps forward while the robe hem sweeps back and then swings forward. Frames 4 to 6: the same with the right foot. The body rises at frames 2 and 5. The raised hand stays steady (it leads the motion). The hem trails 2 frames behind the body.
Keep identical: cowl, void face, eye-lights, brass belt, ragged hem, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: caster-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Caster gathering a bolt.
Frame 1: a small change from idle: the hand drawing back. Frame 2: a small change: both hands meeting at the chest, a small violet orb forming. Frame 3: a big change: the body twisting away, the arms drawn back over the shoulder, the orb larger. Frame 4 (held extreme): fully coiled back, the orb bright in the palm, the cowl tilted, the hem flaring.
Keep identical: cowl, void face, eye-lights, belt, hem, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects other than the orb, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: caster-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: throwing the bolt, then recovering.
Frame 1 (smear): the arm whipping forward, the sleeve stretched long. Frame 2 (release): the arm fully extended to the right, palm open, the orb just leaving the fingertips. Frame 3 (overshoot): leaning past the arm, the robe flaring back. Frame 4: a small change: the arm dropping, the body hunched. Frame 5: hunched and limp, the glow out. Frame 6: a small change: straightening toward idle, the hem still swinging.
Keep identical: cowl, void face, eye-lights, belt, hem, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects other than the orb, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: caster-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Caster hit from the right.
Frame 1: folded back at the waist, the cowl jolted. Frame 2: drifting back, the hem whipped forward. Frame 3: swaying forward past upright. Frame 4: settled, the hem still rippling.
Keep identical: cowl, void face, eye-lights, belt, hem, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no effects, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: caster-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Caster's death as the robe empties.
Frame 1: arched back, the eye-lights flaring. Frame 2: the body sagging, the cowl drooping. Frame 3: the robe folding in on itself, half its height. Frame 4: the robe collapsing in a heap, settling. Frame 5: an empty robe crumpled flat with the brass belt on top.
Keep identical: robe colours, belt, hem.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no speed lines, no text, no numbers, no border.
```

#### Lamprey (`lamprey`): whip-like; every move is an S-wave travelling from the head down to the tail
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: lamprey-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a swaying reared idle.
Frame 1: S-curve, the head leaning right. Frame 2: the head centred, the curve moving down the body. Frame 3: the head leaning left, the tail curving right. Frame 4: the head centred, the wave reaching the tail. The mouth pulses open and shut.
Keep identical: sucker mouth with bone teeth ring, gills, teal-grey skin, pale underside, thick body.
Same character, same size, the tail coil on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no water, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: lamprey-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: an upright slither to the right.
Frames 1 to 6: a single S-wave travels from the head down to the tail across the six frames, so that frame 6 flows back into frame 1. The head stays nearly level, moving in a small figure-eight. The coil on the ground shifts left and right.
Keep identical: mouth, teeth ring, gills, colours, thickness.
Same character, same size, the coil on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no water, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: lamprey-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Lamprey coiling to lunge.
Frame 1: a small change from idle: the head lowering. Frame 2: a small change: the body beginning to coil. Frame 3: a big change: coiled tight and low, the head pulled far back. Frame 4 (held extreme): compressed into a tight Z, the mouth gaping wide showing the whole teeth ring.
Keep identical: mouth, teeth, gills, colours, thickness.
Same character, same size, the coil on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no water, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: lamprey-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the lunge and recovery.
Frame 1 (smear): launched forward, the body stretched almost straight and thinner. Frame 2 (contact): fully extended horizontally to the right, mouth open. Frame 3 (overshoot): the head snapping shut, the tail still whipping forward. Frame 4: sprawled along the ground in a loose wave. Frame 5: a small change: the head lifting. Frame 6: rising back into a low S-curve.
Keep identical: mouth, teeth, gills, colours, thickness.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no water, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: lamprey-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Lamprey hit from the right.
Frame 1: the head snapped back, the body kinked. Frame 2: the kink travelling down the body. Frame 3: the head swinging forward past upright. Frame 4: back in the S-curve, the tail still twitching.
Keep identical: mouth, teeth, gills, colours, thickness.
Same character, same size, the coil on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no water, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: lamprey-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Lamprey's death.
Frame 1: rigid and straight up. Frame 2: toppling sideways. Frame 3: falling, the body bending like a rope. Frame 4: hitting the ground in a loose wave that bounces. Frame 5: still, in a limp spiral.
Keep identical: mouth, teeth, colours, thickness.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no water, no text, no numbers, no border.
```

#### Acolyte (`acolyte`): a shuffling sway; the censer pendulum is the main secondary motion and always lags and overshoots
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: acolyte-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a swaying idle with the censer swinging.
Frame 1: leaning left, the censer swung right (the far end of its swing). Frame 2: upright, the censer passing under the hand. Frame 3: leaning right, the censer swung left. Frame 4: upright, the censer passing back. The smoke drifts upward.
Keep identical: bone-white ochre robe, high collar, ceramic mask, rope belt with three bells, brass censer, hunched chunky proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: acolyte-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a hunched shuffle to the right.
Frame 1: the left foot shuffles forward. Frame 2: the body rocks over it. Frame 3: the right foot drags. Frames 4 to 6: the mirror of frames 1 to 3. The censer swings opposite to the body, 1 frame late, and overshoots at each end. The belt bells jingle (tilted).
Keep identical: robe, collar, mask, belt bells, censer, colours, proportions.
Same character, same size, the planted foot on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: acolyte-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Acolyte winding up a blessing.
Frame 1: a small change: the censer drawn back. Frame 2: a small change: the body leaning back. Frame 3: a big change: the censer swung up overhead in a wide arc. Frame 4 (held extreme): the censer at the top of its arc, the body arched back, the glow at its brightest.
Keep identical: robe, collar, mask, belt bells, censer, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: acolyte-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the blessing swing, then recovery.
Frame 1 (smear): the censer sweeping down and forward, the chain stretched. Frame 2 (release): the censer thrust out at arm's length to the right, a ring of pale yellow smoke bursting from it. Frame 3 (overshoot): the censer swinging up past the hand. Frame 4: the censer swinging back under. Frame 5: hunched low, the censer resting on the ground, the glow dim. Frame 6: a small change: lifting the censer toward idle.
Keep identical: robe, collar, mask, belt bells, censer, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: acolyte-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Acolyte hit from the right.
Frame 1: recoiling, the mask jolted back. Frame 2: stumbling back, the censer flung forward. Frame 3: swaying forward past upright, the censer swinging back. Frame 4: settled, the censer still swinging.
Keep identical: robe, collar, mask, belt bells, censer, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: acolyte-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Acolyte's death.
Frame 1: stiff, the mask cracking. Frame 2: dropping to the knees, the censer swinging wide. Frame 3: falling forward, the censer hitting the ground. Frame 4: face down, the body bouncing slightly, the censer tipping. Frame 5: still, the censer on its side, the glow out.
Keep identical: robe, collar, mask, belt bells, censer, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Diver (`diver`): deliberate and stiff; heavy boots, a big recoil, and the air hose sways late
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: diver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a heavy breathing idle.
Frame 1: braced, the harpoon gun level. Frame 2: a small change: the helmet rising as it breathes in, the porthole brighter. Frame 3: at its highest, the hose curving up. Frame 4: a small change: sinking, the hose sagging late.
Keep identical: round brass helmet, cyan porthole, deep blue suit, collar bolts, lead boots, hose and tank, barbed harpoon gun, chunky proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no bubbles, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: diver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a heavy, trudging walk to the right, the gun held level.
Frame 1: the left boot thuds down, knees bent, the body at its lowest. Frame 2: the right boot lifts slowly. Frame 3: passing, the body at its highest, the helmet tilting. Frames 4 to 6: the mirror with the right boot. The hose swings 1 frame late.
Keep identical: helmet, porthole, suit, bolts, boots, hose, tank, gun, colours, proportions.
Same character, same size, the planted boot on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no bubbles, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: diver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Diver taking aim.
Frame 1: a small change: the gun lifting. Frame 2: a small change: one knee bending. Frame 3: a big change: kneeling on one knee, the gun rising to the shoulder. Frame 4 (held extreme): kneeling and locked, the gun at the shoulder aimed right, the porthole blazing.
Keep identical: helmet, porthole, suit, bolts, boots, hose, tank, gun, colours, proportions.
Same character, same size, the planted foot on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no bubbles, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: diver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: firing, then a long reload.
Frame 1 (release): the gun kicked up hard, the harpoon gone, the body rocked back. Frame 2 (peak recoil): leaning far back on the kneeling leg, the gun pointing up. Frame 3 (overshoot): rocking forward past centre. Frame 4: standing up, the gun pointed down. Frame 5: one hand pushing a new harpoon into the barrel. Frame 6: a small change: the gun lifting back toward level.
Keep identical: helmet, porthole, suit, bolts, boots, hose, tank, gun, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No muzzle flash, no ground, no shadow, no bubbles, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: diver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Diver hit from the right.
Frame 1: the helmet jolted back, the gun dipping. Frame 2: leaning back, the hose flung forward. Frame 3: rebounding forward past upright. Frame 4: braced again, the hose still swaying.
Keep identical: helmet, porthole, suit, bolts, boots, hose, tank, gun, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no bubbles, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: diver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Diver's death.
Frame 1: stiff, the porthole flickering. Frame 2: staggering back, the gun slipping. Frame 3: toppling backward. Frame 4: landing on its back, the heavy body barely bouncing, the gun clattering beside it. Frame 5: still, the porthole dark.
Keep identical: helmet, suit, bolts, boots, hose, tank, gun, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no bubbles, no text, no numbers, no border.
```

#### Silt Mortar (`siltMortar`): a sloshing mass; squash and stretch, a slow build then a violent pop. No walk strip (it never moves).
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: siltMortar-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a breathing idle.
Frame 1: the mound settled low and wide. Frame 2: a small change: swelling taller, the gills opening. Frame 3: at its tallest and narrowest, the tube tilting up 1 pixel. Frame 4: a small change: settling, the silt sloshing down the sides late.
Keep identical: silt and stone mound, rusty mortar tube, green eyes, shells, root legs, colours.
Same character, same size, the base on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: siltMortar-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Silt Mortar charging a shot.
Frame 1: a small change: the tube tilting up. Frame 2: a small change: the mound beginning to squash. Frame 3: a big change: squashed low and wide, the tube aimed steeply up. Frame 4 (held extreme): squashed to the maximum, a dull amber glow inside the tube mouth, the eyes squeezed shut.
Keep identical: mound, stones, tube, eyes, shells, roots, colours.
Same character, same size, the base on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: siltMortar-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: firing, then recoil.
Frame 1 (release): the mound stretched tall and thin, a grey-brown silt puff at the tube mouth. Frame 2 (peak): at maximum stretch, the tube recoiled back. Frame 3 (overshoot): slamming down, squashed wider than idle. Frame 4: a wobble up. Frame 5: a smaller wobble down, the eyes half closed. Frame 6: a small change: back to idle.
Keep identical: mound, stones, tube, eyes, shells, roots, colours.
Same character, same size, the base on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No projectile, no ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: siltMortar-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Silt Mortar hit from the right.
Frame 1: dented in on the right side, a stone knocked loose. Frame 2: bulging out on the left. Frame 3: wobbling back past centre. Frame 4: settled, silt trickling.
Keep identical: mound, stones, tube, eyes, shells, roots, colours.
Same character, same size, the base on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: siltMortar-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Silt Mortar's death.
Frame 1: cracks spreading, the eyes flaring. Frame 2: splitting apart, the tube tipping. Frame 3: slumping into a spreading pile. Frame 4: the tube falling onto its side, the silt splashing outward. Frame 5: a flat pile of silt and stones with the tube lying still.
Keep identical: colours, tube, shells.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no text, no numbers, no border.
```

#### Mirror Crab (`mirrorCrab`): a sideways scuttle with staccato leg ripples; the shell stays level and stable; the claw snaps
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: mirrorCrab-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a guarded idle.
Frame 1: low crouch, claws raised. Frame 2: the big claw clicking open. Frame 3: the big claw snapping shut, the small claw opening, the eye stalks turning. Frame 4: the legs shifting one by one, the shell staying level.
Keep identical: mirror shell with diagonal streak, attached claws (right one bigger), slate legs with teal joints, green eye points.
Same character, same size, the legs on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: mirrorCrab-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a sideways scuttle to the right.
Frames 1 to 6: the three leg pairs step in a rippling sequence (front, middle, back), with one pair lifted in each frame. The shell stays level and bobs at most 1 pixel. The claws stay raised and sway slightly.
Keep identical: mirror shell and streak, claws, legs, joints, eyes.
Same character, same size, the legs on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: mirrorCrab-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Mirror Crab preparing to snap and reflect.
Frame 1: a small change: the claws pulling in. Frame 2: a small change: the shell tilting up. Frame 3: a big change: the shell tilted up toward the viewer, the big claw drawn far back. Frame 4 (held extreme): the shell fully tilted, the reflection streak blazing bright, the big claw cocked wide open.
Keep identical: mirror shell and streak, claws, legs, joints, eyes.
Same character, same size, the legs on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: mirrorCrab-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a claw snap, then recovery.
Frame 1 (smear): the big claw shooting forward, stretched longer. Frame 2 (contact): the claw fully extended to the right, snapping shut. Frame 3 (overshoot): the body sliding forward behind the claw. Frame 4: the claw pulling back. Frame 5: the shell tipped down flat, the legs splayed. Frame 6: a small change: rising back into the guard.
Keep identical: mirror shell and streak, claws, legs, joints, eyes.
Same character, same size, the legs on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: mirrorCrab-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Mirror Crab hit from the right.
Frame 1: the shell jolted, the claws flinching in. Frame 2: sliding back, the legs braced. Frame 3: rocking forward. Frame 4: settled, the claws raised again.
Keep identical: mirror shell and streak, claws, legs, joints, eyes.
Same character, same size, the legs on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: mirrorCrab-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Mirror Crab's death.
Frame 1: a crack running across the mirror. Frame 2: the legs buckling. Frame 3: flipping up onto its side. Frame 4: landing on its back, bouncing, the legs flailing. Frame 5: still on its back, the legs curled.
Keep identical: shell, claws, legs, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Net Weaver (`netWeaver`): eerie and tall; the legs ripple in sequence, the body rises and falls, the net drapes with lag
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: netWeaver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a swaying idle on tall legs.
Frame 1: the body high, the net held up. Frame 2: a small change: the body dipping, the net drooping late. Frame 3: low, the legs bent outward. Frame 4: a small change: rising, the net still sagging.
Keep identical: dusty-rose spiny shell, six sturdy legs, green eyes, bone-cord net with brass floats.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: netWeaver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a stalking walk to the right.
Frames 1 to 6: the legs step in a ripple from back to front, two legs lifted per frame. The body rises on frames 2 and 5. The net swings 1 frame behind the body.
Keep identical: shell, legs, eyes, net, floats, colours.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: netWeaver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Net Weaver preparing a throw.
Frame 1: a small change: the net gathered. Frame 2: a small change: rearing up. Frame 3: a big change: reared on its hind legs, the net swung back. Frame 4 (held extreme): fully reared, the net high behind the shell, the front legs spread wide.
Keep identical: shell, legs, eyes, net, floats, colours.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: netWeaver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the net throw, then recovery.
Frame 1 (smear): the arms whipping forward, the net stretched along the arc. Frame 2 (release): the net flung out to the right, opening into a wide mesh. Frame 3 (overshoot): the body lunging past, the arms empty. Frame 4: crouched low, the legs splayed. Frame 5: still low. Frame 6: a small change: rising, a new net bundle in its arms.
Keep identical: shell, legs, eyes, net colours, floats.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: netWeaver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Net Weaver hit from the right.
Frame 1: the body jerked back, the legs flinching. Frame 2: tilted back on its hind legs. Frame 3: tipping forward past centre. Frame 4: steady, the net swaying.
Keep identical: shell, legs, eyes, net, floats, colours.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: netWeaver-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Net Weaver's death.
Frame 1: rigid, the legs straight out. Frame 2: the legs buckling outward. Frame 3: the body dropping. Frame 4: hitting the ground, the legs folding in. Frame 5: still, the legs curled, the net tangled over it.
Keep identical: shell, legs, net, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Swarmling (`swarmling`): frantic; constant wiggle, snap poses, very simple shapes
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: swarmling-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a jittery idle using few, large shapes.
Frame 1: the tail bent left. Frame 2: the body straight, the mouth open. Frame 3: the tail bent right. Frame 4: the body straight, the mouth shut, the glow pulsing.
Keep identical: dark green back, glowing pale green underside and tail tip, needle teeth, fins, simple chunky shapes.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 hard-edged tones, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: swarmling-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a frantic skitter to the right.
Frames 1 to 6: a fast wriggle, the tail flicking left, centre, right, centre, left, centre. The fins alternate. The body hops 1 pixel on frames 2 and 5.
Keep identical: colours, teeth, fins, simple shapes.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 hard-edged tones, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: swarmling-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Swarmling about to bite.
Frame 1: freezing still. Frame 2: curling back. Frame 3: curled tight, the mouth opening. Frame 4 (held extreme): coiled into a C, the mouth wide, the glow brightest.
Keep identical: colours, teeth, fins, simple shapes.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 hard-edged tones, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: swarmling-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a lunging bite, then recovery.
Frame 1 (smear): stretched long and thin, darting right. Frame 2 (contact): the jaws snapping. Frame 3 (overshoot): the tail whipping past. Frame 4: flopped flat. Frame 5: the glow dim. Frame 6: wriggling back up.
Keep identical: colours, teeth, fins, simple shapes.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 hard-edged tones, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: swarmling-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Swarmling hit from the right.
Frame 1: squashed flat. Frame 2: bounced back and curled. Frame 3: springing forward. Frame 4: normal pose, the tail wagging.
Keep identical: colours, teeth, fins, simple shapes.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 hard-edged tones, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: swarmling-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Swarmling's death.
Frame 1: stiff. Frame 2: flipping up. Frame 3: upside down in the air. Frame 4: landed belly-up, bouncing. Frame 5: still, the glow gone dark green.
Keep identical: colours, shapes.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3 hard-edged tones, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Barbel (`barbel`): a bulldog swagger; low-slung shoulders roll, and the whiskers lag heavily and whip
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: barbel-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a brawler's idle.
Frame 1: low, the head down. Frame 2: the shoulders rolling left, the whiskers swinging right. Frame 3: the head up, the mouth working. Frame 4: the shoulders rolling right, the whiskers swinging left late.
Keep identical: four long whiskers, flat head, green eyes, bony back plates, slate-teal skin, pale belly, chunky anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: barbel-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a swaggering four-legged walk to the right.
Frame 1: the front-left and back-right legs forward. Frame 2: the body rolling over them. Frame 3: passing, the body high. Frames 4 to 6: the mirror. The whiskers swing 2 frames late; the tail counter-swings.
Keep identical: whiskers, head, eyes, plates, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: barbel-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Barbel rearing to charge.
Frame 1: a small change: the head lowering. Frame 2: a small change: the weight going back. Frame 3: a big change: rearing up on the back legs. Frame 4 (held extreme): fully reared, the mouth open, the whiskers flared wide.
Keep identical: whiskers, head, eyes, plates, colours, anatomy.
Same character, same size, the planted feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: barbel-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a head-slam charge, then recovery.
Frame 1 (smear): diving forward, the body stretched. Frame 2 (contact): head-first slam, the mouth wide, the body squashed. Frame 3 (overshoot): the back end lifting, the whiskers whipping forward. Frame 4: dropping flat. Frame 5: the head down, the whiskers on the ground. Frame 6: a small change: back toward idle.
Keep identical: whiskers, head, eyes, plates, colours, anatomy.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: barbel-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Barbel hit from the right.
Frame 1: the head snapped back. Frame 2: sliding back, the whiskers flung forward. Frame 3: a forward rebound. Frame 4: settled, the whiskers swinging.
Keep identical: whiskers, head, eyes, plates, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: barbel-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Barbel's death.
Frame 1: stiff. Frame 2: rolling to its side. Frame 3: on its side, the legs kicking. Frame 4: rolling belly-up with a bounce. Frame 5: still, the whiskers limp, the eyes dark.
Keep identical: whiskers, plates, colours, anatomy.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Harrier (`harrier`): a hovering bob; the fins flap in a cycle, and inflation is the big squash and stretch
Optional to skip: walk (code bob works).

**Idle (4)**
```
Generate an image (use image generation, not code). Attached: harrier-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a hovering idle.
Frame 1: fins up, the body low. Frame 2: fins level, the body rising. Frame 3: fins down, the body at its highest. Frame 4: fins level, the body sinking. The spines sway 1 frame late.
Keep identical: violet-slate spined body, bone spines, teal fins, beak, green eyes, chunky anatomy, the same hover height.
Same character, same size, the same hover height in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: harrier-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: hovering forward to the right.
Frames 1 to 6: the fins beating up, level, down, level, up, level; the body tilted forward 15 degrees, bobbing opposite to the fins; the tail fin wagging.
Keep identical: body, spines, fins, beak, eyes, colours, hover height.
Same character, same size, the same hover height in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: harrier-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Harrier inflating to fire spines.
Frame 1: a small change: the body swelling slightly. Frame 2: a small change: the spines lifting. Frame 3: a big change: inflated much rounder. Frame 4 (held extreme): fully inflated to 1.3 times its size, every spine straight out, the eyes flared.
Keep identical: colours, spines, fins, beak, eyes.
Same character, the same hover height in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: harrier-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: firing spines, then deflating.
Frame 1 (release): a jolt, several right-side spines gone, the body jerked back. Frame 2 (peak): deflating fast, stretched thin. Frame 3 (overshoot): shrunk smaller than normal. Frame 4: wobbling back up. Frame 5: drooping 2 pixels lower, the fins slow. Frame 6: a small change: back to normal size.
Keep identical: colours, remaining spines, fins, beak, eyes.
Same character, the same hover height in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No projectiles, no ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: harrier-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Harrier hit from the right.
Frame 1: dented and squashed. Frame 2: tumbled back, tilted. Frame 3: tilting forward past level. Frame 4: hovering level.
Keep identical: body, spines, fins, beak, eyes, colours.
Same character, same size, the same hover height in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: harrier-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Harrier's death as it falls out of the air.
Frame 1: stiff, the fins frozen. Frame 2: tumbling. Frame 3: falling, upside down. Frame 4: hitting the ground, squashed. Frame 5: lying deflated, the spines flat, the eyes dark.
Keep identical: body, spines, colours.
Same character, same size, three-quarter view facing right; the last two frames rest on the ground line below the hover height. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Snapjaw (`snapjaw`): patient and low; dead still, then sudden; the jaw carries the motion and the tail counterbalances
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: snapjaw-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a lurking idle.
Frame 1: flat and still. Frame 2: a small change: the jaw parting 1 pixel. Frame 3: the eyes rising above the brows, the tail curling. Frame 4: a small change: the jaw closing, the tail uncurling late.
Keep identical: long toothed snout, heavy brows, green eyes, ridged back, mud-tan banded hide, pale throat, chunky anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: snapjaw-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a low crawl to the right.
Frames 1 to 6: diagonal leg pairs step in turn; the body curves left, straight, right, straight, left, straight like a lizard; the head stays steady (aimed); the tail swings opposite to the body.
Keep identical: snout, teeth, brows, eyes, back, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: snapjaw-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Snapjaw opening its jaws to lunge.
Frame 1: a small change: the body sinking. Frame 2: a small change: the jaw parting. Frame 3: a big change: the jaw opening wide, the body pulled back. Frame 4 (held extreme): the jaws gaping as wide as possible, the back legs coiled, the tail raised.
Keep identical: snout, teeth, brows, eyes, back, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: snapjaw-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the lunging bite, then recovery.
Frame 1 (smear): lunging, the body stretched long, the jaws open. Frame 2 (contact): the jaws slammed shut at full reach. Frame 3 (overshoot): the body skidding past, the tail whipping round. Frame 4: flat on its belly. Frame 5: the jaw resting on the ground, panting. Frame 6: a small change: back to lurking.
Keep identical: snout, teeth, brows, eyes, back, colours, anatomy.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: snapjaw-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Snapjaw hit from the right.
Frame 1: the snout knocked aside. Frame 2: the body kinked back. Frame 3: snapping back forward. Frame 4: settled, the tail swinging.
Keep identical: snout, teeth, brows, eyes, back, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: snapjaw-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Snapjaw's death.
Frame 1: rigid, the jaw open. Frame 2: rolling to its side. Frame 3: on its side, the legs up. Frame 4: belly-up with a bounce. Frame 5: still, the jaw hanging open, the eyes dark.
Keep identical: snout, teeth, back, colours, anatomy.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Bellows (`bellows`): breathing rhythm drives everything; the bellows inflate and deflate and the belly wobbles
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: bellows-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a breathing idle.
Frame 1: the bellows closed, the body low. Frame 2: a small change: the bellows opening. Frame 3: the bellows fully open, the body tall, the belly tight. Frame 4: a small change: closing, the belly wobbling late.
Keep identical: leather bellows with brass ribs, brass-ringed nozzle, green eyes, warty slate-green skin, pale belly, chunky anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: bellows-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a waddle to the right.
Frames 1 to 3: the left front leg steps; the body rocks left then up then right. Frames 4 to 6: the mirror. The bellows half-open and close once per step. The belly sways 1 frame late.
Keep identical: bellows, ribs, nozzle, eyes, skin, belly, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: bellows-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Bellows drawing a deep breath.
Frame 1: a small change: the bellows opening. Frame 2: a small change: leaning back. Frame 3: a big change: inflated tall. Frame 4 (held extreme): the bellows hugely inflated, the body leaning back, the nozzle raised, the cheeks bulging.
Keep identical: bellows, ribs, nozzle, eyes, skin, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: bellows-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the blast, then recovery.
Frame 1 (release): the bellows crushing down, the nozzle thrust forward, a round grey puff appearing. Frame 2 (peak): crushed flat, the body lunging. Frame 3 (overshoot): bouncing up as the bellows spring back. Frame 4: sagging half open. Frame 5: drooping, the eyes half shut. Frame 6: a small change: back to the breathing idle.
Keep identical: bellows, ribs, nozzle, eyes, skin, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: bellows-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Bellows hit from the right.
Frame 1: the bellows squeezed by the blow, a puff escaping. Frame 2: rocked back. Frame 3: wobbling forward. Frame 4: settled, the belly jiggling.
Keep identical: bellows, ribs, nozzle, eyes, skin, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: bellows-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Bellows' death.
Frame 1: the bellows tearing. Frame 2: deflating, the body sagging. Frame 3: tipping over. Frame 4: landing on its side, flattening. Frame 5: still, the bellows empty, the eyes dark.
Keep identical: ribs, nozzle, skin, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Shell Drake (`shellDrake`): glacial and heavy; the head telescopes in and out, the chimneys puff
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: shellDrake-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a slow idle.
Frame 1: the head out. Frame 2: a small change: the head drawing in 2 pixels, the chimneys venting a tiny wisp. Frame 3: the head half in. Frame 4: a small change: the head sliding out, the wisp drifting up.
Keep identical: domed barnacle shell, three rust chimneys, beaked head, green eyes, olive skin, elephant legs, chunky anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: shellDrake-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a ponderous plod to the right.
Frames 1 to 6: diagonal leg pairs step in turn, each foot landing heavily with the body sinking 1 pixel. The shell sways 1 frame late. The head bobs forward on each step.
Keep identical: shell, chimneys, head, eyes, skin, legs, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: shellDrake-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Shell Drake loading its chimneys.
Frame 1: a small change: the head pulling in. Frame 2: a small change: the legs bracing. Frame 3: a big change: the head fully withdrawn, the body squatting. Frame 4 (held extreme): braced wide and low, a dull amber glow inside every chimney.
Keep identical: shell, barnacles, chimneys, skin, legs, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: shellDrake-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: firing the chimneys, then recovery.
Frame 1 (release): the shell jolting down, a dark grey smoke puff from each chimney. Frame 2 (peak): squashed lowest, the smoke rising. Frame 3 (overshoot): bouncing up. Frame 4: the head sliding out. Frame 5: the head drooping, the chimneys smoking faintly. Frame 6: a small change: back to idle.
Keep identical: shell, chimneys, head, eyes, skin, legs, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No projectiles, no ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: shellDrake-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Shell Drake hit from the right; it barely moves.
Frame 1: the head snapping into the shell. Frame 2: the shell rocking back slightly. Frame 3: rocking forward. Frame 4: the head peeking out.
Keep identical: shell, chimneys, head, eyes, skin, legs, colours, anatomy.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: shellDrake-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Shell Drake's death.
Frame 1: a crack opening in the shell. Frame 2: the legs buckling. Frame 3: the shell dropping. Frame 4: the shell hitting the ground, a chimney snapping off. Frame 5: still, the head out and limp, the eyes dark.
Keep identical: shell, chimneys, skin, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### Bell Keeper (`keeper`): titanic weight; long anticipation, delayed follow-through of the bell sway and clapper
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: keeper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a giant's heavy idle.
Frame 1: low stance, the hammer across the body. Frame 2: a small change: the bell torso rising with a breath. Frame 3: at its highest, the clapper swinging back late. Frame 4: a small change: settling, the clapper swinging forward, the eyes pulsing.
Keep identical: cracked bronze bell torso with teal cracks, small hooded head, belfry roof, chain-mail arms, iron hammer, armoured legs, clapper, hulking chunky proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: keeper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a ground-shaking stride to the right, dragging the hammer.
Frame 1: the left foot slamming down, the body at its lowest. Frame 2: the bell swaying forward late. Frame 3: passing, the body high, the clapper swinging. Frames 4 to 6: the mirror with the right foot. The hammer head scrapes along behind.
Keep identical: bell, cracks, head, belfry, arms, hammer, legs, clapper, colours, proportions.
Same character, same size, the planted foot on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: keeper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Bell Keeper raising the hammer.
Frame 1: a small change: the grip shifting. Frame 2: a small change: the hammer beginning to lift. Frame 3: a big change: the hammer swung up past the shoulder. Frame 4 (held extreme): the hammer raised high overhead in both hands, the bell tilted back, the eyes blazing; the clapper swings back late.
Keep identical: bell, cracks, head, belfry, arms, hammer, legs, clapper, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: keeper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the hammer slam, then recovery.
Frame 1 (smear): the hammer halfway down a fast arc, the arms and hammer stretched along it. Frame 2 (contact): the hammer smashed into the ground in front, stone chips flying, the body squashed. Frame 3 (overshoot): the bell lurching forward past the hands, the clapper flung forward. Frame 4: the hammer stuck, the body leaning. Frame 5: wrenching the hammer free. Frame 6: a small change: back to the low stance, the bell still swaying.
Keep identical: bell, cracks, head, belfry, arms, hammer, legs, clapper, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: keeper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Bell Keeper hit from the right; the bell rings with the blow.
Frame 1: the bell dented inward, the head ducking. Frame 2: the bell swaying back, the clapper striking the inside. Frame 3: swaying forward past upright. Frame 4: steadied, the clapper still swinging.
Keep identical: bell, cracks, head, belfry, arms, hammer, legs, clapper, colours, proportions.
Same character, same size, feet on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: keeper-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Bell Keeper's death.
Frame 1: rigid, a crack racing down the bell. Frame 2: dropping the hammer, staggering. Frame 3: falling to its knees, the bell splitting. Frame 4: the bell halves falling apart, the body slumping. Frame 5: still, the split bell on the ground, the eyes dark.
Keep identical: bell bronze and cracks, head, belfry, arms, hammer, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### The Matron (`matron`): regal and floating; the gown ripples from the bottom up, the four arms move in staggered sequence 1 frame apart
**Idle (4)**
```
Generate an image (use image generation, not code). Attached: matron-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a floating regal idle.
Frame 1: upright, the staff planted. Frame 2: a small change: drifting up, the hem rippling. Frame 3: highest, the upper arms lifting the staff slightly, the lower arms still praying. Frame 4: a small change: drifting down, the lower arms parting 1 frame after the upper ones, the kelp swaying late.
Keep identical: violet gown, veil, pale face, brass collar, four arms, orb staff, kelp and bells, towering chunky proportions.
Same character, same size, the hem on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: matron-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: a gliding advance to the right.
Frames 1 to 6: the staff swings forward and plants on frame 1 and again on frame 4; the body floats forward in a smooth wave; a ripple runs up the gown from the hem to the waist across each set of three frames; the kelp and bells trail 2 frames behind.
Keep identical: gown, veil, face, collar, four arms, staff, kelp, colours, proportions.
Same character, same size, the hem on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: matron-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Matron gathering a volley.
Frame 1: a small change: the eyes opening. Frame 2: a small change: the upper arms lifting the staff. Frame 3: a big change: the staff high, the lower arms spreading. Frame 4 (held extreme): the staff raised high, the lower arms spread wide with glowing violet palms, the veil lifted, the eyes glowing green, the gown billowing.
Keep identical: gown, veil, face, collar, four arms, staff, kelp, colours, proportions.
Same character, same size, the hem on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: matron-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the volley, then recovery.
Frame 1 (smear): the staff sweeping forward in a fast arc, the sleeves stretched. Frame 2 (release): the staff pointing right, the orb flaring, three small violet orbs leaving in a fan. Frame 3 (overshoot): leaning past the staff, the gown flying back. Frame 4: the lower arms folding back, 1 frame later than the upper arms. Frame 5: bent forward, leaning on the staff. Frame 6: a small change: rising back upright.
Keep identical: gown, veil, face, collar, four arms, staff, kelp, colours, proportions.
Same character, same size, the hem on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: matron-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Matron hit from the right.
Frame 1: recoiling, the veil whipped back. Frame 2: drifting back, the gown flung forward. Frame 3: floating forward past upright. Frame 4: composed again, the kelp still swaying.
Keep identical: gown, veil, face, collar, four arms, staff, kelp, colours, proportions.
Same character, same size, the hem on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: matron-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Matron's death.
Frame 1: rigid, the orb cracking. Frame 2: the staff snapping, the arms flung out. Frame 3: the gown collapsing downward. Frame 4: crumpling into a heap, the veil falling last. Frame 5: still, the gown in a heap with the veil across it, the orb dark.
Keep identical: gown, veil, collar, staff, colours.
Same character, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

#### The Choir (`choir`): pendulum swinging; the three singers move offset in phase (left first, middle 1 frame later, right 2 frames later) and their chests swell as they breathe
Optional to skip: walk (code bob works).

**Idle (4)**
```
Generate an image (use image generation, not code). Attached: choir-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: a swaying, humming idle.
Frames 1 to 4: the three hanging singers swing gently left, centre, right, centre, each 1 frame behind the one to its left; their chests swell on frames 2 and 4; their mouths glow softly; the kelp sways late.
Keep identical: three distinct singers (tall left, leader with a cracked halo in the middle, small hunched right), slate-blue robes, bone collars, brass yoke, stone posts, kelp, chunky proportions.
Same group, same size, the posts on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Walk (6)**
```
Generate an image (use image generation, not code). Attached: choir-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the yoke shuffling to the right on its posts.
Frames 1 to 6: the left post steps, then the right post steps; the beam tilts left and right; the singers swing like pendulums opposite to the tilt, in staggered phase.
Keep identical: singers, halo, robes, collars, yoke, posts, kelp, colours.
Same group, same size, the posts on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Wind-up (4)**
```
Generate an image (use image generation, not code). Attached: choir-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Choir drawing breath for a pulse.
Frame 1: a small change: the mouths closing. Frame 2: a small change: the heads tilting back, left singer first. Frame 3: a big change: all three heads thrown back, the chests swollen. Frame 4 (held extreme): heads fully back, the robes drawn tight, the halo blazing, the beam creaking upward.
Keep identical: singers, halo, robes, collars, yoke, posts, kelp, colours.
Same group, same size, the posts on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Strike + recover (6)**
```
Generate an image (use image generation, not code). Attached: choir-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 6 panels in a single row, evenly spaced, left to right in frame order: the pulse, then recovery.
Frame 1 (release): all three mouths wide and blazing green, the robes blown outward. Frame 2 (peak): at full voice, the beam shaking, the singers swung outward. Frame 3 (overshoot): swinging back past centre. Frame 4: slumping, the right singer still swinging. Frame 5: hanging limp, the mouths dim. Frame 6: a small change: the swaying idle resuming.
Keep identical: singers, halo, robes, collars, yoke, posts, kelp, colours.
Same group, same size, the posts on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No rings, no effects, no ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Hit (4)**
```
Generate an image (use image generation, not code). Attached: choir-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 4 panels in a single row, evenly spaced, left to right in frame order: the Choir hit from the right.
Frame 1: the right singer knocked back, the others flinching. Frame 2: the swing passing to the middle and then the left singer. Frame 3: all swinging back. Frame 4: settling into a gentle sway.
Keep identical: singers, halo, robes, collars, yoke, posts, kelp, colours.
Same group, same size, the posts on the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No ground, no shadow, no speed lines, no text, no numbers, no border.
```
**Death (5)**
```
Generate an image (use image generation, not code). Attached: choir-master.png = CHARACTER reference, copy its design exactly; player-approved.jpg = STYLE reference only. One wide image, 5 panels in a single row, evenly spaced, left to right in frame order: the Choir's death.
Frame 1: all three mouths open in a silent scream. Frame 2: the yoke cracking in the middle. Frame 3: the beam breaking, the singers dropping. Frame 4: landing in a heap, the halo bouncing off. Frame 5: still, a heap under the broken yoke, the mouths dark.
Keep identical: singers, robes, collars, yoke, posts, colours.
Same group, same size, the same ground line in every panel, three-quarter view facing right. Detailed hand-crafted pixel art: big clean pixel clusters, crisp square pixels, no blur, bold dark outline, 3-4 hard-edged tones per material, light from upper left. Nothing cropped. Flat solid magenta #ff00ff background. No blood, no ground, no shadow, no text, no numbers, no border.
```

### 7A.4 Importer changes (supersede the section 11 hold table)

1. **Panel count.** Split the expected number of panels per action (idle 4, walk/run 6, wind-up 4, strike 6, hit 4, death 5, aim 4, dodge 5). Reject the image if the count is wrong.
2. **Holds.** Fill the 12-frame manifest rows from the 7A.1 hold tables. Time-based rows go at 12 fps. Phase rows use the percent splits.
   - **telegraph** = wind-up 1-4;
   - **active** = strike 1-3;
   - **recover** = strike 4-6;
   - **death** = death 1-5, then the dissolve;
   - **hop** = wind-up frame 3 plus the code arc;
   - **land** = hit frame 1 (squash), then idle frame 1.
3. **Alignment.** Align every panel to the master's torso column and ground line. Body drift is at most 2 px, except in smear, strike and death frames.
4. **`frames.json`.** Record the hit frame (strike frame 2) so `render.ts` can time hit sparks to it. This is render only.

## 8. Order of work
1. Player: the empty-hands edit, then the action strip. Import it and check it in game at 56 px.
2. Warden, then keeper. This repeats the vertical slice; the user approves it.
3. Enemies by screen time: mudskipper, caster, lamprey, swarmling, acolyte, diver, siltMortar, mirrorCrab, netWeaver, barbel, harrier, snapjaw, bellows, shellDrake.
4. Matron, then choir.
5. Shopkeeper, then weapons.
6. Cistern room art, then the other five themes.

## 9. Accept / reject checklist (the user applies this by eye)
1. Same rendering as the approved player: chunky clusters, bold dark outline, hard tones, a similar level of detail.
2. Proportions: chunky semi-chibi, about 4 heads for humanoids. Not a bobblehead, not tall and thin, not a stiff mannequin. Creatures are solid, not blobs.
3. Full body, nothing cropped, facing right in three-quarter view, filling about 80% of the image.
4. Flat magenta background with no ground, no shadow and no text.
5. Crisp square pixels: zoom in and check there is no blur or painterly smear.
6. Silhouette: shrink the image to thumb size and check that you can still tell what it is and that it differs from every other actor.
7. No orange-red or bright red on bodies. One glowing accent only.
8. Strips: the same character as the master (colours, gear, proportions, size). The poses are the ones asked for, in order.
9. Original: it does not look like a known character or any of the sample images.

## 10. Fix-ups
Attach the failed image, use edit mode, start with "Generate an image (use image generation, not code). Edit the attached image." and add one of these lines:

| Problem | Line to add |
|---|---|
| Bobblehead | "Make the head smaller and the body bulkier: about 4 heads tall, broad shoulders, thick limbs. Keep everything else identical." |
| Tall and thin, or mannequin | "Make it compact and chunky: shorter, wider stance, thicker arms and legs, bigger gloves and boots, a dynamic pose. Keep the design and colours." |
| Blurry or painterly | "Redraw as crisp pixel art: big clean square pixel clusters, bold dark outline, hard-edged tones, no blur." |
| Ground, shadow or text added | "Remove all ground, shadows and text. Everything around the figure is flat solid magenta #ff00ff." |
| Cropped | "Zoom out so the whole figure fits with magenta space on every side." |
| Design drift in a strip | "Match the attached master exactly: [list the drifted details]. Change only the pose." |
| Red on the body | "Replace all red and orange-red on the body with dark rust brown. Keep the shapes." |
| Wrong facing | "Turn the figure to face right in three-quarter view. Keep everything else." |

## 11. Import script (Codex: `scripts/art/import-gemini.mjs <id>`)
1. **Remove the background.** Key out magenta (RGB distance under 70 from `#ff00ff`) and remove the pink edge fringe (hue 280-320 degrees, saturation above 0.45).
2. **Split strips.** Find panels by transparent column gaps and check the expected count (2 or 3).
3. **Find the grid.** Find Gemini's pixel grid from the run-length mode. Then resample from the full-resolution image so the figure is exactly its in-game height (section 1), taking the most common colour in each cell's centre. Never rescale already-downsampled art.
4. **Palette.** Build a per-actor palette of at most 32 colours by k-means on the master. Snap the master and all of that actor's strips to it, so the frames stay consistent. Remap any danger-hue body pixel to rust.
5. **Clean up.** Remove stray pixels and keep a closed 1 px dark exterior outline.
6. **Anchor the feet.** Anchor on the lowest opaque row, with x at the master's torso centre column, and align the strips by torso. Body drift is at most 2 px, except in strike frames.
7. **Assemble the sheet.** 12 frames per manifest row from a hold table in `design/art/gemini/<id>/frames.json`:

   | Row | Frames |
   |---|---|
   | idle | master with code breathing |
   | walk | master with code bob, lean and stride shuffle, or the walk strip if made |
   | telegraph | wind-up, with the code rim |
   | active | strike, with code recoil |
   | recover | strike easing back to the master |
   | death | death pose, then the `_rig` dissolve |
   | hop / land | master with the code arc and squash |

   The player uses the master, aim, dodge and death poses.
8. **Write outputs.** Write `public/sprites/<id>.png`, the manifest entry (`cell`, `anchor`, `height`) and the review sheet.
9. **Report.** Grid found, height, colour count, snap drift, stance width against the hit diameter, and warnings.
