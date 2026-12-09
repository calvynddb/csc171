# Progression, rewards and the Sewer Forge

Open plain `http://localhost:3000/`, select Descend on the title screen, then equip at Lantern Landing. The six racks are available at the start. Move to a rack and press E or click to equip it, then approach the north gate. You can change racks before the gate opens. The descent controller snapshots the chosen weapon, purchased levels and entrance when the run starts. Weapon fittings and shrine picks are earned within that attempt. The next attempt starts from a fresh build with the purchased levels. [Landing and loadout handoff](../../src/crawler/descent.ts), [rack positions](../../src/crawler/simulation.ts), [weapon controls](combat.md).

Rack and shop prompts use a distance under 56 world pixels. The north gate starts the run with an equipped weapon within 64 pixels, but not while shopping or paused. Equipping and purchasing in the Descent refresh the starting loadout; time spent here does not advance the combat clock or train the director. Keep the weapon and stored levels fixed when comparing starts.

## Regular shrines

The gated strip places a shrine every third non-boss chunk and a bell encounter every tenth passage. Every second shrine slot becomes a Forge. The first regular shrine is chunk index 2 (passage 3 in the HUD), and the first Forge is index 5 (passage 6). Bell encounters shift later shrine placements. At a regular shrine, walk up to the pedestal for the relic you want and press E. The offer order is a deterministic shuffle based on run seed and chunk index, excluding powers you already own. One selection consumes that shrine. The cap is six distinct powers from the eight below. After the cap, interact at the center pedestal for up to 10 HP. Other simple shrine claims only heal when the relic itself specifies healing. [Landmark rules](../../src/crawler/stripPlanning.ts), [offering interaction](../../src/crawler/strip.ts), [shrine catalogue](../../src/crawler/relicCatalog.ts).

| Relic | Effect |
| --- | --- |
| Deep Breath | +20 maximum HP, then restores up to 20 HP. |
| Mending Salts | Restores up to 35 HP immediately. |
| Hard Coat | Incoming damage through the combat damage handler is multiplied by 0.90. |
| Heavy Strike | Weapon damage is multiplied by 1.12. |
| Light Boots | Walk and sprint speed are multiplied by 1.12. |
| Quick Step | Dodge cooldown is multiplied by 0.80. |
| Long Step | Dodge distance is multiplied by 1.18. |
| Quiet Rest | Restores up to 5 HP on the gated ordinary-combat clear where the player is present. |

For example, Deep Breath from 54/100 HP raises you to 74/120. A later shrine can offer Mending Salts or another unowned power, while Deep Breath is excluded. Healing clamps to missing HP. In the simple kit, claiming a relic requires a living player with a current build, an unowned valid ID and a free relic slot. [Claim guards and effects](../../src/crawler/simpleRelics.ts), [combat damage handler](../../src/crawler/combat.ts), [gate transition](../../src/crawler/strip.ts), [shrine regression cases](../../tests/simple-relics.test.ts).

## Sewer Forge

Interact at the center of a Forge to open the fitting dialog. The Forge pauses simulation steps while the dialog awaits input. Each completed visit installs exactly two different fittings and advances one rank. Leaving the dialog before accepting retains the stop's availability. After four successful visits the weapon is Ascendant, and subsequent Forge stops report that it has reached its ultimate form. Forge choices spend the stop, without a shard cost. The first four Forge opportunities are passages 6, 13, 19 and 26 under the current schedule. Missing a stop delays rank progression to a later opportunity. [Forge state and interaction](../../src/crawler/strip.ts), [rank rules and validation](../../src/crawler/forgePath.ts), [dialog](../../src/crawler/RelicStops.tsx).

| Visit | Left path | Right path |
| --- | --- | --- |
| 1 | Tempered Edge (+7% damage), Reset Spring (12% shorter time between attacks) | Quick Hinge (15% shorter windup), Loose Sling (12% shorter dodge cooldown) |
| 2 | Hunter Hook (first qualifying hit slows a foe), Red Seal (first two qualifying weapon kills can heal 2 HP each) | Bell Breaker (one ordinary foe windup interrupt per room), Return Step (hit shortly after a dodge to refund 0.45 s once for that dodge) |
| 3 | Shock Clamp (one impact can splash up to two nearby foes per room), Rain Ward (first eligible incoming enemy projectile blocked each fight) | Runner’s Latch (brief movement boost on weapon kills), Brass Brand (every third hit marks the same foe) |
| 4 | The applicable path's tuning or two of the shared choices below | The applicable path's tuning or two of the shared choices below |

Through visit three either side can receive votes one pick at a time. A 4–2, 5–1 or 6–0 split locks that majority's Form immediately after visit three. With a 3–3 tie, select both final fittings from the same side to resolve it. Duplicate IDs, choices outside the current offer, and split final selections leave the dialog open without mutating the build. Prior fitting multipliers and effects remain on the build. Visit four offers matching tuning and three effects in each available path. Verdict finishes an ordinary foe at 9 HP or below if a qualifying hit would leave it alive, once per room. Last Light survives one lethal hit at 1 HP per run. Seize Ground creates a slowing field on the first qualifying weapon kill of the room. [Choice tables](../../src/crawler/forgePath.ts), [effect guards and counters](../../src/crawler/forgeEffects.ts).

