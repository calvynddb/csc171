# Below the Bell: creative direction

Written 2026-12-06 by the game director role, from the author's sprite pack (`below-the-bell-sprite-pack.zip`, 44 sheets, 64x64 cells, manifest-driven) and play-test feedback (too easy, adaptation not felt, tide unfair).

## One line

The bell remembers how you fight, and every room answers in its voice.

## Pillars

1. **The bell reads you.** The giant bell of the title scene is the dungeon's mind. Every habit it learns is rung back at you: a named Hunter that mirrors the habit, a toll that announces it, a card that says what it heard.
2. **Fair, never cheap.** Every answer has a telegraph and an opening. The tide pressures, it does not punish.
3. **You can feel it in two seconds.** A new threat must be readable by silhouette, ring colour and sound before it hits.
4. **Short, sharp rooms.** 15-30 s fights, two waves, a pause to breathe, a choice, then down.

## The Toll (new signature moment)

When a room opens after the profile has learned something (from fight 3), the bell tolls once:
- a low bell note (synthesised, pitch tied to the habit: close = low, far = high, dodge = shimmer, sustain = drone);
- a ring of light from the top of the screen (`fx-bell-toll`), the water ripples (`fx-splash`);
- the room card appears: what the bell heard, what it sends, where the opening is;
- the Hunter (elite) enters with a hop from the water and a ring colour for its habit.
Every third depth the toll is a boss toll: the matching boss portrait slides in.

## Palette and feel (from the pack)

Dark slate and teal water, warm brass for everything that is the bell, red-orange only for danger telegraphs, white flash for the opening. Brass UI frames from `hud.png`. Light shafts from the title scene in the lobby.

## Juice rules

- Hit spark and muzzle flash from the pack on every shot and hit; a 2-frame hit-stop on kills of elites and bosses only.
- Gate opens with `fx-gate-open`; pickups with `fx-pickup`; landing hops with `fx-landing-dust` and `fx-hop-shadow`.
- Screen shake only for the toll and boss hits, small and capped.
- Sound is synthesised (Web Audio): bell tones, soft water, short hit ticks. No audio files needed.

## Roster direction

- Enemies keep the pack's eleven kinds. Each habit gets a Hunter, a bigger, ringed variant with a name above it: Tidebound (close), Ripple (dodge), Shellback (sustain), then Undertow (cover) and Leech (far) later.
- New power-ups from the pack's `perks`, `items` and `pickups` sheets are offered with a reason ("you dodge a lot").
- Props and tiles from `props`, `tiles-dungeon`, `tiles-water` dress the rooms so each shell reads differently.

## Out of scope for now

New sprites beyond the pack (SpriteCook and Sprite Fusion generation), music tracks, and a gamepad layout.
