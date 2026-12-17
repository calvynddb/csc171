import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const dir=process.argv[2];
const read=name=>readFileSync(dir+'/'+name+'.json');
const {matrix,version}=JSON.parse(read('manifest'));
const {rawHashes}=JSON.parse(read('verification'));
const output={version};
const roster=kinds=>[...kinds].sort().join(',');
for(const {seed,persona} of matrix){
  const name=seed+'-'+persona,raw=read(name);
  assert.equal(createHash('sha256').update(raw).digest('hex'),rawHashes[name]);
  for(const row of JSON.parse(raw).rows){
    const totals=output[row.arm]??={runs:0,any:0,anyFitting:0,anyRetained:0,all:0,fallbacks:0,retained:0,evaluation:0,changedSpecies:0,
      eligible:0,fitting:0,fittingRetained:0,warned:0,started:0,bound:0,executed:0,byFamily:{}};
    totals.runs++;
    let any=false,matched=false,retained=false;
    const seen=new Set();
    for(const w of row.classified){
      if(w.decisionTick===undefined)continue;
      const key=w.room+'/'+w.wave;
      assert(!seen.has(key));seen.add(key);
      const rec=row.records.find(r=>r.chunk===w.room&&r.wave===w.wave);
      const chosen=rec?.squad?.family;
      assert.equal(chosen,w.selected);
      if(chosen){
        totals.all++;any=true;
        if(w.window==='evaluation')totals.evaluation++;
        if(rec.formationFallback)totals.fallbacks++;
        else {assert.equal(rec.reason,'squad-response');totals.retained++;retained=true;}
        if(!rec.formationFallback&&roster(rec.baseline)!==roster(rec.chosen))totals.changedSpecies++;
      }
      if(!w.eligible)continue;
      const group=totals.byFamily[w.family]??={eligible:0,fitting:0,executed:0};
      totals.eligible++;group.eligible++;
      if(chosen===w.family){
        totals.fitting++;group.fitting++;matched=true;
        if(!rec.formationFallback)totals.fittingRetained++;
        if(!rec.formationFallback&&Number.isFinite(w.warningTick))totals.warned++;
        if(!rec.formationFallback&&Number.isFinite(w.spawnTick))totals.started++;
        if(w.binding==='bound')totals.bound++;
      }
      if(w.event?.family===w.family&&w.event.status==='verified'){
        totals.executed++;group.executed++;
      }
    }
    totals.anyRetained+=+retained;totals.any+=+any;totals.anyFitting+=+matched;
  }
}
console.log(JSON.stringify(output,null,2));
