# HIGH GROUND — Game and Research Project

## 1. Project overview

I want to develop **High Ground**, a small-scale strategy and simulation game that uses a Genetic Algorithm (GA) to discover flood vulnerabilities in player-designed settlements.

This project will serve as both a playable game and a computer science research project. I want the gameplay to be genuinely enjoyable while ensuring that the underlying algorithm addresses a meaningful optimization problem with potential applications outside the game.

The concept takes inspiration from the emergent simulation of WorldBox, the strategic decision-making of Plague Inc., and the satisfaction of building and managing settlements in city-building games.

The central premise is simple:

**You build a settlement. The algorithm finds its weakness.**

The player is given a landscape, a limited construction budget, and a settlement to protect. Once the player finishes preparing their defenses, a Genetic Algorithm searches for a plausible rainfall scenario that causes the greatest damage within predefined environmental constraints.

The player then watches the discovered storm unfold, identifies weaknesses, and attempts to improve their settlement.

I have approximately one month of intermittent development time with AI assistance. Keep the project relatively simple, computationally manageable, and realistically achievable.

For now, I want a comprehensive implementation and research plan. Do not begin coding yet.

---

## 2. Research direction

### Proposed research title

**Genetic Algorithm-Based Flood Vulnerability Assessment in a Grid-Based Urban Settlement Simulation**

### Primary research question

How effectively can a Genetic Algorithm identify high-impact rainfall scenarios in simulated settlements compared with conventional random scenario generation?

### Secondary research questions

- Can a Genetic Algorithm discover vulnerabilities that remain undetected under uniform rainfall?
- How many simulation evaluations are required to discover a highly damaging rainfall scenario?
- How does settlement design influence its vulnerability to different rainfall distributions?
- Can settlements redesigned after algorithmic stress testing withstand a wider range of rainfall scenarios?

The main research contribution should revolve around the effectiveness of the algorithm in discovering vulnerabilities.

The game provides an interactive environment for applying, visualizing, and experimenting with that algorithm.

Investigate existing academic literature on evolutionary optimization, environmental stress testing, flood vulnerability assessment, and worst-case scenario generation before finalizing the research methodology.

Identify a defensible research gap without manufacturing claims of novelty.

---

## 3. Practical purpose

The underlying idea is to develop a simplified computational tool capable of answering the following question:

> Given a particular settlement layout and a limited amount of rainfall, what plausible distribution of that rainfall would expose the settlement's greatest weaknesses?

Testing a settlement under a single uniformly distributed storm may overlook vulnerabilities caused by variations in rainfall location, concentration, and movement.

Manually testing every possible rainfall configuration would become increasingly difficult as the number of variables increases.

The Genetic Algorithm should automate this exploration by searching through possible rainfall configurations and identifying particularly damaging scenarios.

Potential independent applications include:

- Preliminary flood vulnerability screening
- Infrastructure layout stress testing
- Disaster preparedness simulations
- Comparative assessment of alternative settlement designs
- Educational demonstrations of urban flood resilience

The underlying algorithm and simulation should be sufficiently functional to operate independently of the game's graphical interface.

I want the project to have a legitimate computational application, even if its initial implementation is limited to synthetic environments.

The project relates to the following Sustainable Development Goals:

- **SDG 11 — Sustainable Cities and Communities**
- **SDG 13 — Climate Action**

---

## 4. Core gameplay

The player is responsible for developing and protecting a small settlement against flooding.

The game should follow a straightforward gameplay loop:

1. Select or generate a landscape.
2. Establish a settlement.
3. Allocate a limited infrastructure budget.
4. Construct flood protection measures.
5. Initiate algorithmic stress testing.
6. Watch the most damaging discovered storm unfold.
7. Review the damage and identify vulnerable areas.
8. Redesign the settlement's defenses.
9. Challenge the algorithm again.

The satisfaction should come from experimentation, discovery, and adaptation.

Players should be able to develop an intuitive understanding of how terrain, water movement, urban development, and infrastructure interact.

The algorithm should feel like an intelligent environmental challenger that discovers situations the player had overlooked.

---

## 5. The environment

The game takes place on a relatively small, top-down, tile-based environment.

An initial map size of approximately **30 × 30 or 40 × 40 tiles** should be considered, subject to computational performance.

Each tile represents a physical area of land with properties such as:

- Elevation
- Surface type
- Water depth
- Water absorption capacity
- Infrastructure occupancy
- Building occupancy

Consider assigning consistent physical units to the simulation, including meters for elevation, millimeters for rainfall, and seconds or minutes for simulation time.

This should make simulation parameters interpretable and reduce reliance on arbitrary game values.

### Terrain types

