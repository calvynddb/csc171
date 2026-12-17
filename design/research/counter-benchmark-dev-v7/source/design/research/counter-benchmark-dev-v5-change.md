# Development benchmark revision 5

Revision 4 recovered no additional verified responses. The Crossfire trace for seed 1002, close-to-sustain, shows Harrier reach its angle at tick 6781 (205 pixels with sight), then remain in place until expiry at 6817 (286 pixels with sight, outside its 280-pixel attack range). Its Caster partner released at 6802. In sustain-stay on that seed Harrier lost sight during the same kind of wait.

Enable the existing native Harrier lane-reacquisition behavior in both offline arms. When its original move window remains open and the firing lane is unavailable, allow ordinary movement and pathfinding. Keep the existing hard role timeout, native attack range, line-of-sight requirements, warning and pressure slots. Do not delay either partner to synchronize a result or take away the player's option to deny the combination. Keep revision 4 Bait behavior.

Controlled loss-of-lane tests distinguish actual movement from standing still in both arms. The locked matrix, policies, fit and independently verified execution rules, stopping rules and engineering criteria are unchanged. No default or formal game mode installs this hook.