The combat triggers have their own eligibility and reset rules. Hunter Hook slows by 40% for 54 ticks and skips Anchored enemies. Bell Breaker also skips Anchored and imposes a 0.5-second recovery. Return Step checks a 48-tick window. Shock Clamp deals 8 damage to up to two eligible targets within 84 pixels and line of sight; it is consumed only if it splashes. Runner's Latch gives 22% movement speed for 105 ticks. Brass Brand lasts 2.8 seconds and raises incoming shot damage by 20%. Seize Ground uses a 56-pixel radius, a 52% slow, and 2.6-second lifetime. Last Light handles lethal damage through the combat damage handler; it is not a general exemption from direct drains. [Trigger and reset code](../../src/crawler/forgeEffects.ts)

| Rack weapon | Left Form and matching tuning | Right Form and matching tuning |
| --- | --- | --- |
| Bell Sling | Wallringer latches the clapper to a wall and rings it on a fresh attack press. Long Clapper extends reach. | Pendulum sweeps a loaded clapper and throws on release. Quick Clapper shortens commitment. |
| Bamboo Dart Pipe | Tackline pins two darts into walls to make a single-use tripwire. Barbed Pins strengthens the stagger. | Running Reservoir stores air while sprinting with the pipe lowered and fires a burst. Overpressure adds darts. |
| Shell Rake | Reef Maker grows short-lived enemy-shot screens from pellet strikes on stone. Saddle Reef strengthens them. | Split Jaw fires twin outward spreads with a center gap. Wide Bite broadens the sweeps. |
| Sluice Pike | Countertine braces toward the cursor and answers frontal contact with a thrust. Steel Answer extends the guard and answer. | Harbor Vault pulls the player toward stone struck by a charged thrust. Dockline improves its reach. |
| Clay Floodpot | Bank Kiln rolls and banks the pot. Hard Clay increases impact damage. | Cold Kiln places an intact pot and breaks it on another throw input. Wide Clay broadens the burst. |
| Hook Disc | Wall Pin lodges the disc on stone for manual recall. Deep Hook curves it farther outbound. | Orbit Hitch gives a returning disc a final side sweep when you start a nearby dodge. Quick Catch expands its catch window. |

For a split-path example, choose one fitting from each side on the first three Hook Disc visits. At 3–3, choose Quick Catch and Last Light both from Orbit Hitch at visit four. The equipped weapon becomes Orbit Hitch Ascendant, keeps the six earlier fittings and gains both selected final upgrades. [Form and tune catalogue](../../src/crawler/relicCatalog.ts), [firing changes](../../src/crawler/arsenal.ts), [line weapon geometry](../../src/crawler/forgeLine.ts), [physical props and Hook Disc](../../src/crawler/combat.ts), [Forge tests](../../tests/forge-evolved.test.ts).

## Shards and permanent upgrades

The strip calculates earnings as one shard per recorded kill, three per closed window and ten per full block of ten closed windows. For example, 24 kills and 11 closed windows are worth 67 shards. The UI banks when a boss clear is reported and when it saves the run. Banking tracks what was already paid on the same run and credits only the additional amount. It also carries a bounded profile and the latest death record. On the result menu, Continue north keeps the build and Descend again creates a fresh attempt. Shards and upgrades are best-effort browser storage under `below-the-bell:meta`; saved data belongs to the browser origin. [Strip earnings](../../src/crawler/descent.ts), [result and banking flow](../../src/crawler/StripPlay.tsx), [profile carry and storage](../../src/crawler/meta.ts).

| Shop upgrade | Shard costs by rank | Effect |
| --- | --- | --- |
| Vigor | 20, 40, 70 | +10 starting maximum HP per rank. |
| Edge | 30, 60, 100 | +8% weapon damage per rank. |
| Stride | 25, 50 | −8 percentage points of base dodge cooldown per rank before other multipliers. |
| Mending | 15, 35, 60 | The shop describes +4 HP on room clear per rank. The room-mode clear handler applies it. The current gated strip's ordinary clear applies Quiet Rest when owned, and has no Mending healing call. |

The shop requires an open dialog while in reach at Landing, before the north gate opens. A purchase fails at the rank cap or with insufficient shards. The shop menu refreshes the current Landing build after a successful purchase. Invalid or unavailable stored data falls back to defaults, with stored upgrade levels clamped to the supported ranks. [Purchase checks](../../src/crawler/descent.ts), [costs and save parsing](../../src/crawler/meta.ts), [room-mode healing and Stride](../../src/crawler/simulation.ts), [strip clear](../../src/crawler/strip.ts), [shop tests](../../tests/descent.test.ts).

## Kits and change checks

Current free play enables the simple shrine kit with evolved Forge choices. The exact earlier behavior follows each recording's options and content version. The relic kit is accepted from strip-30, simple progression from strip-31, and evolved Forge choices from strip-33. The earlier relic kit has a broader relic catalog and pairs a weapon Form with a tuning in one Forge stop. The simple progression before evolved Forge uses earlier fitting tables. Study sessions open the older authored perk/item/heart shrine rewards and may follow them with an equipped-weapon mod choice. [Browser mode selection](../../src/crawler/StripPlay.tsx), [shrine and Forge dispatch](../../src/crawler/strip.ts), [older weapon mods](../../src/crawler/mods.ts), [replay gates](../../src/crawler/stripReplay.ts).

When editing a reward or fitting, use the catalogue for labels and offer eligibility, then follow the actual claim/application handler to confirm the effect. Validate through Landing and an ordinary shrine or Forge in free play. Check cancellation or insufficient funds as relevant, then verify one successful transaction and its visible effect on HP, movement or the next attack. Use the focused [meta](../../tests/meta.test.ts), [simple-relic](../../tests/simple-relics.test.ts), and [Forge path](../../tests/forge-path.test.ts) tests. See [research reproduction](research-reproduction.md) for the study route.