| Terrain | Function |
|---|---|
| Grassland | Absorbs a portion of rainfall |
| Elevated land | Influences the direction of water movement |
| Lowland | Naturally susceptible to water accumulation |
| River | Represents an existing waterway |
| Developed land | Reduces natural water absorption |

Begin with a small collection of predefined landscapes.

Possible maps include:

- A riverside settlement
- A settlement surrounded by elevated terrain
- A relatively flat urban settlement
- A settlement located along a natural slope

Maps should be reproducible and reusable for research experiments.

Procedural terrain generation can be considered a secondary feature if development time permits.

---

## 6. Settlement construction

The player should have a limited construction budget and a required number of buildings to accommodate.

For simplicity, buildings can initially consist of houses representing individual structures with an assigned economic value.

Avoid complex economic systems, individual residents, transportation systems, and resource production mechanics.

Once the settlement layout is finalized, building locations should be locked during the flood protection phase.

This prevents players from simply removing vulnerable buildings to improve their score.

The game should also provide predefined settlements for standardized experiments.

### Flood protection infrastructure

Limit the initial infrastructure options to three types.

| Infrastructure | Purpose | Limitation |
|---|---|---|
| Flood barriers | Restrict or redirect water movement | Can be overtopped |
| Drainage systems | Remove accumulated surface water | Limited discharge capacity |
| Retention ponds | Temporarily collect excess water | Limited storage capacity |

Each infrastructure type should have a corresponding construction cost.

Players must decide whether to concentrate their budget on protecting vulnerable areas or distribute their defenses across the settlement.

Infrastructure should have meaningful limitations and interact naturally with the water simulation.

For example, a flood barrier may successfully prevent water from entering one area while causing water to accumulate elsewhere.

These consequences should emerge from the simulation rules.

---

## 7. Flood simulation and realism

This is one of the most important parts of the project.

I want the flood simulation to be **relatively realistic, internally consistent, and scientifically defensible**, while remaining simple enough to implement within the development period.

Research appropriate simplified flood modeling techniques, particularly:

- Cellular automata-based flood models
- Grid-based surface runoff models
- Simplified water balance models
- Elevation-based water redistribution
- Simplified infiltration and drainage models

Determine which approach provides the best balance between computational efficiency, implementation difficulty, visual quality, and physical credibility.

### Essential physical behavior

The simulation should account for:

- Water movement based on terrain elevation and accumulated water levels.
- Rainfall adding water to the environment over time.
- Water flowing toward lower water-surface elevations.
- Water accumulating in depressions.
- Different surfaces absorbing water at different rates.
- Flood barriers restricting flow until the water reaches its height.
- Drainage systems removing water at limited rates.
- Retention ponds reaching their maximum storage capacity.
- Buildings experiencing greater damage when exposed to deeper or longer flooding.

Water should be conserved throughout the simulation, accounting for rainfall, infiltration, drainage, storage, and water leaving the map.

Water should never disappear, appear, or move without an identifiable reason.

### Model validation

Establish simple validation experiments before implementing the Genetic Algorithm.

For example:

- Water placed on a slope should flow downhill.
- Water entering a depression should accumulate.
- A barrier should restrict flow until the water reaches its height.
- A drainage system should remove water according to its defined capacity.
- Identical rainfall conditions and starting environments should produce reproducible results.
- The total water balance should remain within a defined numerical tolerance.

Where possible, use published research or established hydrological models to justify simulation assumptions and parameter ranges.

The simulation should be capable of supporting meaningful comparative experiments. Clearly establish its limitations as a simplified model and determine what further validation would be necessary before applying it to actual engineering decisions.

---

## 8. Genetic Algorithm — The primary research component

The Genetic Algorithm is responsible for discovering rainfall scenarios that expose weaknesses in a settlement.

It operates after the player completes construction and initiates a challenge.

The algorithm receives the following inputs:

- Terrain elevation
- Settlement layout
- Infrastructure placement
- Surface characteristics
- Building locations and values
- Environmental constraints
- Available rainfall budget

Each individual in the population represents a complete candidate rainfall scenario.

### Possible chromosome representation

A storm could be represented through a small collection of numerical parameters.

| Gene | Description |
|---|---|
| Starting X coordinate | Horizontal starting location of rainfall |
| Starting Y coordinate | Vertical starting location of rainfall |
| Rainfall radius | Area covered by rainfall |
| Movement direction | Direction in which rainfall travels |
| Movement speed | Rate at which the rainfall area moves |
| Peak intensity timing | When rainfall reaches its strongest point |
| Rainfall distribution | How rainfall is concentrated within the affected area |

These are preliminary suggestions. Evaluate which parameters are necessary, physically defensible, and sufficiently complex to justify using a Genetic Algorithm.

Avoid unnecessarily high-dimensional representations.

### Environmental constraints

The algorithm must operate within realistic and consistent limitations.

