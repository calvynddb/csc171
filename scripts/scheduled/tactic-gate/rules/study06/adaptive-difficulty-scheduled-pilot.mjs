import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const runner = 'scripts/scheduled/tactic-gate/rules/adaptive-difficulty-scheduled-pilot.mjs';
registerHooks({load(url, context, next) {
  const out = next(url, context);
  if (!url.endsWith('/' + runner)) return out;
  let source = Buffer.from(out.source).toString().replaceAll('\r', '');
  const edit = (from, to) => {
    assert.equal(source.split(from).length, 2, from);
    source = source.replace(from, to);
  };
  edit('const files=[process.argv[1],', 'const files=[' + JSON.stringify(runner) + ',');
  edit('const inputs=[];let prior;', 'const inputs=[], poses=[];let prior;');
  edit('scene.room===focus?driver(run,scene):drive(run,scene)', `this.entry && step-this.entryStep<180 ? {
    input:{moveX:step-this.entryStep<90?-1:1,moveY:-1,aimX:this.entry.x,aimY:this.entry.y-350,fire:true}
  } : scene.room===focus?driver(run,scene):drive(run,scene)`);
  edit('    inputs.push(structuredClone(result.input));', '    if(this.entry && step-this.entryStep<180) poses.push([p.x,p.y]); inputs.push(structuredClone(result.input));');
  edit('return {row,inputs};','return {row,inputs,poses};');
  return {...out,source:source.slice(0,source.indexOf('const [mode,arg]'))+'\nexport {experiment};'};
}});

const {experiment}=await import('../adaptive-difficulty-scheduled-pilot.mjs');
for(const weapon of ['reed','fan','echo']){
  const plays=[['hill','matching'],['hill','stale'],['rule','matching'],['rule','stale'],['depth','blind']].map(
    ([algorithm,condition])=>experiment(1011,weapon,'close',algorithm,condition));
  const reference=plays[0];
  for(const {row,poses,inputs} of plays){
    for(const field of ['request','entry','prefix','entryStep'])assert.deepEqual(row[field],reference.row[field]);
    assert.deepEqual(inputs.slice(row.entryStep,row.entryStep+180), reference.inputs.slice(row.entryStep,row.entryStep+180));
    const divergence=poses.findIndex(([x,y],index)=>x!==reference.poses[index][0]||y!==reference.poses[index][1]);
    console.log(JSON.stringify({weapon,arm:row.algorithm,condition:row.condition,openingCost:row.room.waves[0].spent,
      terrain:row.room.terrain, ticks:poses.length, divergence, actual:poses[divergence], reference:reference.poses[divergence]}));
  }
}

