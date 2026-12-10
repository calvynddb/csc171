import test from 'node:test';
import assert from 'node:assert/strict';
import { capturePairedScreenshot, MAX_PAIRED_SCREENSHOT_BYTES, pairedScreenshotList, PAIRED_SCREENSHOT_MOMENTS, validatePairedScreenshot } from '../src/crawler/pairedStudyScreenshots.ts';
import type { PairedScreenshot } from '../src/crawler/pairedStudyScreenshots.ts';
import { exportPairedStudy, finishPairedStage, loadPairedStudy, savePairedStudy, startPairedStudy } from '../src/crawler/pairedStudy.ts';

const tinyPng='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+cE1sAAAAASUVORK5CYII=';
const screenshot:PairedScreenshot={moment:'opening',tick:12,chunk:0,width:1,height:1,dataUrl:tinyPng};
test('raster payload headers must match the supplied dimensions and media type',()=>{
  assert.deepEqual(validatePairedScreenshot(screenshot),screenshot);
  assert.equal(validatePairedScreenshot({...screenshot,width:2}),null);
  assert.equal(validatePairedScreenshot({...screenshot,tick:-1}),null);
  assert.equal(validatePairedScreenshot({...screenshot,dataUrl:tinyPng.replace('image/png','image/webp')}),null);
  assert.equal(validatePairedScreenshot({...screenshot,dataUrl:'data:image/svg+xml;base64,PHN2Zz4='}),null);
  assert.equal(validatePairedScreenshot({...screenshot,dataUrl:'https://example.test/image.png'}),null);
  assert.equal(validatePairedScreenshot({...screenshot,dataUrl:'data:image/png;base64,'+'A'.repeat(MAX_PAIRED_SCREENSHOT_BYTES*2)}),null);
});
test('five distinct eligible moments persist; bogus and repeated entries do not',()=>{
  const list=pairedScreenshotList([{...screenshot,width:700},{...screenshot,privateText:'do not retain'},...PAIRED_SCREENSHOT_MOMENTS.map(moment=>({...screenshot,moment})),screenshot]);
  assert.deepEqual(list,PAIRED_SCREENSHOT_MOMENTS.map(moment=>({...screenshot,moment})));
});
test('capture resizes just the specified canvas and falls back when it cannot encode WebP',()=>{
  const mockContext={imageSmoothingEnabled:true,drawImage(...args:unknown[]){calls.push(args);}};
  const calls:unknown[][]=[];
  const copy={width:0,height:0,getContext:()=>mockContext,toDataURL(){
    // Simulate browser fallback, rewrite the header dimensions for this test canvas.
    const png=Buffer.from(tinyPng.split(',')[1],'base64');
    png.writeUInt32BE(copy.width,16); png.writeUInt32BE(copy.height,20);
    return 'data:image/png;base64,'+png.toString('base64');
  }};
  const canvas={width:1920,height:1080,ownerDocument:{createElement:(tag:string)=>{assert.equal(tag,'canvas');return copy;}}};
  const result=capturePairedScreenshot(canvas as unknown as HTMLCanvasElement,'first-clear',123,1);
  assert.ok(result);
  assert.deepEqual([result.width,result.height],[960,540]);
  assert.deepEqual(calls,[[canvas,0,0,960,540]]);
  assert.equal(mockContext.imageSmoothingEnabled,false);
  assert.equal(capturePairedScreenshot({width:1,height:1,ownerDocument:{createElement:()=>{throw Error('no canvas');}}} as unknown as HTMLCanvasElement,'opening',0,0),null);
});
test('capture opt-in survives local resume and full export; default keeps no images',()=>{
  const values=new Map<string,string>(), storage={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,v:string)=>{values.set(key,v);}};
  const off=startPairedStudy('P-02','reed',2);
  assert.equal(finishPairedStage(off,0,{status:'finished',screenshots:[screenshot]}).stages[0].result?.screenshots,undefined);
  const on=startPairedStudy('P-03','reed',3,true);
  assert.equal(savePairedStudy(storage,on).ok,true);
  assert.equal(savePairedStudy(storage,startPairedStudy('P-03','reed',3,false)).ok,false);
  const first=finishPairedStage(on,0,{status:'finished',screenshots:[screenshot]});
  assert.equal(savePairedStudy(storage,first).ok,true);
  const restored=loadPairedStudy(storage);
  assert.ok(restored.ok&&restored.value);
  assert.equal(restored.value.captureScreenshots,true);
  assert.deepEqual(restored.value.stages[0].result?.screenshots,[screenshot]);
  assert.equal(exportPairedStudy(restored.value),null);
  const done=finishPairedStage(restored.value,1,{status:'finished',screenshots:[{...screenshot,moment:'run-end'}]});
  assert.equal(savePairedStudy(storage,done).ok,true);
  assert.equal(JSON.parse(exportPairedStudy(done)!).stages[1].result.screenshots[0].moment,'run-end');
});
test('storage failures for enabled capture remain retryable with the in-memory result',()=>{
  const pair=finishPairedStage(startPairedStudy('P-04','reed',4,true),0,{status:'finished',screenshots:[screenshot]});
  const storage={getItem:()=>null,setItem(){throw new Error('quota');}};
  const failed=savePairedStudy(storage,pair);
  assert.ok(!failed.ok&&failed.error.includes('retry'));
  assert.deepEqual(pair.stages[0].result?.screenshots,[screenshot]);
});