All competing storms should have:

- The same total rainfall volume delivered to the simulated map.
- The same overall simulation duration.
- Physically reasonable rainfall intensity limits.
- Reasonable storm movement speeds.
- A minimum spatial coverage.
- Consistent environmental starting conditions.

A storm should be unable to outperform another simply because it produces more water.

Avoid unrealistic scenarios such as concentrating an entire storm's rainfall on a single house or instantly moving rainfall between unrelated locations.

Research whether spatial rainfall variation is meaningful at the proposed map scale. If the landscape is too small for realistic moving rainfall patterns, consider adjusting the physical scale of the map or optimizing alternative environmental variables, such as rainfall timing and upstream inflow.

The algorithm must discover vulnerabilities through plausible environmental variation.

### Fitness function

Each candidate storm is evaluated by running the flood simulation without graphical rendering.

The primary fitness objective is to maximize the resulting flood damage under the established constraints.

Consider measurable factors such as:

- Total building damage
- Number of buildings affected
- Flood depth at building locations
- Duration of flooding
- Percentage of settlement affected

Determine whether a single damage-based objective or a carefully justified combination of metrics would provide the most scientifically defensible result.

Avoid arbitrary scoring systems that reward visually dramatic flooding without corresponding consequences for the settlement.

### Evolutionary process

The Genetic Algorithm should follow a conventional evolutionary process:

1. Generate an initial population of valid rainfall scenarios.
2. Simulate each scenario.
3. Evaluate the resulting damage.
4. Select higher-performing scenarios.
5. Combine their characteristics through crossover.
6. Introduce mutations to explore new possibilities.
7. Repeat until the computational budget or termination condition is reached.
8. Return the most damaging valid scenario discovered.

The algorithm should record its best fitness across generations so that its improvement can be analyzed.

---

## 9. Player experience during optimization

The player should not have to watch hundreds of individual flood simulations.

Once the player selects **Challenge Settlement**, the algorithm should perform accelerated simulations in the background.

The game can display:

- Current generation
- Number of scenarios evaluated
- Highest damage discovered
- Optimization progress
- A small fitness progression graph

Once the search is complete, the game should replay the most damaging scenario discovered at a visually understandable speed.

The player should be able to:

- Pause the simulation.
- Accelerate or slow down time.
- Inspect individual buildings.
- Examine water depth.
- View the rainfall distribution.
- Replay the same storm.
- Return to construction mode and modify their defenses.

The ideal experience is that the player presses a single button and discovers a vulnerability they had never considered.

---

## 10. Example gameplay scenario

Imagine the player constructs a small riverside settlement and spends most of their budget building barriers along the river.

Under ordinary rainfall, the settlement performs well.

The player then initiates the Genetic Algorithm.

After evaluating numerous rainfall scenarios, the algorithm discovers a particular combination of rainfall timing and distribution that causes runoff from elevated terrain to accumulate behind the player's barriers.

The barriers successfully protect the settlement from incoming river water but prevent accumulated surface water from escaping.

The player watches the settlement flood from within.

During the next attempt, the player removes several unnecessary barriers, constructs a retention pond, and installs drainage infrastructure.

They replay the previously discovered storm and experience significantly less damage.

However, when they challenge the algorithm again, it may discover another weakness.

This is the type of emergent gameplay I want. These outcomes must be consequences of the underlying simulation rather than predetermined events.

---

## 11. Research methodology

The project should include an experimental environment that can run independently of the interactive game.

The experiment should compare the Genetic Algorithm against simpler approaches.

| Method | Description |
|---|---|
| Uniform rainfall | Rainfall is distributed evenly across the environment |
| Random search | Randomly generates valid rainfall scenarios |
| Genetic Algorithm | Evolves rainfall scenarios based on the damage they produce |

Consider including a simple hill-climbing algorithm as an additional baseline if feasible.

The Genetic Algorithm and other search algorithms must receive identical simulation evaluation budgets to ensure a fair comparison.

### Independent variables

- Search algorithm
- Terrain configuration
- Settlement layout
- Infrastructure budget
- Rainfall conditions
- Computational evaluation budget

### Dependent variables

- Maximum damage discovered
- Average best damage across repeated experiments
- Number of affected buildings
- Computational runtime
- Convergence rate
- Consistency across repeated runs

### Experimental requirements

- Reproducible random seeds
- Identical starting conditions
- Multiple independent runs
- Separate testing across different landscapes
- Automated data collection
- CSV export
- Fitness progression recording
- Statistical comparison of results

The research should establish whether evolutionary search provides a measurable advantage over simpler scenario-generation methods.

It should also distinguish between finding a highly damaging scenario and proving that a scenario is the absolute worst possible outcome.

---

## 12. Independent usability

