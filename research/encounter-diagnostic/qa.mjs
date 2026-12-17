import {sets} from '../shield-audit/base.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const base='research/encounter-diagnostic/';
function check(name){
 let z={total:0,before:0,entry:0,seed:0,trace:0,noOpening:0,complete:0,budget:0,depth:0},details=[];
 for(let id=0;id<1667;id++){
 const file=base+name+'/'+id+'.json';if(!fs.existsSync(file))continue;
 const {rows,seed,focus}=JSON.parse(fs.readFileSync(file)),a=sets[id].variant;
 assert.equal(a.seed,seed);assert.equal(a.focus,focus);
 if(rows.length===6&&JSON.stringify(rows[4].b)===JSON.stringify(rows[5].b))z.depth++;
 for(let r of rows){z.total++;if(r.before===a.rows[0].before)z.before++;if(r.entry===a.rows[0].entry)z.entry++;else details.push(id);
 if(r.sharedSeed===rows[0].sharedSeed&&Number.isFinite(r.sharedSeed))z.seed++;
 if(r.b?.length>0&&JSON.stringify(r.b.map(x=>x[0]).sort())===JSON.stringify(r.openingRoster)&&r.openingSpend===r.birthCost)z.trace++;
 if(!r.openingRoster?.length)z.noOpening++;if(r.complete)z.complete++;if(r.coreBudget===rows[0].coreBudget)z.budget++}
 }
 console.log(name,z,'mismatch',details.slice(0,5));
}
check('bait');check('crossfire');
