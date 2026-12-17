import test from 'node:test';
import assert from 'node:assert/strict';
import {coordinatedReserve} from '../src/crawler/coordinatedReserve.ts';
import {trialOptions,COORDINATED_TRIAL_CONTENT} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {recordStrip,replayStrip,COORDINATED_CONTENT,PACE_CONTENT} from '../src/crawler/stripReplay.ts';
import {makeSearch,policy} from '../scripts/counter-benchmark-core.mjs';

test('game selection matches locked V8 with fragmented reserves, ties, moving forecasts and vetoes',()=>{
  for(const roster of [['mudskipper','swarmling','mudskipper','barbel'],['harrier','caster'],['barbel','caster','harrier']]){
    const start=roster.map(kind=>({kind,affix:null}));
    const request={start,player:{x:0,y:0},maxBodies:5,place(spawns,roles,accept){
      for(const x of [200,240]){
        const pads=spawns.map((_,i)=>({x:i===roles.lead?x:-x,y:i*30}));
        if(accept(pads))return pads;
      }
    }};
    for(const forecast of [undefined,(_s,r,p)=>p[r.lead].x===240]){
      const search=makeSearch(request,forecast,true);
      for(const signals of [{},{close:.239},{close:.24},{sustain:.55},{sustain:.5,close:.5},{close:.9,sustain:.2}]){
        const reference=search(signals).selected;
        if(reference)delete reference.forecastStable;
        assert.deepEqual(coordinatedReserve({...request,detection:{signals}},forecast),reference);
        assert.equal(coordinatedReserve({...request,detection:{signals,pressure:{high:true}}},forecast),undefined);
      }
    }
  }
});

test('fresh and previous normal Descent replay only with their own reserve rules',()=>{
  for(const fresh of [false,true]){
    const c=createStripController(1001,undefined,undefined,{
      weapon:'reed',tide:false,living:true,gated:true,mods:true,memory:null,liveReinforcement:true,
      closeControlEvidence:true,tacticControlEvidence:true,reinforcementMoves:true,reinforcementFormations:true,
      reinforcementFallbacks:true,dominanceBudget:true,singleReinforcement:true,tacticalSquads:true,
      specialistSquads:true,teammateCover:true,keeperPace:true,keeperEscape:true,keeperAreas:true,
      keeperToll:true,pressurePacing:true,executionPlan:true,rosterSafety:true,nativeRoles:true,
      plantedScreen:true,...(fresh?{reserveCoordination:true}:{})});
    try{
      c.step({});
      const replay=recordStrip(c);
      assert.equal(replay.contentVersion,fresh?COORDINATED_CONTENT:PACE_CONTENT);
      replayStrip(JSON.parse(JSON.stringify(replay)));
      assert.throws(()=>replayStrip({...replay,contentVersion:fresh?PACE_CONTENT:COORDINATED_CONTENT}),/coordinated/);
    }finally{c.dispose();}
  }
});

test('Trial 9 versions both recordings, changes only adaptive play, and rejects relabeling',()=>{
  for(const arm of ['adaptive','depth']){
    const options=v=>({...trialOptions(arm,{ordinaryLimit:8},1001,v),weapon:'reed'});
    const old=options(8),fresh=options(9);
    assert.deepEqual(fresh,{...old,coordinatedTrial:true,...(arm==='adaptive'?{reserveCoordination:true}:{})});
    const c=createStripController(1001,undefined,undefined,fresh);
    try{
      c.step({});
      const replay=recordStrip(c);
      assert.equal(replay.contentVersion,COORDINATED_TRIAL_CONTENT);
      replayStrip(JSON.parse(JSON.stringify(replay)));
      assert.throws(()=>replayStrip({...replay,options:old}),/coordinated/);
      assert.throws(()=>replayStrip({...replay,options:{...fresh,reserveCoordination:arm==='depth'}}),/coordinated/);
    }finally{c.dispose();}
  }
});

test('Trial 9 full planning reaches a coordinated reserve with no offline selector',()=>{
  const seed=1001;
  const c=createStripController(seed,undefined,undefined,{...trialOptions('adaptive',{ordinaryLimit:8},seed,9),weapon:'reed'});
  const {run}=c, drive=policy('sustain-stay');
  try{
    for(let i=0;i<3500&&!run.finished&&run.game.status!=='dead';i++){
      c.step(drive.input(run));
      const action=run.game.enemies.find(e=>e.reinforcementMove?.reserveCoordinationV8);
      if(action){
        assert.equal(action.reinforcementMove.reserveCoordinationV6,true);
        const decision=run.researchReinforcement.records.at(-1);
        assert.equal(decision.squad.family,'crossfire');
        assert.equal(decision.binding.status,'bound');
        assert.equal(decision.formationFallback,undefined);
        if(c.replayAvailable)replayStrip(JSON.parse(JSON.stringify(recordStrip(c))));
        return;
      }
    }
    assert.fail(JSON.stringify(run.researchReinforcement.records.map(r=>[r.chunk,r.reason,r.squad?.family,r.squad?.fallback])));
  }finally{c.dispose();}
});
