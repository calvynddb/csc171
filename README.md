# Below the Bell

A room-based action roguelike built for CSC 171. Choose an encounter planner, take a weapon from the cistern and head north past the bell. Clear each wave to open the next gate.

## Research paper and demo

**Hill Climbing for Adaptive Encounter Planning Based on Player Tactics and Performance in a Room-Based Action Roguelike**

Calvyn Kent L. Adeva · CSC 171 · MSU–IIT

- [Main submission (PDF)](papers/main-submission.pdf)
- [Paper with appendices (PDF)](papers/with-appendices.pdf)
- Code, Presentation, and Youtube Link is in the drive link in the private comment section in my Google Classroom submission

Open **Simulations** from the main menu to play selected study encounters or compare the bots side by side.

## Run the source project

Install Node.js 24 with npm and Git. From the directory containing `package.json`, run the following in a terminal.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite, normally [http://127.0.0.1:3000/](http://127.0.0.1:3000/). Use Ctrl+C to stop the server. Use `npm.cmd` on Windows if PowerShell blocks npm scripts. See [Requirements](REQUIREMENTS.md) for build and audio tools.

## Descend

Choose **Planner** above **Descend** before starting a run.

| Planner | How it chooses an encounter |
| --- | --- |
| Hill climbing (default) | Starts from the Integrated rules plan, with Hunter costs accounted for, then searches for improvements. |
| Rules only | Uses the Integrated rules plan without the hill-climbing search. |
| Depth only | Plans from dungeon progress and equipment with the player profile and adaptive budget adjustments disabled. |

Click a weapon rack or walk up and press E. Walk north to begin. Settings and free-play progress use browser storage. Music starts at 20% unless you saved another volume. If your browser blocks autoplay, click **Play menu music** or interact with the menu. The weapon room has its own theme. Crossing the gate starts a faster combat track that continues across areas. Simulations use the combat track.

| Input | Action |
| --- | --- |
| WASD | Move |
| Shift | Sprint |
| Mouse and left button | Aim and attack |
| Space | Dodge |
| E | Interact |
| Q | Use item |
| Esc or P | Pause free play, resume or return to the main menu |

## Simulations

Open **Simulations** directly from the title screen. Choose a test, checkpoint and report. The report changes what the planner knows about the player. It does not prescribe the player's next action.

* **Compare bots** runs the available planners side by side on the same clock.
* **Watch one** shows one bot at a larger scale.
* **Play yourself** starts at the same opening. Click inside the room to start, then use the combat controls above. Restart restores the checkpoint. Esc returns to the menu. Practice leaves study records and free-play progress alone.

The included sample has eight development checkpoints and 48 reconstructed runs. The archived study recorded outcomes and checkpoints. The replay inputs were reconstructed with the study controller and checked against the archived records. These are selected examples, not the entire study or recordings of human players.

| Test | Checkpoints | Reports | Planners | Runs |
| --- | --- | --- | --- | ---: |
| Firing habits | Reed, seeds 1001, 1002, 1011, 1012, 1013 | Ordinary or sustained fire | All three | 30 |
| Health loss | Reed, Fan, Echo on seed 1001 | Low, normal or high loss | Rules only and hill climbing | 18 |

Firing trials show up to eight seconds of opening combat at matched opening cost. Health-loss trials allow spending to vary and stop at clear, defeat or 20 seconds. Opening points refer to the starting enemies. Bot totals include later spending through the trial endpoint.

The game loads the replay data from `public/simulations/`. Each clip includes the checkpoint, random stream positions, inputs and expected final state.

## Test and build

```sh
npm test
npm run build
npm run preview
```

The tests include replay checks for all 48 examples. They compare the final tick, encounter status, enemy identities, and player and enemy positions and health.

The build checks TypeScript and writes the site to `dist/`. Stop the development server before starting preview on port 3000. Serve the build over HTTP so the browser can load the assets.

## Windows launch options

* After `npm ci`, double-click `launchers/Play Below the Bell.cmd`. Wait for the build to finish, then open [the local game](http://127.0.0.1:5187/). Keep the terminal open while playing.
* To distribute a standalone player build, run `./scripts/package-windows.ps1` in PowerShell. It creates a ZIP beside the project. See [Requirements](REQUIREMENTS.md) for launcher prerequisites.

## Project structure

```text
Below the Bell/
|-- index.html                  Browser entry page
|-- src/
|   |-- main.tsx                Starts the application
|   |-- crawler/
|   |   |-- planner.ts          Encounter planning and search
|   |   |-- simulation.ts       Combat simulation
|   |   |-- bots.ts             Bot decisions
|   |   |-- Simulations.tsx     Compare, watch and play modes
|   |   `-- simulationClip.ts   Replay clip handling
|   `-- game/audio/             Music playback and sound effects
|-- public/
|   |-- simulations/            Checkpoints and replay inputs for 48 runs
|   |-- cistern/                Rooms, characters and interface art
|   |-- sprites/                Sprite sheets
|   |-- audio/                  Menu, descent and combat tracks
|   `-- CREDITS.md              Asset sources and credits
|-- tests/                      Planner, combat and replay checks
|-- launchers/                  Windows launch script and launcher source
|-- scripts/
|   |-- package-windows.ps1     Builds the standalone Windows ZIP
|   `-- score.py                Generates the soundtrack
|-- papers/
|   |-- main-submission.pdf     Main paper
|   `-- with-appendices.pdf     Paper with appendices
|-- package.json                npm scripts and dependencies
|-- package-lock.json           Pinned dependency versions
|-- tsconfig.json               TypeScript settings
|-- vite.config.ts              Development server and build settings
|-- requirements.txt            Python dependencies for soundtrack generation
|-- REQUIREMENTS.md             Setup and packaging instructions
|-- README.md                   Game controls and simulation guide
`-- LICENSE                     Project license
```

See the [asset credits](public/CREDITS.md) and [soundtrack instructions](REQUIREMENTS.md#regenerate-the-soundtrack).
