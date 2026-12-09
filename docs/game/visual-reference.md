# Below the Bell: visual reference

These captures show the current free-play presentation from the strip-36 live working tree based on commit `c203133`. They are game documentation, not screenshots from participant sessions or evidence for the archived algorithm comparison.

## Descent and equipment

![The Descent with six weapon racks and a Bamboo Dart Pipe prompt](images/descent.png)

The equipment prompt appears when the player approaches a rack. The health display sits along the bottom, leaving the center of play unobstructed. This capture was taken during ordinary free play without a developer shortcut.

## Combat telegraph

![A Mudskipper aiming a charge lane while its narrow wind-up meter fills](images/combat.png)

The ground lane shows the footprint swept by the attack. The narrow meter below the Mudskipper shows normalized wind-up progress. The capture used a developer positioning shortcut to reach the first combat room; its warning and attacks followed the normal simulation.

## Adaptation notice

![The game reports a Mudskipper ambush while the next room assembles](images/adaptation.png)

The notice names a change in the committed room. The capture setup used developer room traversal and clear controls and set the recorded room count high enough to make the cue eligible. The usual game code then chose the counter and displayed “A Mudskipper is waiting in ambush.” The message shows what the interface communicates, not whether the counter increased challenge or improved fairness.

## Sewer Forge

![First Sewer Forge visit presenting four offers across the Tackline and Running Reservoir paths](images/system.png)

The player picks two offers at the first Forge visit and can mix paths. Later visits build toward a weapon form. The capture shows the real interaction reached through a developer progression shortcut.

See also: [player guide](README.md), [game systems](systems.md), and [study and reproduction](research-reproduction.md).
