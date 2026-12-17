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

The Descent also supports click-to-move and clicking nearby interactable targets. Combat uses the movement and aim controls above. Hold fire with the Bamboo Dart Pipe and release a charged Sluice Pike to thrust. Escape exits fullscreen first; use **P** to pause without leaving fullscreen. The fixed seed does not freeze later encounters: weapon choice, upgrades, and observed habits change what gets planned.

## Paired rehearsal

With `npm run dev`, choose **Paired study** on the title screen to open the [development rehearsal](http://localhost:3000/?pairedRehearsal=1). The rehearsal assigns the weapon and seed for both runs. Each run ends after eight ordinary clears, twelve active minutes, defeat, or a manual stop. Reward choices repeat at matching stops. After each run, complete or skip the survey, then continue from the rehearsal screen. Reloading restarts unfinished combat at the gate and keeps saved rewards and completed runs.

Choose **Include game screenshots in this pair** before starting if you want screenshots in the export. The game records only the milestones you reach. After both runs, **Download completed pair** saves the JSON and **Download screenshots** saves individual captures when available. The rehearsal screen also links to weapon-selectable bot calibration and the earlier development setup. The formal production launcher requires its authorized schedule. [Launcher and export](../../src/crawler/StripPlay.tsx) · [Study routes and reproduction](research-reproduction.md)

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

- [Frozen exploratory results](../../research/results/two-timescale-exploratory.md): matched Fan bot tests, single-player paired observations and claim limits.

- [Verification matrix](verification-matrix.md) maps gameplay changes to focused checks and evidence.
- [Experimental results](experimental-results.md) summarizes what the scripted experiments measured and where their results fell short.
- [Archive and lineage](archive-guide.md) maps older project records to the current game.
- [Director evaluation methods](director-evaluation-methods.md) compares bot and human methods from recent papers and specifies a new matched comparison.
- [Final two-timescale research plan](../../design/research/two-timescale-adaptive-dungeon-plan.md) specifies the full director, genre comparisons, and controlled evaluation.
