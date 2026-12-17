// Disposable DEV browser context only. No imports from an operator's browser.
import { chromium } from 'playwright-core';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import assert from 'node:assert/strict';
import { rehearsalKey, readRehearsal, complete } from '../src/crawler/pairedRehearsal.ts';
const dir='design/research/paired-rehearsal-qa/',origin='http://localhost:3000';
mkdirSync(dir,{recursive:true});
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const page=await browser.newPage({viewport:{width:1366,height:768},acceptDownloads:true});
page.setDefaultTimeout(12000);
const errors=[],checks=[];
page.on('pageerror',e=>errors.push(e.stack));
page.on('dialog',d=>d.accept());
const button=name=>page.getByRole('button',{name,exact:true});
const snap=name=>page.screenshot({path:dir+name+'.png'});
const saved=()=>page.evaluate(k=>localStorage.getItem(k),rehearsalKey);
const keys=['btb-descent-trial-10','btb-paired-study-v1','btb-formal-director-20:btb-paired-study-v1'];
async function download(name){
  const [download]=await Promise.all([page.waitForEvent('download'),button(name).click()]);
  assert.match(download.suggestedFilename(),/DEV-rehearsal/);
  return readFileSync(await download.path(),'utf8');
}
async function layout(name){
  const panel=page.getByRole('dialog');
  await panel.waitFor();
  await page.waitForTimeout(250);
  assert.ok(await panel.evaluate(e=>e.scrollWidth<=e.clientWidth+1&&e.getBoundingClientRect().right<=innerWidth+1));
  await snap(name);
}
async function play(i){
  await page.locator('.paired-study-status').filter({hasText:'Run '+i+' of 2'}).waitFor();
  await page.waitForTimeout(750);
  assert.doesNotMatch(await page.locator('body').innerText(),/Director:|Hill Climbing|Depth-only|adaptive director/i);
  await page.keyboard.down('w');await page.keyboard.down('Shift');
  await page.mouse.move(680,200);await page.mouse.down();await page.waitForTimeout(400);
  await page.mouse.up();await page.keyboard.up('Shift');await page.keyboard.up('w');
  await page.keyboard.press('q');await page.keyboard.press('Space');await page.keyboard.press('Escape');
  await button('End this attempt early').waitFor();
  await page.getByText('Field kit & controls',{exact:true}).click();
  assert.match(await page.locator('.field-kit').innerText(),/Shift.*sprint.*Q item/s);
  await page.locator('.play-settings-summary').click();
  await page.locator('.play-settings-summary').click();
  await button('Resume').click();
  await page.keyboard.press('Escape');
  await button('End this attempt early').waitFor();
}
try{
  await page.goto(origin);
  await button('Paired study').waitFor();
  await page.evaluate(keys=>keys.forEach(k=>localStorage.setItem(k,'untouched')),keys);
  await button('Paired study').click();
  await page.waitForURL(origin+'/?pairedRehearsal=1');
  await layout('setup');assert.ok(await button('Start run 1').isDisabled());
  await page.setViewportSize({width:390,height:844});await layout('mobile');
  await page.setViewportSize({width:1366,height:768});
  for(let j=0;j<2;j++){
    const boxes=page.getByRole('checkbox');
    assert.ok(!await boxes.first().isChecked());
    if(j)await boxes.first().check();
    await boxes.last().check();await button('Start run 1').click();
    await play(1);
    const initial=await saved();
    if(!j){
      await snap('pause');await page.reload();await button('Restart run 1').click();
      assert.equal(await saved(),initial);await play(1);
    }
    await button('End this attempt early').click();
    await button('Save answers').waitFor();
    if(!j){
      await page.reload();await layout('survey');
      await page.setViewportSize({width:390,height:844});await layout('mobile-survey');
      await page.setViewportSize({width:1366,height:768});
    }
    const questions=page.locator('fieldset');
    await questions.nth(0).getByRole('button',{name:'3'}).click();
    await questions.nth(1).getByRole('button',{name:'4'}).click();
    await button('Save answers').click();await button('Continue to run 2').waitFor();
    await page.locator('summary').filter({hasText:'Operator backup'}).click();
    const partial=await download('Download partial pair');
    assert.equal(partial,await saved());assert.ok(!complete(readRehearsal(partial)));
    await page.reload();await button('Continue to run 2').click();await play(2);
    await button('End this attempt early').click();
    const raw=await download('Skip survey');
    await page.getByText(/Pair archived/).waitFor();
    assert.equal(raw,await saved());assert.equal(raw,await download('Download completed pair'));
    const pair=readRehearsal(raw);assert.ok(complete(pair));assert.deepEqual(pair.skippedSurveys,[1]);
    const [a,b]=pair.stages;assert.equal(a.seed,b.seed);assert.notEqual(a.director,b.director);
    assert.equal(a.director,j?'adaptive':'depth');assert.equal(pair.weapon,j?'reed':'echo');
    assert.deepEqual(a.result.survey,{adapted:3,fair:4});
    for(const stage of pair.stages){
      assert.equal(stage.result.reason,'explicitEnd');assert.ok(stage.result.metrics.ticks>0);
      assert.equal(!!stage.result.screenshots?.length,!!j);
    }
    await page.reload();await page.getByText(/Pair archived/).waitFor();
    const records=await page.evaluate(key=>new Promise((resolve,reject)=>{
      const open=indexedDB.open(key);open.onerror=reject;open.onsuccess=()=>{
        const req=open.result.transaction('completed').objectStore('completed').getAll();
        req.onsuccess=()=>resolve(req.result);req.onerror=reject;open.result.close();
      };
    }),rehearsalKey);
    assert.equal(records.length,j+1);assert.ok(records.includes(raw));
    checks.push({pair:pair.pairId,starter:pair.weapon,first:a.director,seed:a.seed,content:a.result.contentVersion,
      ticks:pair.stages.map(s=>s.result.metrics.ticks),screens:pair.stages.map(s=>s.result.screenshots?.length??0),archive:records.length});
  }
  assert.ok(await page.evaluate(keys=>keys.every(k=>localStorage.getItem(k)==='untouched'),keys));
  assert.deepEqual(errors,[]);
  writeFileSync(dir+'checks.json',JSON.stringify({scope:'Disposable DEV manual-end QA. Synthetic survey values. No human evidence.',origin,checks,errors},null,2)+'\n');
  console.log(checks);
}catch(error){console.log(page.url(),errors,(await page.locator('body').innerText()).slice(0,650));await snap('failure');throw error;}
finally{await browser.close();}
