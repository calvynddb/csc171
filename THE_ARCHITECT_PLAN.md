# The Architect

**CSC171 game design and research plan · Solo development with AI assistance**

You reach a doorway four steps above the gallery floor. Beside it are three panes of glass and a small tray of stone. You draw a rising profile on the front pane. Seen from that angle, the preview looks like stairs. Turn it a quarter turn and it looks like a wall. You narrow the footprint on the top pane. Now the preview shows a single flight. You commit the stone and climb your drawing.

Build one room where a player can draw, inspect, revise, materialize, and use a structure. Once the staircase works from sketch to exit, use the same reconstruction library to compare simulated annealing, hill climbing, and silhouette intersection. The [build sequence](#7-continuous-build-sequence) gives the builder a concrete check for each step.

| Decision | First playable version | Research-ready version |
|---|---|---|
| Player action | Paint filled front, side, and top views. Inspect a ghost, then build it. | Same interaction, with a compact material puzzle and a damaged-blueprint example. |
| World | One fixed-camera gallery, one construction bay, a tile-stepping character. | Reuse the gallery and change its rules. Two or three short rooms are enough. |
| Reconstruction | A discrete visual hull gives immediate feedback. Search runs on request. | Raw hull, seeded hill climbing, and seeded annealing share one scorer and validator. |
| Scale | A 16 × 16 × 16 maximum lattice with small, marked work areas. | Freeze that resolution for the main comparison. Use smaller exhaustive fixtures for verification. |
| Evidence at handoff | Another person can draw and traverse a staircase, undo a failed build, and try again. | A headless runner recreates inputs and results, including failed reconstructions, from a manifest. |

The latest *Game Design Ideas* discussion supplies the 3D sketchbook, voxel reconstruction, simulated annealing, material limit, and game direction. The local `handoff/context.txt` describes the earlier *High Ground* concept and the constraints that carry over here: one student, a visible algorithmic decision, inexpensive inputs, a standalone computational use, and repeatable headless experiments. *The Architect* can be developed separately from the existing Python game. This document is a plan for that work.

**For the first build:** [Player interaction](#1-what-the-player-learns-to-do) · [Puzzle specifications](#2-puzzle-specifications) · [Geometry and scoring](#3-geometry-and-reconstruction-objective) · [Solver pseudocode](#4-algorithms-that-can-actually-ship) · [Architecture and controls](#5-building-and-using-the-object).

**Research and delivery** · [Experiment and validation](#6-reconstruction-study) · [Continuous build sequence](#7-continuous-build-sequence) · [Risks, SDGs, and sources](#8-risks-cuts-and-evidence-limits) · [Handoff checklist](#9-implementation-and-handoff-checklist).

## 1. What the player learns to do

The player restores the missing pieces of a quiet architectural archive. A plinth fixes an object's position, scale, and axes in the room. Its three panes act like drafting paper. Ink means “I should see stone somewhere along this ray.” A single mark specifies a whole line of possible cubes. The player learns where to put the next mark by turning the preview and watching which part of the proposed object changes.

**The algorithm's role is the builder.** It decides where to put individual cubes when several interpretations could satisfy the sketch. The player decides what the object must do. In a staircase room the solver can return a beautiful, connected object with no route to the door. The player can see the obstruction and change the drawing. Keeping the destination out of the reconstruction score preserves that authorship. A successful edit should be legible after one turn of the camera.

### The minute-to-minute loop

1. **Read the room.** Frame the entry pad, socket, and destination together. A plaque gives a physical task, such as “Reach the upper door with ten cubes.” An outline on the floor marks the buildable footprint.
2. **Sketch.** Brush and erase snap to cells. A faint gridline projects the selected cell through the ghost. The first room supplies two views and asks the player to finish the third. Later rooms open all three.
3. **Inspect.** An immediate draft shows the intersection of the active drawings. Look at it from a fixed front, side, or top view, or orbit it. Turn on the difference overlay to see which ink the draft cannot explain.
4. **Interpret.** Press **Interpret sketch** to run the chosen solver. Keep the original ink visible. Show the returned shape, its cube count, and the differences. The same drawing and level seed reproduce the same answer.
5. **Materialize.** A valid ghost becomes solid at the plinth in a short base-to-top reveal. Floor collisions and switches use its exact occupied cells. There is one active construction per room.
6. **Test and revise.** Walk the structure or test it against a lock. Reopen the sketchbook to retain the ink and recover the full budget. The room resets the character to its entry pad before replacing the build. Retrying costs a few seconds, never a scarce life or resource.

A first playthrough should explain what one silhouette controls, let the player discover one surprising interpretation, and give them a way to correct it. Timing, badges, collectibles, story cutscenes, and manual voxel editing add little to that first encounter.

## 2. Puzzle specifications

The following examples double as acceptance fixtures. Coordinates are `(x, y, z)`, with `y` up. Each example specifies its local build bay. Its coordinates can be offset into the 16³ buffer. Ink outside the illustrated area is blank in every active view. A **witness** is a known solution that the level designer can replay. Players may build any candidate that satisfies the published rules.

### First room — The Missing Flight

**Brief.** Reach a landing four cube-heights above the floor. The missing flight spans four columns. Budget ten cubes. The doorway and landing are fixed room geometry. The bay is four cells wide, four high, and one deep for the introductory attempt. In the next attempt, open a second depth row so that the top drawing can change the thickness.

The player fills a four-step front profile. The diagram is printed in the same order as the editor. In the side and top diagrams only the active depth row or column is shown.

```text
Front (x increases right)   Side (one z column)   Top (one z row)
...#                       #                     ####
..##                       #
.###                       #
####                       #
```

**Witness.** At `x = 0,1,2,3`, fill the bottom `1,2,3,4` cells at `z = 0`. The hull contains exactly ten cubes. The player starts on a fixed tile just before column 0 at walking height 0. The far landing immediately after column 3 has walking height 4. The four exposed tread heights are 1, 2, 3, and 4. A one-cell rise is legal at each step. This is a clean case in which the geometric solution already delivers everything the puzzle needs.

**Teach through a failed build.** Let the player erase the highest front cell on the editable pane. The prefilled side still asks for height four. Highlight the uncovered side mark, and let the player select it to see its ray. Restoring the front cell makes the ghost agree with all three drawings. In the wider repeat, painting both depth rows in the side and top views can make a twenty-cube solid draft. The matter counter gives the player a reason to reconsider its width.

### Second room — The Six-Stone Lantern

**Brief.** Three square windows must each receive a complete 2 × 2 shadow. The plinth holds six stones in a 2 × 2 × 2 bay. Show the required shadow as an outline on each receiving wall. The player inks the panes, inspects the bulky eight-cube draft, then asks the builder to fit the same shadows to the budget.

**Witness.** Fill the cube except `(0,0,0)` and `(1,1,1)`. Six face-connected cubes remain. Every viewing ray still hits stone. The three full panels look unchanged when the two corners disappear. Rotating the ghost reveals the gaps. The lock evaluates the projections of the actual committed shape. A different connected arrangement opens it too.

**Known answer.** Enumerating the 256 binary arrangements gives 16 connected six-cube solutions, eight connected seven-cube solutions, and one eight-cube solution with all three projections full. No arrangement with fewer than six cubes meets both requirements. The counts use fixed, labeled axes and include rotations as distinct arrangements. This is a compact demonstration of why a hull can waste material. Both search methods can succeed here. The fixture establishes correctness, not a performance advantage.

### Third room — The Smudged Span

**Brief.** Cross a three-cell gap using three cubes. Front ink asks for a row of three. Side ink asks for a single cube silhouette. On the top pane, the middle mark of the row is missing. The room plaque allows one disagreement across the drawings. Put a hinge or stain on that pane as a visual story cue. The scorer treats every cell equally.

**Witness and alternative.** Use a 3 × 1 × 1 bay along `x`. The strict hull contains just the two ends. It misses the middle front mark and splits into two components. Filling the middle adds one extra mark in the top projection, still just one disagreement in total, and gives a connected bridge. The overlay switches from “front missing one” to “top extra one.” The walker can cross. In this bay a single end cube fits several blank rays but cannot meet the drawing tolerance.

**What this tests.** A solver restricted to deleting cubes from the hull can never restore the span. A legal search move must be able to add a cube outside that hull. Players can also repair the drawing themselves when the panes are editable. For a tutorial about damaged inputs, make the damaged pane read-only and visibly label it.

### Additional rooms if the core is complete

| Room | Player's decision | Independent completion test | Cost control |
|---|---|---|---|
| Twin Shadow Lock | Fit an L in the front window and a bar in the side window. Use the top view to place depth. | Project the committed occupancy onto the two receiver grids and compare each with its authored mask. | Use the same projector as the sketchbook. Author one witness before exposing the room. |
| Turning Key | Draw a key that passes two fixed apertures after one quarter-turn. | Rotate the occupied coordinates exactly 90° about the marked pivot, then test each oriented projection for containment in its aperture. Require contact at the marked tooth so a tiny key cannot pass. | Two snap orientations and fixed insertion axis, no moving-body physics. |
| Overlook | Join a low entry to a high exit while keeping a marked shaft open. | Check the walking route plus clearance of the marked cells. | Reuse the staircase room and its traversal test. Vary the bay and budget. |

Ship the staircase first. The lantern and damaged span earn their places by exposing two different reconstruction problems. If an additional room cannot illustrate a distinct player decision in one sentence, leave it outside the core build.

**A cheap way to test player agency.** On a two-by-two, one-cube-high platform, paint two-cell bars on both vertical panes. Two different three-cube L-shaped footprints fit those same bars. Place the entry at one corner and the destination at the diagonally opposite corner. Let one of the two intervening corners carry a floor marking that must remain visible. From above, the player can erase that corner and ink the other to direct the route. The front and side shadows stay unchanged. This uses one floor rule and gives the third pane a job the player can discover.

## 3. Geometry and reconstruction objective

### Coordinate contract

Let the lattice be `G = {0,…,Nx−1} × {0,…,Ny−1} × {0,…,Nz−1}`. A level supplies a nonempty set `A ⊆ G` of available construction cells. Occupancy is a set `S ⊆ A`, or an equivalent array of zeroes and ones. Store the voxel at `x + Nx·(y + Ny·z)`. Fixed platforms, walls, and the player live outside this occupancy. The level author excludes any fixed obstacle from `A`.

| View | Ray coordinates | Projected foreground condition | Editor convention |
|---|---|---|---|
| Front | `(x,y)` | Some `z` has `(x,y,z) ∈ S`. | `x` increases right. Row 0 on screen represents `y = Ny−1`. |
| Side, viewed from the left | `(z,y)` | Some `x` has `(x,y,z) ∈ S`. | `z` increases right. Height uses the same inversion as front. |
| Top | `(x,z)` | Some `y` has `(x,y,z) ∈ S`. | `x` increases right, `z` increases downward. Mark the front edge at large `z`. |

Denote the map from a voxel to a view cell by `πv`, the projected foreground set by `Pv(S) = {πv(s) | s ∈ S}`, and that view's ink by `Mv`. Use binary **filled** silhouettes. An outlined square with a blank center requests a hole along the center rays. Orthographic rays are parallel. Viewing the ghost obliquely changes the presentation only.

An enabled blank pane requests an empty projection. A disabled pane supplies no evidence and is omitted everywhere. The player must explicitly enable or disable a pane where levels permit it. Block interpretation in the UI until at least one enabled pane has ink. A benchmark with no ink can still exercise empty-input handling in the engine.

### What the discrete visual hull solves

For active view set `V`, calculate

```text
H = {s in A | πv(s) is inked in Mv for every active view v}.
```

Any exact reconstruction lies inside `H`: every occupied voxel must agree with every view. Projecting `H` can never create an extra foreground ray. If `H` covers every requested ray, it is the largest exact reconstruction inside the bay. If even `H` misses a requested ray, every subset misses it too. This gives a direct inconsistency check for the drawings. Connectivity and the material budget are additional requirements. The test says nothing about their feasibility. This finite-view version uses the volume-intersection construction described in the visual-hull literature. [Laurentini, 1994](https://iris.polito.it/handle/11583/1401917?mode=full) · [Seitz, reconstruction from silhouettes](https://www.cs.cmu.edu/~seitz/course/SIGG99/slides/seitz-voxel.pdf)

Depth along an occupied ray is unobserved. A solid 3³ cube and the same cube with its center removed have identical orthographic silhouettes from these three axes. Supplying more annealing iterations cannot recover which version the author intended. Priors can select a plausible interpretation. This project uses the player's material supply and a face-connectivity preference as transparent priors. Other research has studied probabilistic shape priors with different inputs and assumptions. [Kim, Ruttle & Dahyot, 2013](https://www.sciencedirect.com/science/article/pii/S1051200413001358)

### Exact score and feasibility rules

Use integer units for the first implementation. Let `m = |S|`, `B ≥ 1` the cube budget, and `τ ≥ 0` the allowed total mismatched cells in enabled panes. Cubes share an edge in the connectivity graph only if they share a whole face. Count connected components with a flood fill. Set `k(∅) = 0`.

```text
FNv = |Mv minus Pv(S)|                ink the construction fails to cover
FPv = |Pv(S) minus Mv|                shadow on a blank cell
D   = sum over active views of (FNv + FPv)
C   = 1 if m = 0, else k(S) − 1
O   = max(0, m − B)

E(S) = 10·D + 16·C + 6·O + m         minimize
Buildable(S) = (m ≥ 1) and (m ≤ B) and (k(S) = 1) and (D ≤ τ)
```

Each extra or missing shadow cell costs ten points. A second component costs sixteen. A cube over budget costs seven marginal points, including its unit material cost. Within budget a redundant cube still costs one, which lets the algorithm prefer a smaller interpretation when the other terms agree. These are proposed design weights for fixed-resolution puzzles. Tune them only on development instances and publish the frozen values. Record raw terms so a reader can see what a lower score bought. Larger resolutions or different camera counts change their relative scales.

The search may traverse a disconnected or over-budget object. The commit button enforces `Buildable` exactly. Keep the lowest-energy buildable candidate separately from the lowest-energy candidate overall. If no buildable candidate was found, show the latter as a failed preview. Bounded search failure is insufficient evidence that a sketch is impossible. When `τ = 0` and the hull misses an inked ray, that specific failure *is* provable.

**Two numerical checks.** In the lantern the eight-cube hull scores `6·2 + 8 = 20`. A connected six-cube solution scores `6`. In the smudged span the two ends score `10·1 + 16·1 + 2 = 28`. The complete bridge scores `10·1 + 3 = 13`. Both span candidates disagree with one drawn cell. The player can identify the preferred interpretation by its continuous surface.

**Room success is a separate predicate.** For a shadow lock require `Buildable(S)` and exact agreement with the fixed receiver targets. For a crossing require `Buildable(S)` and a legal route across the committed occupancy. The solver receives the drawings, the bay, the tolerance, and the budget. It never receives a hidden intended volume, room witness, or exit route. Report reconstruction feasibility and puzzle completion separately.

## 4. Algorithms that can actually ship

### Shared search space and starting state

Start hill climbing and annealing at exactly the raw hull, including an empty or disconnected hull. A search state can be any subset of `A`. Precompute the cells supported by at least `min(2, |V|)` inked views. Call this set `F`. It accelerates proposals around occupied rays. Retain access to the whole bay so a missing or contradictory view cannot permanently exclude a repair.

Use two symmetric proposal types for the main comparison. Draw each location from static lists built once from the input. This avoids an algorithm receiving a proposal advantage from a different repair routine.

| Probability | Proposal | Exact sampling rule |
|---|---|---|
| 75% | Toggle one cell. | With probability 0.85 select a uniform cell in `F`, otherwise in `A`. Fall back to `A` if `F` is empty. Flip its bit. |
| 25% | Swap two face-neighbors. | Precompute undirected edges inside `A`. With probability 0.85 choose uniformly among edges touching `F`, otherwise among all edges. An empty focused list falls back to all edges. Swap the bits. Equal bits or no edge give a self-proposal. |

The swap can move a corner without first paying for a temporary extra cube. A toggle can change volume and can reach every cell. Count self-proposals against the step budget. Tuned weights, special bridge repairs, or restarts added to just one method would change what the comparison measures.

### Reconstruction pseudocode

```text
visualHull(input):
    H = empty occupied set
    for cell in input.allowedCells:
        if every active mask contains its projected cell:
            add cell to H
    return H

reconstruct(input, method, seed, K):
    current = visualHull(input)
    state = measure(current, input)                 # E, D, FP, FN, m, k, O
    bestAny = snapshot(current, state)
    bestValid = snapshot(current, state) if buildable(state) else none
    if method is HULL:
        return bestAny, bestValid

    locations, acceptance = independentSeededStreams(seed)
    for i from 0 through K−1:
        move = sampleSharedProposal(input, locations)
        trial = applyToWorkingCopy(current, move)
        score = measure(trial, input)
        update bestAny if trial has strictly lower E
        if buildable(score):
            update bestValid if absent or trial has strictly lower E

        delta = score.E − state.E
        accept = (delta ≤ 0)
        if not accept and method is ANNEAL:
            T = Tstart * (Tend / Tstart)^(i / (K−1))
            accept = acceptance.uniform01() < exp(−delta / T)
        if accept:
            current, state = trial, score
        record diagnostics at designated checkpoints
    return bestAny, bestValid
```

Use `K ≥ 2`. Keep the first encountered candidate on score ties and snapshot its bits. A later accepted move must never mutate a stored best candidate. Both methods archive every *evaluated* candidate identically, including a rejected trial that first satisfies the build rules. The player sees `bestValid` when available and `bestAny` otherwise. Also export both energies so that the choice of output can be audited.

**Hill climbing.** This is a sampled, non-worsening local search for a minimum. It can move sideways across a plateau. Both methods accept equal scores. Only annealing accepts a positive energy change. Equalize the input, move sequence, and stopping budget so that uphill acceptance is a meaningful experimental variable. [Russell & Norvig, chapter on search in complex environments](https://aima.cs.berkeley.edu/4th-ed/pdfs/newchap04.pdf)

**Simulated annealing.** Start the pilot at `K = 4,000`, `Tstart = 12`, `Tend = 0.25`. A ten-point uphill move has acceptance probability about 0.435 at the start and effectively zero at the end. A geometric schedule is simple to reproduce. Inspect early uphill acceptance and late progress on development shapes. Freeze the schedule before the held-out run. Finite cooling can miss a good structure. The experiment measures how often the extra exploration is worth its cost. [Kirkpatrick, Gelatt & Vecchi, 1983](https://pubmed.ncbi.nlm.nih.gov/17813860/)

**Why these three methods.** The hull measures what pure geometry achieves immediately. Hill climbing measures the effect of scoring and local edits with no uphill moves. Annealing tests whether temporary regressions improve the final usable shape under the same search effort. A clean staircase should favor the hull on latency. The lantern should expose a material-saving opportunity. More difficult noisy cases may favor either search method. A tie is an informative result.

### Time and storage

For `n = |G|`, `a = |A|`, and at most three views, hull construction takes `O(a·|V|)` plus output initialization. A straightforward full-grid scorer takes `O(n + Σ mask area)` per proposal and linear working memory. At 16³ there are 4,096 candidate positions and 768 view cells across three full panes. At 4,000 proposals a single full-grid pass per step would inspect about 16.4 million voxel positions, before component traversal and any copying. Measure on the intended laptop.

First implement the clear full scorer. If profiling warrants it, cache occupied counts per ray. On a toggle, only its three rays can change coverage, exactly at count transitions 0↔1. A swap may touch the same ray twice, so apply both deltas before scoring. Keep a running volume. Reuse a flood-fill queue and visited array. Recompute connectivity exactly for evaluated changes until a faster implementation passes differential tests. Skip rescoring a self-proposal but count it and log full score calls. Render the hull immediately and return the solver result asynchronously. A provisional target is p95 under one second after **Interpret** on the demo machine. Record hardware, input size, and measured latency before claiming it.

## 5. Building and using the object

### Application structure

Use TypeScript for the browser and the headless runner, Three.js for the room, and ordinary HTML controls for the sketchbook. Keep inputs and results serializable. Run local experiments without loading a scene, opening a window, using a paid service, or waiting for a network response. An AI coding assistant can help implement and check discrete pieces. The shipped game requires no model inference.

```text
Sketchbook and authored room ──> masks + allowed bay + B + tolerance
                                             │
                            ┌────────────────┴──────────────┐
                            │ shared reconstruction library │ <── benchmark runner
                            │ project / hull / score / solve│           │
                            └────────────────┬──────────────┘           │
                                             │                         v
                              occupancy + per-view differences     results + traces
                                             │
                                preview → commit → room test
```

| Responsibility | Interface and data | Smallest working implementation |
|---|---|---|
| Volume and projections | Dimensions, allowed bitmap, occupancy, active masks. | Flat typed arrays. Pure projector, canonical axis conversion, full reference scorer. |
| Reconstruction | `solve(problem, method, seed, steps) → bestAny, bestValid, trace`. | One shared loop for both searches, independent proposal and acceptance streams. Hull uses the same result format. |
| Level and validation | Bay transform, budget, tolerance, fixed geometry, visible goals, optional fixed panes. | Hand-authored level data. Keep the author's witness in the test data. Exclude it from solver input. |
| Sketchbook | Level state, stroke history, pane activation, revision counter. | Clicking, dragging, erasing, undoing a stroke, and restoring the level's initial ink. |
| Preview and rendering | Convert canonical coordinates to world cube centers. | Use one repeated cube geometry per material. Batch accepted instance matrices and refresh once per displayed shape. [Three.js InstancedMesh](https://threejs.org/docs/pages/InstancedMesh.html) |
| Runtime and movement | Fixed tiles plus one committed occupancy at the plinth. | Discrete character movement, deterministic contact tests, reset to entry when rebuilding. |
| Experiments | Versioned input manifest, seed pairs, parameter set, raw rows and traces. | A local command-line entry point that calls the same library as **Interpret**. |

**State transitions.** Editing a pane increments the drawing revision and invalidates the ghost. A cheap hull refresh is safe at stroke end. Send each longer job an immutable input snapshot and its revision. Render only the latest revision's result. Disable commit during editing or when the displayed result is stale. On commit, copy the exact preview bits into the room, then enable movement. Reopening the book suspends movement and restores edit controls. A late worker message must never resurrect an erased sketch. A single background worker or small cancellable batches suffice.

**Walking contract.** Give the character a one-cell footprint and one-cell height. A stance at integer `(x,h,z)` needs solid support at `(x,h−1,z)` and an empty body cell at `(x,h,z)`. Fixed floors and landings count as support. Move only to cardinally adjacent columns and change height by at most one. For a step up, require the cell above the source body to be clear. For a step down, require the cell above the destination body to be clear. Check the destination stance in both cases. The avatar can stand on a suspended cube if the room allows that construction. A horizontal gap cannot be jumped. A room can use breadth-first search on these same legal stances to verify a witness or diagnose a route. The live win trigger requires the player to actually reach the exit tile.

**Attachment and structural validity.** In the proposed rooms the bay marks where material appears and the plinth fixes the object in place. Six-neighbor connectivity means one piece. It says nothing about bending, loads, balance, or foundations. If a room needs contact with a particular socket, expose that socket to the player and test for occupied face contact as a separate room rule. Real load-bearing simulation would require a different model.

### Screen and feedback

Keep the ghost centered above the plinth. On a wide display place three equally scaled panes beside it. A narrow display shows one large pane with Front, Side, and Top tabs and small persistent previews of the other two. Preserve the marked front edge, axis arrows, and grid origin while orbiting. A one-click camera reset returns to the level's authored angle. Lock camera orbit during a paint stroke.

| Player sees | Meaning | Available action |
|---|---|---|
| Hollow cells with the level target outlined | The level requests this profile. Ink on the player's pane is still editable where allowed. | Paint a filled silhouette or undo a stroke. |
| Pale ghost and “Draft · 8 cubes / 6 available” | The intersection fits every window but exceeds the lantern supply. | Interpret, inspect another angle, or revise. |
| Hatched blank with a minus, dotted shadow with a plus | The first misses ink, the second adds a shadow on blank paper. Per-pane counts show totals. | Select a cell to illuminate its complete ray in the room. |
| “Two pieces · 1 cube available” | The current structure is disconnected. | Inspect the gap, return to a pane, or restore the previous drawing. |
| “3 / 3 cubes · one top cell differs · ready” | This candidate meets the smudged span's disclosed tolerance. | Commit and walk across. |
| “No buildable shape found in this pass” | The search budget expired without finding a valid candidate. | Keep the ink and inspect the best attempt. Offer editing and a clear retry policy. |

Render fixed stone in a warm matte tone, the editable ghost in translucent blue, and incompatible rays with distinct patterns and icons. A line drawing around a changed cell remains legible in grayscale. Use visible keyboard focus, arrow keys to move a cell cursor, Space to paint or erase with the selected tool, and buttons for undo, view presets, and orbit reset. Offer a short or instant reveal with reduced motion. Sound can emphasize commit or a lock opening, but the state also changes visibly. Use plain labels in play. Put energy, temperature, proposal counts, and method selection in a developer inspection panel.

**How much of the solution to reveal.** A hint can point to a conflicted pane or a disconnected group. Reveal a witness only in an explicit tutorial replay. Give the player control over when the solver runs, and keep attempts stable per drawing. Unlimited random rerolls would reward repeatedly pressing a button and make it harder to learn what changing the ink does.

## 6. Reconstruction study

**Working paper title:** *Budget-Constrained Voxel Reconstruction from Three Orthographic Silhouettes Using Simulated Annealing*. The independent application accepts coarse orthographic occupancy masks, an allowed volume, and a material limit, then returns a connected candidate with visible disagreement diagnostics. A design student could use the tool to explore block models from paper elevations, even if the game rooms were removed.

### Questions and outcomes

| Question | Comparison | Evidence that would answer it |
|---|---|---|
| RQ1. How often is the maximal silhouette intersection directly usable under a material budget? | Raw hull against both searches, stratified by budget and corruption. | Fraction of inputs yielding a buildable object, plus the reasons for each failure. |
| RQ2. Does uphill acceptance improve buildability within a fixed proposal budget? | Annealing versus non-worsening hill climbing with paired inputs, seeds, start, moves, and steps. | **Primary outcome:** within-input difference in buildable-return rate. Show effect size and uncertainty, including ties and losses. |
| RQ3. What does a better fit cost? | All three methods on the same inputs. | Per-view errors, budget excess, connectivity, clean-reference fidelity, runtime distributions, and quality over time. |

Prediction to test: small, consistent, roomy cases will often make the hull sufficient. Tight or conflicting views offer room for search. Accepting worse moves might help some constrained cases and spend too much time exploring others. Treat an observed benefit on the lantern alone as a fixture result. Evidence about annealing comes from held-out shapes.

### Constructing the benchmark

1. **Generate clean shapes with a known witness.** Use four small families: extruded steps, connected spans with offsets, open arches with varying thickness, and compact blocks with selected exterior or interior cells removed. Choose integer dimensions and offsets from recorded generator seeds. Reject empty or disconnected witnesses. Keep objects within a shared, publicly defined bay size per stratum so the bay outline does not reveal the witness. Pad silhouettes into 16 × 16 panes. Include several objects whose hull already meets the budget.
2. **Split at the base-shape level.** Start with 12 development shapes and 24 held-out shapes, balanced across the four families. Deduplicate base occupancies up to translation and the family-preserving rotations/reflections used by the generator. Keep every noisy variant and transformed copy of a base shape on the same side of the split. The hand-worked tutorial fixtures stay outside this set. Publish the seed lists and realized inputs.
3. **Produce three observations per held-out shape.** Use clean masks, a mild corruption with two flipped cells, and a stronger corruption with four. Select distinct cells over the three panes from the *clean* masks. For the mild condition, clear one boundary foreground cell and add one adjacent background cell. For the stronger condition, clear two and add two. Define boundary adjacency as four-neighbor in the pane. Sample without replacement with a recorded noise seed. If a generated shape lacks enough eligible cells, resample it before freezing the suite. Record the view, location, and sign of every edit. The same input goes to every method. A scratched-out contiguous stroke or a disabled pane can be a separate exploratory test.
4. **Apply two material budgets.** For witness volume `m*`, use `B = m*` and `B = ceil(1.5·m*)`. The witness fits both by construction. Its clean projections differ from the observed masks in exactly 0, 2, or 4 cells, so set `τ` to that condition's announced allowance. The solver receives the number allowed and never the changed-cell locations, clean masks, or witness. The size-derived budget supplies coarse size information. Both solvers and the hull receive the same budget. Report the realized hull-to-budget ratios, since some “tight” instances will already be easy.
5. **Freeze the comparison.** Keep the immutable input files, solver parameters, seed lists, step and time budgets, baseline definitions, metric conventions, device description, software versions, and source revision. Expose ground truth only to the evaluation step. Do the tuning and performance pilot before opening the held-out results.

This design produces **144 held-out input conditions** (24 shapes × 3 corruption levels × 2 budgets). Ten paired solver seeds give 1,440 outputs per search method and 144 deterministic hull outputs, or **3,024 method outputs** for the main comparison. Hull timing repetitions are timing samples only. Related observations share a base shape. The effective number of distinct held-out objects is 24.

### Fair execution and analysis

- **Primary budget.** Run each local search for the same fixed `K` attempted proposals, including self-proposals and trials after the first valid result. Use separate seeded streams for location choices and annealing acceptance. Static proposal lists let paired runs address the same locations even after their occupancies diverge. Record first-valid step and elapsed time. Compute the hull once per input and record its actual single-pass cost.
- **Latency comparison.** Also run a smaller preregistered subset with a shared wall-clock deadline, for example 250 ms after timing the pilot. Include initialization and scoring in all end-to-end solve times. Record proposal counts and deadline overshoot. Warm up the runtime on a separate input, run on the same machine with rendering disabled, alternate or randomize method order, and report UI-inclusive latency separately. A fixed-time run can vary slightly between repeats.
- **Parameter choice.** Try a small development grid for the initial temperature, cooling endpoint, and the shared energy weights only if diagnostics justify it. Fix a tuning budget and list all configurations tried. Select by development buildable-return rate, breaking ties by median disagreement and then runtime. A change to the shared weights applies to both searches and to all score reporting. Keep hill climbing's equal-score rule and neighborhood documented.
- **Summary.** Within each base shape and condition, average the ten binary search outcomes. Compare the algorithms using paired differences. Report percentage-point difference, median runtime and p95, and the number of base shapes where each method wins, loses, or ties. For uncertainty, resample base-shape IDs with replacement within family, carrying all their conditions and paired seeds together, and report a 95% percentile bootstrap interval. State the small number of families and objects. Extra solver seeds improve precision per object without creating new independent shapes.
- **Check opportunity and cost.** Report results separately for hull-already-buildable and hull-failing inputs, as well as by budget and noise. Present a successful repair, a tie, and a failure using a declared selection rule (for example the lowest input ID in each group). Show when a budget-saving change damages reference overlap. If hill climbing matches annealing within the uncertainty and costs less, report that directly.

### Metrics and edge conventions

| Measure | Definition | Interpretation |
|---|---|---|
| Buildable-return rate | Fraction of runs returning any candidate with `m ≥ 1, m ≤ B, k = 1, D ≤ τ`. | Primary research endpoint. On these generated inputs a qualifying witness exists. Failure measures the method under its budget. |
| Observed silhouette error | Report `FNv`, `FPv`, and their sum by pane. Also give per-view `IoU = intersection / union` of prediction and observed ink. | An algorithm may closely match a noisy observation while reproducing an accidental mark. Foreground IoU avoids inflation from large blank margins. |
| Clean silhouette IoU | Repeat the same calculation against the hidden clean masks. Macro-average the enabled views. | Measures the effect of corruption without assuming the original interior is observable. |
| 3D IoU | `size(S ∩ S*) / size(S ∪ S*)` in the fixed coordinate frame, without aligning or rotating the output after the fact. | Secondary diagnostic. Different useful interpretations can score poorly against a single witness. |
| Connectivity and material | Report `k`, nonempty connected flag, `m`, excess `O`, and `m/B`. | Distinguishes failure to join the object from failure to fit the budget. A tiny disconnected or invalid output cannot win on cube count alone. |
| Runtime and convergence | Wall time from input received to result, proposal count, full scorer calls, best energy and validity at 0%, 10%, 25%, 50%, 75%, and 100% of the budget. | Compare effort, first usable result, and improvements after that point. Raw hull contributes a single point. |
| Room utility | Exact receiving masks or arrival at an exit, measured only on named authored rooms. | A separate demonstration of function. It is outside the primary reconstruction benchmark. |

Define IoU of two empty sets as 1 and IoU of one empty and one nonempty set as 0. Report both-empty view counts. Always record a result for failures. For output-based metrics use the shape shown to the player, with a success flag identifying the fallback. Report a separate feasible-only breakdown with its denominator. A method can have a lower average energy and a lower buildable-return rate because the finite penalties allow violations.

**Minimum records.** One manifest entry describes dimensions, bay, clean shape identifier, observed masks, budget, tolerance, and generation seeds. One run row contains instance ID, method, method seed or “deterministic,” parameter version, budget type, elapsed time, attempts, full score calls, first-valid step/time or null, validity, both archived energies, selected volume, component count, per-view FP/FN and IoUs, and 3D IoU. Store final occupancy or a lossless encoding alongside each row. Save compact checkpoint traces separately. A replay should reconstruct the same fixed-step occupancy from the manifest and seed.

### Verification before collecting results

| Check | Expected result |
|---|---|
| Axis and rendering round-trip | A single off-center voxel such as `(1,2,3)` lights front `(1,2)`, side `(3,2)`, top `(1,3)`; screen inversion agrees with the labeled camera views. |
| Projection consistency | For clean masks generated from any test shape, the witness is contained in the hull and the hull projects back to all active masks exactly. With fewer active views the hull can only grow. |
| Inconsistent views and blank panes | Enabled blank top plus nonempty front yields an empty strict hull. Disabling top removes that constraint. A failed search retains the submitted ink. |
| Exhaustive oracle | Enumerate all 256 states in the lantern bay. Check projection, minimum feasible volume six, 16 minimum solutions, and the optimal feasible score of six. In other tiny bays compare each solver's returned energy with the true optimum and record its gap. |
| Connectivity and scoring | Face-adjacent cells make one component. Diagonal contact makes two. Removing the center of a three-cell line splits it. Full scoring gives energies 28 and 13 in the smudged span. |
| Search behavior | Every accepted hill-climbing move has non-positive delta. Known positive delta and a controlled random draw exercise both annealing branches. A stored best survives later uphill moves. Identical fixed steps and seed replay the same result. |
| Optimized and reference scorers | If incremental scoring is added, compare every term against the full scorer after seeded toggles, swaps sharing a ray, accepted moves, rejected moves, and undo. Keep the reference scorer available in tests. |
| Game integration | Stairs are climbable with a one-cell rise, a two-cell rise blocks, and a two-piece span cannot be committed. The displayed occupancy equals the collision occupancy after interpretation, revision, and reset. |
| Experimental integrity | Regenerate masks from the saved manifest, recompute all metrics from saved shapes, verify paired inputs match, and confirm one hull result per condition. Count missing, duplicate, and failed runs explicitly. |

As an optional extension to the tiny-bay checks, compare the best feasible result on tiny noisy bays with the exhaustive optimum as well as with the raw hull. This makes a missed optimum visible even when both stochastic methods agree. A casual playtest can answer whether the panes and revision controls make sense. Record confusion and observed interaction failures. Claims about learning, enjoyment across a population, or expert CAD performance need their own study design.

## 7. Continuous build sequence

Start with the first unfinished item whose prerequisites are ready. Once its check passes, move directly to the next item. If a check fails, reproduce the failure, fix it, and rerun it. If a device or playtester is unavailable, record the outstanding check and continue with independent work. The [handoff checklist](#9-implementation-and-handoff-checklist) tracks what has been verified.

| Build order | What to implement | How the builder verifies it |
|---|---|---|
| 1. Draw and preview | Wire front, side, and top panes to the voxel projector. Add paint, erase, undo, a raw-hull preview, and fixed camera views. | One off-center voxel appears at the expected cell in every pane. The staircase preset produces ten cubes. An inconsistent drawing highlights the missed ray. |
| 2. Complete the staircase room | Commit the preview into a small gallery. Add a tile-stepping character, an exit tile, and a reset that restores the drawing. Use the raw hull for this clean room. | From a fresh load, draw the staircase, build it, reach the exit, reopen the sketchbook, and change a tread. Movement follows the edited shape. |
| 3. Add constrained reconstruction | Implement the full scorer, seeded proposals, best-candidate snapshots, hill climbing, and simulated annealing. Reuse the gallery for the lantern and the damaged span. | The lantern’s hull has eight cubes and a verified search result uses six. A span repair adds its missing middle cube. The same inputs and seed reproduce each fixed-step result. |
| 4. Exercise the complete interaction | Connect the matter counter, disagreement overlay, keyboard controls, and stale-result handling. Measure preview latency on the available device. | A rapid edit cannot commit an old ghost. The display explains a failed build and preserves the ink for revision. Record playtester observations when available. |
| 5. Prepare the experiment | Using the verified scorer, build the shape families, splits, corruption generator, runner, and metric export. Pilot on development instances and freeze the comparison described in §6. | One manifest regenerates pilot inputs and paired results. Recompute a sample row from its saved occupancy and verify the split before using held-out shapes. |
| 6. Run the comparison | Evaluate the raw hull and both searches on the same held-out inputs. Run the separate latency subset and retain failed reconstructions. | Expected rows reconcile. A saved success and failure replay. If a scoring bug changes the comparison, version the correction and rerun every affected method. |
| 7. Assemble the handoff | Package the playable build, headless invocation, immutable inputs, raw outputs, tables, and methods and limitations. | A clean checkout reproduces a named fixed-step run and an aggregate table. The demo shows an easy case, a constrained case, and a failure. |

The staircase becomes playable as soon as drawing, projection, and movement agree. The solver and benchmark share only the reconstruction library, so the builder can work on them while a playtest or device check is outstanding. Keep optional rooms outside this sequence until the playable build and reproducible comparison are complete.

**Benchmark capacity.** The proposed main comparison includes 2,880 stochastic runs plus 144 hull outputs. Use the development pilot to measure compute and storage per run. If the design exceeds available resources, declare a smaller balanced set of shapes or paired seeds before opening the held-out results. Keep the three methods, objective, and corruption conditions comparable.

## 8. Risks, cuts, and evidence limits

| Risk or early signal | Intervention | Evidence to retain |
|---|---|---|
| The player traces a picture and the room solves itself. | Keep the exit predicate out of the solver. Add one purposeful footprint edit or a choice of depth. | Observe whether the player can predict and explain their second attempt. |
| The hull solves nearly every benchmark instance. | Measure this on development shapes. Include families with measurable hull inflation and document the mix before the test split is used. | Publish hull-sufficient cases and their proportion in the held-out suite. |
| Annealing loses to hill climbing or varies across seeds. | Report the paired outcomes and inspect acceptance and feasibility traces. Keep the simpler method available for play when warranted. | Publish ties, losses, variability, and timing alongside wins. |
| Noise pushes the player into a guessing game. | Show exact disputed cells and the announced tolerance. Use corruption in one introduced room before asking the player to cope with it elsewhere. | Keep the original ink and display both missing and extra shadows. |
| A thin bridge looks connected but cannot be walked. | Validate connectivity and walkability independently. Use the same stance function in the room and its test. | Save a connected yet unwalkable counterexample beside the successful staircase. |
| A long solve freezes interaction or an old ghost is committed. | Time the full solve. Keep the hull responsive, cancel stale jobs, and check the revision at commit. | Record p95 latency and exercise two quick edits while the previous job is pending. |
| Synthetic shapes or noise favor the chosen neighborhood. | Publish generators, family-level splits, paired seeds, failed inputs, and literal corruption rules. Identify assumptions about shape size and drawing error. | Limit the conclusion to the sampled regimes. Real hand drawings are a later validation set. |
| Time disappears into graphics, physics, or tuning. | Cut free locomotion, extra rooms, particles, audio, controller support, and large volumes in that order as needed. Keep one legal traversal and reproducible baselines. | The smallest research handoff remains one playable room and a rerunnable comparison. |

Keep freehand perspective recognition, organic meshes, character animation systems, dynamic rigid bodies, generated campaigns, online services, and 3D-print export outside the core build. Moving from a snapped binary silhouette to an unconstrained freehand sketch changes the input problem substantially. Adding real structural strength would also change the validation problem. Both are sensible future projects with different evidence needs.

### Practical and SDG relevance

**SDG 9, Industry, Innovation and Infrastructure.** The standalone reconstruction library and a reproducible comparison contribute a small example of accessible technical prototyping. A useful demonstration is to give someone three coarse elevations and a cube allowance, then show two possible massing models and the cells each fails to explain. Target 9.5 provides the research-and-innovation context. This classroom project measures algorithm behavior. It provides no estimate of industrial resource savings or infrastructure safety. [United Nations, Goal 9 and target 9.5](https://sdgs.un.org/goals/goal9)

**SDG 4, Quality Education.** Students can practice relating plan and elevation views, then test a prediction by turning a model. Target 4.4 concerns relevant technical skills. A concrete classroom exercise is to predict the top view of a staircase, build it, and explain a disagreement. A claim about improved spatial reasoning would require a separate learning study with suitable tasks and a comparison. Puzzle completions and solver benchmarks do not establish educational impact. [United Nations, Goal 4 and target 4.4](https://sdgs.un.org/goals/goal4)

### Sources and the claims they support

| Source | Use in this plan |
|---|---|
| A. Laurentini (1994), *The Visual Hull Concept for Silhouette-Based Image Understanding*, IEEE TPAMI 16, 150–162. [Author's institutional record](https://iris.polito.it/handle/11583/1401917?mode=full) | Geometric limits on inferring shape from silhouettes. The game's finite-grid derivation is given in §3. |
| S. M. Seitz, SIGGRAPH course slides on voxel reconstruction. [Author's course slides](https://www.cs.cmu.edu/~seitz/course/SIGG99/slides/seitz-voxel.pdf) | Backprojecting binary silhouettes and intersecting their volumes. |
| D. Kim, J. Ruttle & R. Dahyot (2013), *Bayesian 3D shape from silhouettes*. [Publisher's abstract](https://www.sciencedirect.com/science/article/pii/S1051200413001358) | A related use of shape priors. Its estimates and data differ from this project's binary game model. |
| S. Kirkpatrick, C. D. Gelatt Jr. & M. P. Vecchi (1983), *Optimization by Simulated Annealing*, Science 220, 671–680. [Paper record and abstract](https://pubmed.ncbi.nlm.nih.gov/17813860/) | Foundation for annealing as a combinatorial optimization method. The proposed temperatures and schedules require local validation. |
| S. Russell & P. Norvig, *Artificial Intelligence: A Modern Approach*, local-search chapter. [Authors' chapter](https://aima.cs.berkeley.edu/4th-ed/pdfs/newchap04.pdf) | Greedy local search, plateaus, and annealing. The main baseline here uses sampled moves and allows ties. |
| Three.js, `InstancedMesh`. [Official documentation](https://threejs.org/docs/pages/InstancedMesh.html) | Renderer choice for many cubes sharing geometry and material. The latency target is a project decision. |
| United Nations, Sustainable Development Goals. [Goal 9](https://sdgs.un.org/goals/goal9) · [Goal 4](https://sdgs.un.org/goals/goal4) | Official target language used to bound the research and educational relevance. |

## 9. Implementation and handoff checklist

### Playable prototype

- [ ] Freeze grid axes, bay coordinates, ink semantics, cube budget, tolerance, and stance height in the first room definition.
- [ ] Project one asymmetric voxel and the staircase witness correctly in all three panes.
- [ ] Paint, erase, undo, and switch views without changing the intended world axes.
- [ ] Render the raw hull, show discrepancies, and permit inspection before committing.
- [ ] Implement the shared scorer, valid-candidate archive, seeded proposal sampler, hill climbing, and annealing.
- [ ] Verify lantern counts with exhaustive enumeration and span scores with the full scorer.
- [ ] Distinguish a provable exact-mask contradiction, a budget overrun, and a bounded search failure in the UI.
- [ ] Commit the displayed cells, climb the stairway, reopen the sketchbook, and replay from a fresh load.
- [ ] On the demo machine, test cancellation, stale results, keyboard controls, and measured time to a stable preview.

### Research-ready handoff

- [ ] Document the independent solver input and output with one clean fixture and one damaged fixture.
- [ ] Export final occupancy, raw metric components, feasibility reasons, timings, and paired seeds.
- [ ] Verify the held-out base shapes are distinct from development and tutorial shapes, including any transformed siblings.
- [ ] Freeze the generator, scoring weights, cooling, budgets, metrics, runtime environment, and comparison protocol.
- [ ] Run raw hull, hill climbing, and simulated annealing on identical inputs. Include the deterministic hull's actual cost.
- [ ] Replay a saved success and a failure. Recompute reported metrics from the serialized occupancies.
- [ ] Summarize per-shape paired effects and show disagreement, material, connectivity, runtime, and 3D ambiguity together.
- [ ] Prepare a short live demonstration: climb the clean staircase, turn the six-stone lantern, then reveal the conflicting top cell in the span.
- [ ] Deliver the playable build, headless invocation, immutable manifest, raw outputs, analysis, and a methods-and-limitations section. Label any unrun extension as future work.

The first production decision comes after the staircase works on screen: can a new player predict what changing a silhouette will do, revise it, and use the result? The second comes from the held-out comparison: on which inputs, at what compute cost, did annealing produce a buildable interpretation more often than hill climbing or the raw hull? Those two answers determine how far to take the game and what the paper can claim.
