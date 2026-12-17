import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spriteFrameIndex, spriteRow, spritePlacement, spriteAvailable, spriteFrame, drawSprite,
  loadSpriteManifest, playerFacingAngle, spriteDirection, SPRITE_ROWS, GLYPH_SPRITES, PROJECTILE_ROWS, WEAPON_FRAMES } from '../src/crawler/art.ts';
import type { SpriteManifest, SpriteSheet } from '../src/crawler/art.ts';
import { WEAPONS, PERKS, ITEMS } from '../src/crawler/content.ts';

const manifest=JSON.parse(readFileSync(new URL('../public/sprites/manifest.json',import.meta.url),'utf8')) as SpriteManifest;
const sheet:SpriteSheet={file:'test.png',cell:[64,64],anchor:[12,58],facing:'right',
  rows:['idle','walk','empty'],frames:{idle:12,walk:8,empty:0},baked:true};

test('player travel, fire and dodge select the matching atlas direction without changing aim',()=>{
  for(let dir=0;dir<8;dir++) {
    const angle=dir*Math.PI/4,aim=angle+Math.PI;
    const vx=Math.cos(angle)*100,vy=Math.sin(angle)*100;
    assert.equal(spriteDirection(playerFacingAngle(vx,vy,aim,false)),dir);
    assert.equal(spriteDirection(playerFacingAngle(vx,vy,aim,true)),(dir+4)%8);
    assert.equal(spriteDirection(playerFacingAngle(0,0,aim,true,angle)),dir,'a blocked dodge keeps its chosen direction');
    assert.equal(playerFacingAngle(0,0,aim,false),aim,'first idle pose still has a default');
    assert.equal(spriteDirection(playerFacingAngle(0,0,aim,false,undefined,angle)),dir,'release holds the last facing even with the cursor behind');
    assert.equal(spriteDirection(playerFacingAngle(0,0,aim,true,undefined,angle)),(dir+4)%8,'stationary fire still aims at the cursor');
  }
});

test('animation uses fixed 60 Hz ticks at 12 fps, with loop and one-shot bounds',()=>{
  assert.deepEqual([0,4,5,54,55,59,60,65].map(tick=>spriteFrameIndex(tick,12)),[0,0,1,10,11,11,0,1]);
  assert.equal(spriteFrameIndex(-5,12),0);
  assert.equal(spriteFrameIndex(600,12,12,false),11);
  assert.equal(spriteFrameIndex(600,0),-1);
  assert.equal(spriteFrameIndex(60,4),0);
});

test('row lookup respects manifest order and unavailable zero-frame rows',()=>{
  assert.equal(spriteRow(sheet,'walk'),1);
  assert.equal(spriteRow({...sheet,rows:['walk','idle']},'walk'),0);
  assert.equal(spriteRow(sheet,'missing'),-1);
  assert.equal(spriteRow(sheet,'empty'),-1);
  assert.equal(spriteRow(undefined,'idle'),-1);
});

test('placement keeps the authored anchor fixed when facing left, scaling, and snapping',()=>{
  assert.deepEqual(spritePlacement(sheet,100.3,200.2),{x:88,y:142,w:64,h:64,flip:false});
  assert.deepEqual(spritePlacement(sheet,100.3,200.2,{flip:true}),{x:48,y:142,w:64,h:64,flip:true});
  assert.deepEqual(spritePlacement(sheet,100.3,200.2,{flip:true,scale:1.25}),{x:35,y:127,w:80,h:80,flip:true});
  assert.deepEqual(spritePlacement({...sheet,facing:'front'},100,200,{flip:true}),{x:88,y:142,w:64,h:64,flip:false});
  assert.deepEqual(spritePlacement({...sheet,cell:[48,48],anchor:[24,24]},100,100,{flip:true,scale:0.65}),
    {x:85,y:84,w:31,h:31,flip:true});
});

test('missing entries, rows, and images leave the existing draw path available',()=>{
  const ready={complete:true,naturalWidth:768};
  assert.equal(spriteAvailable(sheet,'idle',ready),true);
  assert.equal(spriteAvailable(undefined,'idle',ready),false);
  assert.equal(spriteAvailable(sheet,'missing',ready),false);
  assert.equal(spriteAvailable(sheet,'empty',ready),false);
  assert.equal(spriteAvailable(sheet,'idle',undefined),false);
  assert.equal(spriteAvailable(sheet,'idle',{complete:false,naturalWidth:768}),false);
  assert.equal(spriteAvailable(sheet,'idle',{complete:true,naturalWidth:0}),false);
  // Node has no Image implementation; fallback must not touch the canvas or fetch assets.
  assert.equal(spriteFrame('missing','idle',0),undefined);
  assert.equal(drawSprite({} as CanvasRenderingContext2D,'missing','idle',0,0,0),false);
});

