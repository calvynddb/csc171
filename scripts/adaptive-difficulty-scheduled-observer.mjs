import assert from 'node:assert/strict';

export function scheduledRecorder(hash){
  const commits=new Map(),active=new Map(),admissions=[],evaluated=[];
  const geometry=plan=>hash([plan.h??null,plan.walls,plan.traps??[],plan.quirk??null]);
  // Search geometry is represented by shell and cover. Stage and runtime walls are audited separately.
  const searchGeometry=stretch=>stretch.rooms.map(room=>[room.shell,room.cover]);
  return {
    admission(row){
      admissions.push(structuredClone(row));
    },
    search(problem,best){
      const initial=searchGeometry(problem.initial),winner=searchGeometry(best);
      assert.deepEqual(winner,initial,'Search modified fixed terrain');
      evaluated.push({revision:problem.req.revision,initial,winner});
    },
    commit({index,plan}){
      commits.set(index,geometry(plan));
    },
    before(game,chunk){
      return {chunk,live:game.live,ticks:game.live.ticks,shots:game.live.shots,
        dodges:game.live.dodges,firing:game.live.firing,dodge:game.inputLatch.dodge};
    },
    step(game,input,before,current){
      const sameLive=game.live===before.live;
      const chunk=sameLive&&before.chunk?.entered?before.chunk:current;
      if(!chunk?.entered)return;
      const terrain=geometry(chunk.plan);
      const row=active.get(chunk.index)??{index:chunk.index,terrain,top:chunk.top,entryHp:game.entryHp,
        ticks:0,fireInputTicks:0,firingTicks:0,triggers:0,dodgeAttempts:[],dodges:[],damage:0};
      assert.equal(terrain,row.terrain,'Entered terrain changed after activation');
      active.set(chunk.index,row);
      if(chunk.landmark)return;
      const delta=key=>game.live[key]-(sameLive?before[key]:0);
      if(delta('ticks')<=0)return;
      row.ticks+=delta('ticks');
      row.damage=game.live.damageTaken;
      row.lastTick=game.tick;
      row.fireInputTicks+=Number(Boolean(input.fire));
      row.firingTicks+=delta('firing');
      row.triggers+=delta('shots');
      if(input.dodge&&!before.dodge)row.dodgeAttempts.push(game.tick);
      if(delta('dodges')>0)row.dodges.push(game.tick);
    },
    finish(trace,indices){
      for(const admission of admissions){
        assert.deepEqual(admission.spawn,admission.planned,'Admitted roster differs from scheduled slot');
        assert.equal(admission.formation,false);
      }
      const rooms=trace.rooms.filter(room=>indices.includes(room.room)&&room.enteredTick!==undefined).map(room=>{
        const row=active.get(room.room);
        assert.ok(row,'Missing room action record');
        const attacks=room.waves.flatMap(wave=>wave.attacks??[]);
        const proxy=attacks.filter(attack=>attack.warningTick>=room.enteredTick&&attack.warningTick+30<=row.lastTick);
        const waves=room.waves.map(wave=>({trigger:wave.trigger,spent:wave.actualCost,births:wave.births,
          omittedAttacks:wave.omittedAttacks??0,decision:wave.decision,vetoes:wave.vetoes}));
        return {...row,entered:room.enteredTick,cleared:room.completeTick,
          warnings:attacks.length,releases:attacks.filter(attack=>attack.releaseTick!==undefined).length,
          contacts:attacks.reduce((sum,attack)=>sum+attack.contacts,0),
          linkedDodgeContacts:attacks.filter(attack=>attack.answers?.some(answer=>answer.kind==='dodge-overlap')).length,
          proxyWarnings:proxy.length,proxyOverlaps:proxy.filter(attack=>row.dodges.some(tick=>tick>=attack.warningTick&&tick<=attack.warningTick+30)).length,
          attacks,waves};
      });
      return {rooms,admissions,commits:Object.fromEntries(commits),entered:[...active.values()].map(({index,top,terrain})=>({index,top,terrain})),evaluated};
    },
  };
}
