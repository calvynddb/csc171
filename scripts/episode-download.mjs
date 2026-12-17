// Synthetic export transport check. Never loads a saved participant profile.
import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {episodes} from './paired-episodes.mjs';
import assert from 'node:assert/strict';
const server=await createServer({server:{host:'127.0.0.1',port:5287,open:false}});
await server.listen();
try {
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage();
    await page.goto(server.resolvedUrls.local[0]);
    const download=page.waitForEvent('download');
    await page.evaluate(async()=>{
      const p=await import('/src/crawler/pairedStudy.ts'),d=await import('/src/crawler/decisionTrace.ts');
      let pair=p.startPairedStudy('DEV-01','fan',0);
      for(const i of [0,1]){
        const wave={wave:1,samples:[[{tick:15,high:false,tactics:[],families:['bait']}]],
          decision:{tick:15,geometry:{player:{x:0,y:0}}},births:[{kind:'barbel',player:{x:0,y:0},enemyId:3,tick:51,x:50,y:50}]};
        const trace={version:1,episodeVersion:2,arm:pair.stages[i].director,endTick:99,
          rooms:[{room:3,status:'unfinished',waves:[wave]}]};
        pair=p.finishPairedStage(pair,i,{status:'finished',reason:'explicitEnd',
          contentVersion:d.PAIRED_TRACE_CONTENT,decisionTrace:trace});
      }
      const link=document.createElement('a');
      link.download='qa.json';
      link.href=URL.createObjectURL(new Blob([p.exportPairedStudy(pair)]));
      link.click();
    });
    const chunks=[];
    for await(const chunk of await (await download).createReadStream())chunks.push(chunk);
    const pair=JSON.parse(Buffer.concat(chunks));
    assert.equal(pair.stages.length,2);
    for(const stage of pair.stages)assert.deepEqual(episodes(stage.result.decisionTrace)[0].rows[0].matches,[3]);
    console.log('Chrome synthetic pair download OK');
  }finally{await browser.close()}
}finally{await server.close()}
