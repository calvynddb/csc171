// Production review build. No participant menu, schedule loader or runtime unlock.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,mkdtempSync,cpSync,mkdirSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve,join,relative} from 'node:path';
import {build,preview} from 'vite';
import {chromium} from 'playwright-core';
import {candidate,reviewDev} from './collection-rc1.mjs';
import {PLAYS,squadPadGeometry} from '../src/crawler/squadPlanner.ts';

const dest=resolve('../Below-the-Bell-Collection-RC1');
const saved='design/research/paired-rehearsal-full/2026-12-13T13-03-40-653Z/completed.json';
const sha=x=>createHash('sha256').update(x).digest('hex');
const hash=p=>sha(readFileSync(p));
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(join(d,e.name)):[join(d,e.name)]);
const base='../Below-the-Bell-Freeze-Manifest-v9.json';
const {sha256}=JSON.parse(readFileSync(base));
for(const [p,h] of Object.entries(sha256))assert.equal(hash(p),h,p);
assert.equal(candidate.collectionAuthorized,false);
assert.equal(candidate.assignments.length,0);
const outDir=mkdtempSync(join(tmpdir(),'btb-locked-'));
process.env.NODE_ENV='production';
process.env.VITE_BTB_PAIRED_LAUNCHER='0';
process.env.VITE_BTB_PAIRED_SCHEDULE='';
const gate='if(rehearsal&&!started)return <RehearsalMenu onPlay={pair=>{setInitialPair(pair);setStarted(true);}}/>;';
const flag="const rehearsal=import.meta.env.DEV&&!art10&&new URLSearchParams(location.search).get('pairedRehearsal')==='1';";
let transformed=0;
const config={mode:'production',envFile:false,logLevel:'error',build:{outDir,emptyOutDir:false},plugins:[{
  name:'btb-locked-review',enforce:'pre',
  transformIndexHtml:{order:'pre',handler:()=>`<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>Below the Bell | Review only</title>
    </head><body><div id="root">Collection locked</div><script type="module" src="/src/main.tsx"></script></body></html>`},
  transform(code,id){
    if(!id.endsWith('/src/crawler/StripPlay.tsx'))return;
    assert.equal(code.split(flag).length,2);
    assert.equal(code.split(gate).length,2);
    transformed++;
    return code.replace(flag,'const rehearsal=true;').replace(gate,
      `if(!started)return <GameMenu label="Review only"><h2>Collection locked</h2>
       <p>Below the Bell · ${candidate.id} · Trial 10 / V9</p>
       <p>${candidate.content} · ${candidate.endpoint}</p>
       <p>Review copy only. No participant assignments or start controls.</p></GameMenu>;`);
  }
}]};
await build(config);
assert.equal(transformed,1);
const assets=walk('public');
assert.equal(assets.length,142);
for(const p of assets)assert.equal(hash(p),hash(join(outDir,relative('public',p))));
const server=await preview({...config,preview:{port:0,host:'127.0.0.1',strictPort:true,open:false}});
const origin='http://127.0.0.1:'+server.httpServer.address().port;
const paths=['/','/paired-study','/?pairedRehearsal=1','/?descentTrial=10','/?legacyPair=1','/?inspect&gallery','/descent-art'];
let browser,images;
const errors=[];
try{
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url())});
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
  await page.addInitScript(()=>{
    for(const k of ['btb-rehearsal-v1-trial10','btb-formal-director-20:schedule-v1'])if(!localStorage.getItem(k))localStorage.setItem(k,'sentinel');
  });
  for(const path of paths){
    await page.setViewportSize(path==='/'?{width:390,height:844}:{width:1366,height:768});
    await page.goto(origin+path);
    await page.getByRole('heading',{name:'Collection locked'}).waitFor({timeout:9000});
    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    const body=await page.locator('body').innerText();
    assert.ok(body.includes(candidate.content)&&body.includes(candidate.endpoint));
    assert.doesNotMatch(body,/adaptive|depth-only|DEV-01/i);
    assert.equal(await page.locator('button,input,canvas,a,form').count(),0);
    assert.deepEqual(await page.evaluate(async()=>[!!window.__btb,Object.values(localStorage), (await indexedDB.databases()).length,document.documentElement.scrollWidth>innerWidth]),[false,['sentinel','sentinel'],0,false]);
  }
  images=await page.evaluate(()=>Promise.all(['title-scene','player-echo','warden','mudskipper'].map(async name=>{
    const img=new Image();img.src='/sprites/'+name+'.png';await img.decode();return [name,img.naturalWidth,img.naturalHeight];
  })));
  assert.deepEqual(errors,[]);
}finally{await browser?.close();server.httpServer.close();}
const files=Object.fromEntries(walk(outDir).map(p=>[relative(outDir,p).replaceAll('\\','/'),hash(p)]));
const sources=['scripts/collection-rc1.mjs','scripts/collection-rc1.test.mjs','scripts/stage-collection-rc1.mjs',
  'scripts/paired-dry.mjs','scripts/paired-episodes.mjs','src/crawler/squadPlanner.ts','src/crawler/StripPlay.tsx',
  'src/crawler/descentTrial.ts','src/crawler/pairedRehearsal.ts','design/research/study-protocol.md','design/research/play-order-template.csv'];
const report={...candidate,baseManifest:hash(base),baseFilesVerified:Object.keys(sha256).length,
  catalog:sha(JSON.stringify(PLAYS)+squadPadGeometry.toString()),node:process.version,
  sources:Object.fromEntries(sources.map(p=>[p,hash(p)])),files};
const evidence={build:candidate.id,scope:'Locked production preview, no participant. Existing automated DEV download scored offline only.',
  chromeLockedPaths:paths,publicAssetsMatched:assets.length,images,errors,storageSentinels:2,participantControls:0,
  devFileHash:hash(saved),devReadback:reviewDev([readFileSync(saved,'utf8')]).pairs[0]};
const target=join(dest,'locked-preview');
if(process.argv[2]==='--stage'){
  assert.ok(!existsSync(target),'Staged copy exists. Use verification mode.');
  mkdirSync(dest,{recursive:true});
  cpSync(outDir,target,{recursive:true,errorOnExist:true,force:false});
  for(const [name,data] of Object.entries({'release.json':report,'validation.json':evidence}))
    writeFileSync(join(dest,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
}else{
  assert.deepEqual(JSON.parse(readFileSync(join(dest,'release.json'))),report);
  for(const [p,h] of Object.entries(files))assert.equal(hash(join(target,p)),h,p);
}
console.log('RC1 locked:',paths.length,'routes,',assets.length,'assets,',report.baseFilesVerified,'baseline checksums;',Object.keys(files).length,'output files.');