The flood simulation and Genetic Algorithm should be designed as independent computational components that can run without the game interface.

Ideally, the application should support a workflow resembling the following.

**Inputs**

- An elevation grid
- A settlement layout
- Infrastructure locations
- Environmental parameters
- Rainfall constraints

**Outputs**

- The most damaging rainfall scenario discovered
- A flood depth map
- A building damage map
- Vulnerable locations
- Optimization statistics
- Comparative performance reports

Consider supporting simple JSON or CSV-based inputs so that custom landscapes and settlement configurations can be supplied externally.

This would allow the underlying system to function as a reusable experimental flood vulnerability assessment tool.

The computational engine should remain useful even if the graphical game is removed entirely.

---

## 13. Visual and artistic direction

I want a polished, minimalist, top-down simulation with a charming pixel-art or stylized 2D aesthetic.

The environment should feel like a small living diorama.

Prioritize:

- Recognizable houses and infrastructure
- Clearly distinguishable elevation levels
- Natural-looking terrain
- Gradually spreading water
- Different shades of blue representing water depth
- Animated rainfall
- Buildings visually responding to flood damage
- Simple construction controls
- A clean and unobtrusive interface
- An informative post-disaster summary

The most visually satisfying part of the game should be watching water spread across the environment and interact with the settlement.

Avoid overly complicated interfaces, excessive dashboards, and unnecessary decorative elements.

---

## 14. Scope and development constraints

The project must remain achievable within approximately one month of intermittent development.

### Essential features

- Small grid-based environment
- Predefined terrain maps
- Basic building placement
- Limited infrastructure budget
- Simplified flood simulation
- Genetic Algorithm
- Accelerated background simulations
- Storm replay
- Damage assessment
- Random search comparison
- Experimental data export

### Optional features

- Procedural map generation
- Custom terrain editor
- Additional infrastructure types
- Before-and-after comparisons
- Historical storm replay
- Multiple difficulty levels
- Simple sound effects
- Simulated Annealing for automatically improving defensive layouts

### Out of scope

- Individual citizen AI
- Complex economic simulation
- Multiplayer
- Full-scale city management
- Advanced weather forecasting
- Multiple disaster types
- Real-time geographic data integration
- Professional hydrodynamic engineering software
- Complex 3D rendering
- Machine learning models requiring training datasets

If necessary, reduce the initial map size, number of infrastructure types, and environmental parameters to ensure that the essential features are completed.

---

## 15. What I want you to do

Act as a senior software engineer, game designer, and computer science research adviser.

Before producing an implementation plan, critically evaluate the concept.

Address the following:

1. **Research feasibility:** Is the proposed optimization problem sufficiently meaningful to justify a Genetic Algorithm?
2. **Literature review:** What existing studies, computational models, and research methodologies can support this project?
3. **Research gap:** What specific contribution could this project reasonably make?
4. **Scientific credibility:** How can the flood simulation remain relatively realistic without becoming excessively complicated?
5. **Algorithm design:** What chromosome representation, fitness function, selection method, crossover mechanism, mutation mechanism, and termination conditions are appropriate?
6. **Computational performance:** How can hundreds or thousands of flood simulations be evaluated within reasonable waiting times?
7. **Game design:** How can the core gameplay loop remain engaging with a limited number of mechanics?
8. **Software architecture:** How should the graphical interface, simulation engine, optimization algorithm, and experimental environment interact?
9. **Technology stack:** Which technologies would provide the best balance between development speed, computational performance, visual quality, and maintainability?
10. **Implementation roadmap:** How should the project be divided into achievable milestones within one month?
11. **Validation:** How can we establish that the algorithm discovers meaningful vulnerabilities rather than exploiting numerical errors or unrealistic simulation behavior?
12. **Scope reduction:** Which features should be simplified or removed if the project proves too ambitious?

Research relevant literature and existing open-source implementations where appropriate. Cite credible sources, verify their relevance, and distinguish established scientific methods from proposed simplifications.

You are encouraged to challenge my assumptions and recommend better alternatives when justified. Do not blindly agree with the proposed mechanics.

In particular, evaluate whether the Genetic Algorithm could exploit physically unrealistic storm configurations or whether simpler search methods could achieve comparable results. The research should remain academically valuable even if the Genetic Algorithm does not outperform every baseline.

**My priorities, in order, are:**

1. A legitimate and defensible computer science research problem.
2. A relatively realistic and internally consistent simulation.
3. A genuinely useful optimization algorithm with independent applications.
4. A satisfying and replayable gameplay experience.
5. A polished but manageable visual presentation.
6. Completion within the available development period.

Produce a detailed plan first. Include your recommended minimum viable product, major technical risks, research methodology, proposed architecture, and development timeline.

**Do not begin writing implementation code until I have reviewed and approved the plan.**
