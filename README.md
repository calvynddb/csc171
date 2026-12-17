# Below the Bell

Choose a weapon in the sewer landing, practice on the bell, then cross the north arch. The encounter director uses your combat habits to plan later rooms. This CSC171 project compares those decisions with rules and depth-only planning.

## Play locally

Use Node.js 24. From the repository root, run the following commands.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000/) and select **Descend**. Move with WASD or the arrow keys, aim and fire with the mouse, dodge with Space and interact with E. Press P to pause. Free play starts with seed 171. Use [a fixed seed without saved director memory](http://localhost:3000/?seed=1001&memory=0) for a repeatable start.

| Windows launcher | Purpose |
| --- | --- |
| `launchers/Play Below the Bell.cmd` | Build and preview free play on port 5187. |
| `launchers/Play Paired Study.cmd` | Launch the formal paired route at [127.0.0.1:5197/paired-study](http://127.0.0.1:5197/paired-study). |
| `launchers/Play Shared Descent.cmd` | Open the development server for Trial 8 on port 5196. The development title screen's paired rehearsal uses Trial 10. |

## Repository map

| Location | Contents |
| --- | --- |
| [launchers](launchers/) | Windows shortcuts for free play, paired study and development trials |
| [src/crawler](src/crawler/) and [public](public/) | Game code, art and audio |
| [tests](tests/) and [scripts](scripts/) | Regression tests, builds and experiment runners |
| [research](research/) | Studies, diagnostics, measurements and archived runs |
| [design](design/) | Game design, study protocols and frozen benchmark inputs |
| [production](production/) | QA evidence, run logs and development records |
| [docs/game](docs/game/) and [docs/archive](docs/archive/) | Current guides and earlier plans |

## Find the right guide

- [Player guide](docs/game/README.md) covers controls, equipment and settings.
- [Game systems](docs/game/systems.md) and [encounter director](docs/game/encounter-director.md) explain simulation and planning.
- [Study and reproduction](docs/game/research-reproduction.md) distinguishes development rehearsal, paired runs and older study exports.
- [Experimental results](docs/game/experimental-results.md) and [run logs](docs/game/run-logs.md) document the development evidence. A change in the enemy lineup alone does not establish a benefit for players.
- [Development](docs/game/development.md) and [verification matrix](docs/game/verification-matrix.md) cover checks. Use `npm run lint` for type checking, `npm test` for the TypeScript suite and `npm run build` for the production bundle.
- [Archive guide](docs/game/archive-guide.md) separates earlier designs and predecessor projects from current behavior.

Keep strip seeds 3001–3024 reserved for the planned confirmation run. Use 1001–1024 for development.
