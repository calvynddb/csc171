import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {BOSS_REPULSE_RADIUS} from '../src/crawler/bosses.ts';
import {paintRepulseEdge,paintRepulseGround,repulseProgress,repulseSpritePhase,REPULSE_ROWS} from '../src/crawler/vfx/bossRepulseArt.ts';

const brace={phase:'brace' as const,since:80,until:120,x:240,y:-82};

function context() {
  const circles:number[][]=[], widths:number[]=[];
  const c={save(){},restore(){},setLineDash() {},beginPath(){},arc(...args:number[]){circles.push(args);},lineTo(){},moveTo(){},stroke(){widths.push(this.lineWidth);},lineWidth:0,fill() {},fillRect(){}};
  return {c:c as unknown as CanvasRenderingContext2D,circles,widths};
}

test('the danger perimeter depicts the actual locked radius from first brace to actual release, never recovery',()=>{
  const {c,circles,widths}=context();
  for (const phase of ['brace','release','recover'] as const) paintRepulseEdge(c,{...brace,phase},BOSS_REPULSE_RADIUS,100,false);
  assert.deepEqual(circles.map(a=>a.slice(0,3)),[[240,-82,112],[240,-82,112]]);
  assert.deepEqual(widths,[5,2,8,4]);
  assert.deepEqual(Object.values(REPULSE_ROWS),['burstBrace','burstBreak','burstSettle']);
  assert.equal(repulseSpritePhase({...brace,phase:'release'},80,true),.2);
});

test('the inner tell fills outward deterministically and reduced motion keeps a static brace silhouette',()=>{
  const start=context(), end=context();
  paintRepulseGround(start.c,brace,BOSS_REPULSE_RADIUS,80,false);
  paintRepulseGround(end.c,brace,BOSS_REPULSE_RADIUS,120,false);
  assert.ok(start.circles[1][2]<BOSS_REPULSE_RADIUS/3);
  assert.equal(end.circles[1][2],BOSS_REPULSE_RADIUS);
  assert.equal(repulseProgress(brace,100),.5);
  assert.equal(repulseSpritePhase(brace,81,false),repulseSpritePhase(brace,117,false));
});

test('all five authored boss atlases supply twelve frames for each staged response',()=>{
  const m=JSON.parse(readFileSync(new URL('../public/sprites/manifest.json',import.meta.url),'utf-8'));
  const required=Object.values(REPULSE_ROWS);
  for(const id of ['keeper','matron','choir','sluiceRegent','floodSmith']) {
    const sheet=m[id];
    assert.equal(sheet.dirs,8,id);
    assert.deepEqual(sheet.rows.slice(-3),required,id);
    for (const row of required) assert.equal(sheet.frames[row],12,id+':'+row);
  }
});