test('every authored sheet exists and every game mapping names an authored row and frame',()=>{
  for(const [name,entry] of Object.entries(manifest)) {
    assert.ok(existsSync(new URL('../public/sprites/'+entry.file,import.meta.url)),name+' file');
    assert.equal(new Set(entry.rows).size,entry.rows.length,name+' unique rows');
    for(const row of entry.rows) assert.ok(Number.isInteger(entry.frames[row]) && entry.frames[row]>=0,name+' '+row+' frame count');
    assert.ok(entry.anchor[0]>=0 && entry.anchor[0]<=entry.cell[0],name+' anchor x');
    assert.ok(entry.anchor[1]>=0 && entry.anchor[1]<=entry.cell[1],name+' anchor y');
  }
  for(const [name,rows] of Object.entries(SPRITE_ROWS)) {
    assert.ok(manifest[name],name+' mapped sheet');
    for(const row of rows) assert.ok(manifest[name].rows.includes(row),name+' '+row);
  }
  for(const kind of ['mudskipper','warden','caster','lamprey','acolyte','diver','siltMortar','mirrorCrab','netWeaver','swarmling']) assert.ok(SPRITE_ROWS[kind],kind+' enemy mapping');
  for(const id of [...Object.keys(WEAPONS),...Object.keys(PERKS),...Object.keys(ITEMS)]) {
    const [name,row,index]=GLYPH_SPRITES[id as keyof typeof GLYPH_SPRITES]!;
    assert.ok(index<manifest[name].frames[row],id+' glyph frame');
  }
  for(const [weapon,row] of Object.entries(PROJECTILE_ROWS)) {
    assert.ok(manifest.projectiles.rows.includes(row),weapon+' projectile row');
    assert.ok(WEAPON_FRAMES[weapon as keyof typeof WEAPON_FRAMES]<manifest.weapons.frames.held,weapon+' held frame');
  }
});

test('manifest is fetched once and sheet frames remain lazy until their image is ready',async()=>{
  const originalFetch=globalThis.fetch, originalImage=globalThis.Image;
  const images:FakeImage[]=[];
  let fetches=0;
  class FakeImage {
    complete=false; naturalWidth=0; src=''; onload:(()=>void)|undefined;
    constructor() { images.push(this); }
  }
  globalThis.fetch=(async()=>{ fetches++; return {ok:true,json:async()=>manifest} as Response; }) as typeof fetch;
  globalThis.Image=FakeImage as unknown as typeof Image;
  try {
    assert.equal(loadSpriteManifest(),loadSpriteManifest());
    await loadSpriteManifest();
    assert.equal(fetches,1);
    assert.equal(images.length,0);
    assert.equal(spriteFrame('player','walk',65),undefined);
    assert.equal(images.length,1);
    assert.equal(spriteFrame('player','walk',65),undefined);
    assert.equal(images.length,1);
    assert.ok(images[0].src.endsWith('/sprites/player.png'));
    images[0].complete=true; images[0].naturalWidth=768; images[0].onload?.();
    const frame=spriteFrame('player','walk',65)!;
    const player=manifest.player;
    assert.deepEqual([frame.index,frame.sx,frame.sy],[1,player.cell[0],player.cell[1]*(player.dirs??1)]);
    assert.equal(spriteFrame('player','walk',65),frame,'frame metadata is cached');
    const calls:unknown[][]=[];
    const context={globalAlpha:0.8,imageSmoothingEnabled:true,save(){},restore(){},
      translate:(...args:number[])=>calls.push(['translate',...args]),scale:(...args:number[])=>calls.push(['scale',...args]),
      drawImage:(...args:unknown[])=>calls.push(['drawImage',...args])} as unknown as CanvasRenderingContext2D;
    assert.equal(drawSprite(context,'player','walk',1,100.3,200.2,{flip:true,scale:1.25,alpha:0.5}),true);
    assert.deepEqual(calls[0],['translate',100,200]);
    // Directional sheets pick the west row instead of mirroring, and apply their own pixel scale.
    const scale=1.25*(player.scale??1), dir=player.dirs?4:0;
    const drawn=calls.find(call=>call[0]==='drawImage')!;
    assert.equal(calls.some(call=>call[0]==='scale'),!player.dirs);
    assert.deepEqual(drawn.slice(2),[player.cell[0],player.cell[1]*((player.dirs??1)+dir),...player.cell,
      -Math.round(player.anchor[0]*scale),-Math.round(player.anchor[1]*scale),...player.cell.map(n=>Math.round(n*scale))]);
    assert.equal(context.imageSmoothingEnabled,false);
    assert.equal(context.globalAlpha,0.4);
    assert.equal(spriteFrame('unknown','idle',0),undefined);
    assert.equal(spriteFrame('player','unknown',0),undefined);
    assert.equal(spriteFrame('warden','idle',0),undefined);
    images[1].complete=true; // An errored image completes with no natural width.
    assert.equal(spriteFrame('warden','idle',0),undefined);
    assert.equal(drawSprite({} as CanvasRenderingContext2D,'warden','idle',0,0,0),false);
  } finally {
    globalThis.fetch=originalFetch; globalThis.Image=originalImage;
  }
});
