// Production lock and public-asset check. Disposable build, no operator schedule access.
import {build,preview} from 'vite';
import {chromium} from 'playwright-core';
import {mkdtempSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
process.env.NODE_ENV='production';
process.env.VITE_BTB_PAIRED_LAUNCHER='1';
process.env.VITE_BTB_PAIRED_SCHEDULE='';
const outDir=mkdtempSync(join(tmpdir(),'btb-lock-assets-'));
const walk=d=>readdirSync(d,{withFileTypes:true}).flatMap(x=>x.isDirectory()?walk(d+'/'+x.name):[d+'/'+x.name]);
const hash=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const config={mode:'production',logLevel:'error',build:{outDir,emptyOutDir:true}};
await build(config);
const files=walk('public');
for(const p of files)assert.equal(hash(p),hash(join(outDir,p.slice(7))));
const server=await preview({...config,preview:{port:0,strictPort:true,host:'127.0.0.1',open:false}});
let browser;
try{
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
  const page=await browser.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  for(const path of ['/paired-study','/?pairedRehearsal=1']){
    await page.goto('http://127.0.0.1:'+server.httpServer.address().port+path);
    await page.getByText(/Collection locked/).waitFor({timeout:10000});
    assert.equal(await page.getByRole('button').count(),0);
    assert.match(await page.locator('body').innerText(),/Protocol 2 . director-20/);
  }
  const images=await page.evaluate(async()=>Promise.all(['title-scene','player-echo','warden','mudskipper'].map(async name=>{
    const img=new Image();img.src='/sprites/'+name+'.png';await img.decode();
    return [name,img.naturalWidth,img.naturalHeight];
  })));
  assert.deepEqual(errors,[]);
  const result={scope:'Production, empty schedule, localhost only. No participant.',locked:true,publicMatched:files.length,images,errors,
    bundle:Object.fromEntries(walk(outDir).filter(p=>/\.(html|js|css)$/.test(p)).map(p=>[p.slice(outDir.length+1),hash(p)]))};
  writeFileSync('design/research/paired-rehearsal-full/production-lock.json',JSON.stringify(result,null,2)+'\n');
  console.log(result.publicMatched,images);
}finally{await browser?.close();server.httpServer.close();}
