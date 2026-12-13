// Actual Chrome inputs only. Disposable local profile, first DEV slot, no schedule or save injection.
import {chromium} from 'playwright-core';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {driver} from './paired-bot-controller.mjs';
import {readRehearsal,rehearsalKey,complete} from '../src/crawler/pairedRehearsal.ts';

const origin='http://localhost:3000',dir='design/research/paired-rehearsal-full/'+new Date().toISOString().replace(/[:.]/g,'-')+'/';
mkdirSync(dir,{recursive:true});
console.log(dir);
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
const page=await browser.newPage({viewport:{width:1100,height:680},acceptDownloads:true});
page.setDefaultTimeout(10000);
const errors=[],runs=[],keys=new Set();
let down=false;
page.on('pageerror',e=>errors.push(e.message));
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url());});
const button=name=>page.getByRole('button',{name,exact:true});
const saved=()=>page.evaluate(k=>localStorage.getItem(k),rehearsalKey);
const snap=name=>page.screenshot({path:dir+name+'.png'});
const json=(name,data)=>writeFileSync(dir+name+'.json',JSON.stringify(data,null,2)+'\n');
const prior=()=>page.evaluate(k=>Object.fromEntries(Object.keys(localStorage).filter(x=>x!==k&&/paired|trial|formal/i.test(x)).map(x=>[x,localStorage.getItem(x)])),rehearsalKey);
async function controls(want=[],fire=false){
  for(const k of keys)if(!want.includes(k)){await page.keyboard.up(k);keys.delete(k);}
  for(const k of want)if(!keys.has(k)){await page.keyboard.down(k);keys.add(k);}
  if(fire!==down){if(fire)await page.mouse.down();else await page.mouse.up();down=fire;}
}
async function play(n){
  const drive=driver('echo','sustain'),log={arm:n,stops:[],samples:[],qPresses:0,sprintSamples:0,maxStride:0};
  runs.push(log);
  await page.locator('.paired-study-status').filter({hasText:'Run '+n+' of 2'}).waitFor();
  const start=Date.now();
  let last=-600,item=-90,prev;
  while(Date.now()-start<25*60000){
    const s=await page.evaluate(()=>window.__btb.rehearsalView());
    if(!s){if(await button('Skip survey').count())break;await page.waitForTimeout(100);continue;}
    const {game:g,view:v,reward:r}=s,p=g.player;
    if(r){
      await controls();
      const id=n+'-'+r.kind+'-'+r.index;
      if(!r.name){
        await snap(id+'-offer');
        if(r.kind==='forge'){
          const cards=page.locator('button[aria-keyshortcuts][aria-pressed]');
          await cards.nth(0).click();await cards.nth(1).click();
          await page.locator('.relic-confirm').click();
        }else{
          const i=r.shrine.findIndex(x=>x.type==='item');
          await page.getByRole('dialog').locator('button:has(strong)').nth(Math.max(0,i)).click();
        }
      }
      await button('Continue').waitFor();
      log.stops.push({tick:g.tick,text:await page.getByRole('dialog').innerText()});
      console.log(id,log.stops.at(-1));await snap(id+'-review');await button('Continue').click();
      await page.waitForTimeout(120);prev=null;continue;
    }
    if(g.tick-last>=450){
      last=g.tick;
      const sample={tick:g.tick,clears:s.clears,x:Math.round(p.x),y:Math.round(p.y),hp:p.hp,shots:p.shots,item:p.build.item,events:s.events};
      log.samples.push(sample);console.log(n,sample.tick,sample.clears,sample.x,sample.y,sample.hp,sample.shots);
      json('progress',runs);
      if(log.samples.length===2)await snap('fight-'+n);
    }
    const a=drive(s),want=[],dx=a.moveX||0,dy=a.moveY||0;
    if(Math.abs(dx)>Math.max(2,Math.abs(dy)*.4))want.push(dx>0?'d':'a');
    if(Math.abs(dy)>Math.max(2,Math.abs(dx)*.4))want.push(dy>0?'s':'w');
    if(a.interact)want.push('e');
    if(!a.fire&&want.length){want.push('Shift');log.sprintSamples++;}
    if(prev&&keys.has('Shift')&&g.tick>prev.tick&&p.dodgeTime<=0&&prev.ready&&p.dodgeCooldown<=0)
      log.maxStride=Math.max(log.maxStride,60*Math.hypot(p.x-prev.x,p.y-prev.y)/(g.tick-prev.tick));
    prev={tick:g.tick,x:p.x,y:p.y,ready:p.dodgeCooldown<=0};
    if(a.fire){
      const scale=Math.min(1,394/Math.max(1,Math.abs(a.aimX-p.x)),212/Math.max(1,Math.abs(a.aimY-p.y)));
      await page.mouse.move(v.x+(p.x+(a.aimX-p.x)*scale)*v.w/800,v.y+(p.y-v.top+(a.aimY-p.y)*scale)*v.h/448);
    }
    await controls(want,!!a.fire);
    if(a.dodge)await page.keyboard.press('Space');
    if(p.build.item&&p.itemCooldown<=0&&g.tick-item>=60&&a.fire){await page.keyboard.press('q');item=g.tick;log.qPresses++;}
    await page.waitForTimeout(43);
  }
  await controls();await button('Skip survey').waitFor();
  const pair=readRehearsal(await saved()),r=pair.stages[n-1].result;
  assert.ok(['timeLimit','limit','defeat'].includes(r.reason));
  log.reason=r.reason;log.ticks=r.metrics.ticks;log.clears=r.metrics.ordinaryClears;
  console.log('end',n,log.reason,log.ticks,log.clears);json('progress',runs);
}
async function download(label){
  const [d]=await Promise.all([page.waitForEvent('download'),button(label).click()]);
  assert.match(d.suggestedFilename(),/DEV-rehearsal/);return readFileSync(await d.path(),'utf8');
}
try{
  await page.goto(origin);await button('Paired study').waitFor();
  const old=await prior();
  await button('Paired study').click();await page.waitForURL(origin+'/?pairedRehearsal=1');
  await page.getByText('DEV paired rehearsal',{exact:true}).waitFor();
  assert.equal(await saved(),null);
  await page.getByRole('checkbox').last().check();await button('Start run 1').click();
  const first=readRehearsal(await saved());assert.equal(first.seed,1001);assert.equal(first.weapon,'echo');
  await play(1);await button('Skip survey').click();
  await page.locator('summary').filter({hasText:'Operator backup'}).click();
  const partial=await download('Download partial pair');assert.equal(partial,await saved());
  writeFileSync(dir+'partial.json',partial);
  await page.reload();await button('Continue to run 2').waitFor();assert.equal(partial,await saved());
  await button('Continue to run 2').click();await play(2);
  const raw=await download('Skip survey');writeFileSync(dir+'completed.json',raw);
  await page.getByText(/Pair archived/).waitFor();await snap('completed');
  assert.equal(raw,await saved());assert.equal(raw,await download('Download completed pair'));
  await page.reload();await page.getByText(/Pair archived/).waitFor();
  const archived=await page.evaluate(key=>new Promise((resolve,reject)=>{
    const db=indexedDB.open(key);db.onerror=reject;db.onsuccess=()=>{
      const get=db.result.transaction('completed').objectStore('completed').getAll();
      get.onsuccess=()=>resolve(get.result);get.onerror=reject;
    };
  }),rehearsalKey);
  assert.deepEqual(archived,[raw]);assert.deepEqual(await prior(),old);
  const pair=readRehearsal(raw);assert.ok(complete(pair));assert.deepEqual(pair.skippedSurveys,[0,1]);
  assert.deepEqual(pair.stages.map(x=>x.seed),[1001,1001]);
  assert.deepEqual(pair.stages.map(x=>x.director),['depth','adaptive']);
  const [a,b]=pair.stages.map(x=>x.result.rewardLedger);
  for(const e of b.entries.filter(e=>e.status==='matched')){
    const mate=a.entries.find(x=>x.milestone===e.milestone);
    assert.deepEqual(e.offered,mate.offered);assert.deepEqual(e.picks,mate.picks);assert.deepEqual(e.after,mate.after);
  }
  json('verification',{scope:'Automated DEV Chrome only. No participant. Both surveys skipped.',origin,pair:pair.pairId,runs,
    ledgers:[a,b],archiveCount:archived.length,partialReload:true,legacyUnchanged:true,downloadMatches:true,errors});
  assert.deepEqual(errors,[]);console.log('verified',dir);
}catch(e){console.error((await page.locator('body').innerText()).slice(0,650),errors);await snap('problem');throw e;}
finally{await browser.close();}
