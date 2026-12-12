import {trialOptions} from '../src/crawler/descentTrial.ts';
import {createStripController} from '../src/crawler/stripPlanning.ts';
import {driverV2} from './paired-bot-v2.mjs';
import {recordStrip,replayStrip} from '../src/crawler/stripReplay.ts';
import {stripHash} from '../src/crawler/strip.ts';
import {pairedRewardLedger} from '../src/crawler/pairedRewards.ts';
import {finishTrial,exportTrial} from '../src/crawler/descentTrial.ts';
import {startPairedStudy,pairedRewardOptions} from '../src/crawler/pairedStudy.ts';
import {readDecisionTrace} from '../src/crawler/decisionTrace.ts';
import {auditTrial} from './descent-trial.mjs';

import {mkdirSync,writeFileSync} from 'node:fs';
const out=process.argv[2],version=process.argv[3]==='--birth'?3:false;
if(process.argv[3]&&!version)throw Error('Unknown trial');
if(!out)throw Error('Supply a new output directory');
mkdirSync(out);
const expected=['c093df26','3dfe7696','80e2e288','b2acd7eb','b30e8e8c','587be76e','087902a7','dd1f6f17'];
for(const seed of [1003,1004,1005,1006]){
 let pair=startPairedStudy('DEV-01','reed',(seed-1001)*2+Number(seed%2===0));
 for(const {index,director:arm} of pair.stages){
 const rewards=pairedRewardOptions(pair);
 const c=createStripController(seed,undefined,undefined,{...trialOptions(arm,rewards,seed,version),weapon:'reed'});
 const r=c.run,g=r.game,drive=driverV2('reed','sustain');
 let n=0;
 while(n<45000&&g.tick<43200&&!r.finished&&g.status!=='dead'){c.step(drive(r));n++;}
 const {ordinaryClears,entries}=r.pairedRewards;
 if(n>=45000&&!r.finished&&g.status!=='dead'&&g.tick<43200)throw Error('Technical ceiling');
 const reason=g.status==='dead'?'defeat':r.finished?'limit':g.tick>=43200?'timeLimit':'explicitEnd';
 pair=finishTrial(pair,index,{reason,status:g.status==='dead'?'dead':'finished',metrics:{ordinaryClears},rewardLedger:pairedRewardLedger(r.pairedRewards,rewards),decisionTrace:readDecisionTrace(g),reinforcements:r.researchReinforcement.records},r.pacing,version);
 const row=auditTrial(exportTrial(pair,version)).assigned[index];
 const p=c.replayAvailable?recordStrip(c):null;
 const hash=p&&stripHash(replayStrip(JSON.parse(JSON.stringify(p))));
 if(!p||(!version&&hash!==expected[(seed-1003)*2+index])||hash!==p.hash)throw Error('Replay mismatch '+seed+' '+arm);
 if(index===1){
   const raw=exportTrial(pair,version);
   writeFileSync(out+'/'+seed+'.json',raw,{flag:'wx'});
   writeFileSync(out+'/'+seed+'.audit.json',JSON.stringify(auditTrial(raw)),{flag:'wx'});
 }
 console.log(JSON.stringify({seed,arm,index,hash,original:p?.hash,n,tick:g.tick,ordinaryClears,reason,rewards:entries.map(e=>e.status),decisions:row.decisions,effects:row.effects,answered:row.answered,incidental:row.rooms.filter(x=>x.incidental).map(x=>x.incidental),screen:row.rooms.filter(x=>x.screen).length,delivered:row.rooms.filter(x=>x.effect).map(x=>x.effect.type),censored:row.rooms.filter(x=>x.status==='censored').length}));
 }
}
