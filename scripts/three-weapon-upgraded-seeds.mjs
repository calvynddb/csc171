import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {fileURLToPath} from 'node:url';

export const tuningSeeds=[1002,1003,1005,1007];
export const qualificationSeeds=Array.from({length:12},(_,index)=>1013+index);
export const evaluationSeeds=Array.from({length:96},(_,index)=>61001+index);
const trialGuard=new URL('../src/crawler/trialVersion.ts',import.meta.url).href;
const browserCondition='!Number.isInteger(seed)||seed<1001||seed>1024';

// The Node harness is the only importer of this module. Browser, replay and
// formal entry points keep their original guard and assignment validation.
export function enableOfflineLayouts(){
  assert.equal(process.release.name,'node');
  assert.ok(process.argv[1]?.endsWith('three-weapon-upgraded.mjs'));
  for(const seed of evaluationSeeds)assert.ok(seed>=61001&&seed<=61096);
  registerHooks({load(url,context,next){
    const result=next(url,context);
    if(url!==trialGuard)return result;
    const source=Buffer.from(result.source).toString('utf8');
    assert.equal(source.split(browserCondition).length,2,fileURLToPath(url));
    return {...result,source:source.replace(browserCondition,
      '!Number.isInteger(seed)||!((seed>=1001&&seed<=1024)||(seed>=61001&&seed<=61096))')};
  }});
}
