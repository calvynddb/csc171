# Below the Bell: player guide

Below the Bell is a top-down dungeon shooter. Pick a weapon, clear waves, and descend through a connected sewer. The director can change later rooms in response to how you fight.

## Start a run

From the repository root, use Node.js 24:

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/) and choose **Descend** (Enter or Space also works). If dependencies are already installed, skip `npm ci`. Plain localhost starts free play with seed 171. For a fixed starting seed with no saved director memory, try [seed 1001 without saved director memory](http://localhost:3000/?seed=1001&memory=0).

In the Descent, approach a rack to see how its weapon works. Press **E** or click to equip it, try it on the practice bell, then head through the north arch. Use the shopkeeper in the Descent to spend saved shards.

## Controls

| Action | Input |
| --- | --- |
| Move | WASD or arrow keys |
| Aim and fire | Mouse and left mouse button; hold or release as the weapon requires |
| Sprint | Hold Shift in free play. Settings can make Shift toggle sprint. |
| Dodge | Space |
| Interact | E |
| Use held item, when available | Q |
| Pause and open settings | Escape or P |

The Descent also supports click-to-move and clicking nearby interactable targets. Combat uses the movement and aim controls above. Tap fire for the Reed and hold or release as the weapon requires for charged attacks. Escape exits fullscreen first; use **P** to pause without leaving fullscreen. The fixed seed does not freeze later encounters: weapon choice, upgrades, and observed habits change what gets planned.

## Paired research pilot

From the title page at [localhost:3000](http://localhost:3000/), choose **Paired study**. Both arms share the normal music, HUD, and display settings. The controlled combat rules are unchanged, and the Sewer Forge remains disabled. Use an assigned code such as P-01, the researcher's allocation slot, and a weapon. Both attempts start at Gate 1 with a fresh profile and the same weapon and development seed. The order alternates by allocation slot without revealing the condition during play. Use Shift to sprint, E beside an offering to take it, and Q to use the equipped item. For a tactic-only comparison, take the same offering in both runs or skip it in both. The log records the offering selected. The second attempt begins automatically after eight cleared fights, twelve active minutes, or an earlier terminal event. Defeat and explicit early end are labeled in the data.

The current director is active in normal Descent and new Paired Study attempts. It can revise a non-entry wave after observing several habits together. Legal substitutions keep the original wave cost, pad safety, and weapon openings. Under heavy pressure it prefers a lower-threat squad or briefly delays the warning; the normal warning still plays before admission. The study control keeps the authored wave, and the export records eligibility, warning, and actual arrival separately.

For the new personal pilot, select **Shell Fan** for both halves. Use a fresh allocation slot, keep shrine choices or skips matched, and store the new export apart from the earlier Echo pilots. A defeat is still a valid pilot endpoint. A saved pair with a completed older half retains that half’s director version for the remainder.

Before starting, select **Save automatic game screenshots with this pair** if you want documentation. The game can capture the Gate 1 opening, first clear, first reinforcement warning, first actual reinforcement arrival, and run end in each attempt. Only moments reached are recorded. The images are of the rendered game canvas, not the desktop, other tabs, or study form. Leave this option off for participant sessions unless image capture is covered by the study's consent and storage plan.

After the second attempt, the browser saves and attempts to download a single JSON file. If the download is blocked, use the completion screen's download button. For an opted-in pair, use **Download screenshots** to save individual images; they are also embedded with their event ticks in the JSON. Completed pairs stay archived locally when starting another slot. A reload resumes the unfinished attempt from Gate 1, not mid-fight. The export has aggregated current-fight samples, committed plans, room outcomes and reinforcement decisions and spawns. It includes no raw keystrokes or general-play replay. This is a local technical pilot, not approval to recruit. Normal **Descend** and legacy study links retain their existing behavior.

## What to look for

- Clear all waves to open the north gate. Watch the lanes and floor marks, and where an enemy has a wind-up meter, use its fill to time your move. Killing an enemy stops its unreleased attack, but an attack it already launched can still be dangerous.
- Mix range, movement and timing. A Mender can heal allies; a Warden's visible shield can block a frontal attack. A room-entry chime and message can show a specific change the director made, not just a higher difficulty number.
- Safe stops offer shrine bonuses or Sewer Forge upgrades. Forge choices can change how a weapon behaves; later visits lock in a path. Boss rooms test different attack patterns. A run ends when you fall. The pursuing tide is off in normal free play.

## Make it easier to read or control

Open **Settings** on the title screen or pause menu. Choose **Brighter** lighting or turn up brightness in non-Classic lighting. Enable the high-contrast player outline if you lose track of your character. Music and sound effects have separate controls. You can also adjust camera shake, turn off hit flashes or ambient animation, hide damage numbers, toggle sprint, or pause on focus loss. The device's reduced-motion setting disables animation effects, flashing, and shake without replacing your saved preferences.

## Find a guide

- [Systems and code map](systems.md) traces input, simulation, rendering, and worker ownership.
- [Encounter director](encounter-director.md) explains what adapts, how rooms are selected, and how to reproduce one planning decision.
- [Rooms, gates, and hazards](rooms.md) explains layout themes, placement, navigation, and traversal checks.
- [Combat, enemies, and bosses](combat.md) covers weapon input, warnings, enemy roles, and boss phases.
- [Progression and economy](progression.md) covers build choices, Forge paths, relics, and saved unlocks.
- [Presentation and assets](presentation.md) covers depth, lighting, animation, effects, settings, audio, and credits. The [visual reference](visual-reference.md) shows the Descent, attack warnings, the adaptation notice, and the Sewer Forge in-game.
- [Development and verification](development.md) covers local testing, replays, troubleshooting, and content changes.
- [Study and reproduction](research-reproduction.md) explains experiment modes, existing evidence, and the proposed human comparison.

## Supporting records

- [Frozen exploratory results](../../results/two-timescale-exploratory.md): matched Fan bot tests, single-player paired observations and claim limits.

- [Verification matrix](verification-matrix.md) maps gameplay changes to focused checks and evidence.
- [Experimental results](experimental-results.md) summarizes what the scripted experiments measured and where their results fell short.
- [Archive and lineage](archive-guide.md) maps older project records to the current game.
- [Director evaluation methods](director-evaluation-methods.md) compares bot and human methods from recent papers and specifies a new matched comparison.
- [Final two-timescale research plan](../../design/research/two-timescale-adaptive-dungeon-plan.md) specifies the full director, genre comparisons, and controlled evaluation.
