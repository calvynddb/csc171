// Research process only. Keep native pressure, timing, movement and admission checks.
export function scheduledEdits(edits,h){
  edits['planner.ts'].push(
    ['  const cover=1,ground=layout(shell,cover);', `  if(${h}?.scheduled)shell=PREFERRED[req.build.weapon];
  const cover=1,ground=layout(shell,cover);`],
    ['    } else if (move===0 || move===1) {',`    } else if (move===0 || move===1) {
      if(${h}?.scheduled)return current;`],
  );
  edits['stripPlanning.ts'].push(
    ['const fixed = side ? fortify(base,side,req.build) : base;',`const fixed = side && !${h}?.scheduled ? fortify(base,side,req.build) : base;`],
    ['const nativeLayout = search || liveTheme ?',`const nativeLayout = ${h}?.scheduled ? {...layoutInput,traps:undefined,quirk:undefined} : search || liveTheme ?`],
    ['const h=roomier ? Math.min',`const h=${h}?.scheduled ? HEIGHT : roomier ? Math.min`],
    ['if (sharedDevTerrain||stripFightDepth(index)<=3)',`if (${h}?.scheduled||sharedDevTerrain||stripFightDepth(index)<=3)`],
  );
  edits['strip.ts'].push(
    ['    const tactical=single',`    const scheduled=${h}?.scheduled===true;
    const tactical=!scheduled&&single`],
    ["if(run.options.decisionTrace&&research&&decision&&arm==='adaptive')traceLateEvidence", "if(!scheduled&&run.options.decisionTrace&&research&&decision&&arm==='adaptive')traceLateEvidence"],
    ["const fallback=arm==='adaptive'&&","const fallback=!scheduled&&arm==='adaptive'&&"],
    ['      decision=decideReinforcement(arm,',`      decision=scheduled?decideReinforcement('depth',home,plan,index,game.player.build,{...detection,habit:null,signals:undefined})
        :decideReinforcement(arm,`],
    ['      if(search){\n        decision.announcedTick=game.tick',`      if(scheduled)decision.arm=arm;
      if(search){
        decision.announcedTick=game.tick`],
    ['    const enemy = spawnEnemy(game,spawn,position,home);',`    const enemy = spawnEnemy(game,spawn,position,home);
    ${h}?.admission?.({room:home,wave:index,tick:game.tick,slot:next,spawn,planned:wave.spawns[next],
      position,authored,enemyId:enemy.id,formation:!!research?.formationSpawns,role:research?.squad?.family,
      trigger:wave.trigger,announce:research?.announcedTick,eligibleAfter:research?.admitAfterTick});`],
  );
}
