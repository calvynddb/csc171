import assert from 'node:assert/strict';
import test from 'node:test';
import { createStripController, prepareStripOpening } from '../src/crawler/stripPlanning.ts';
import { hasEnteredDungeon } from '../src/crawler/vfx/roomArrival.ts';
import { createMapAssembly, clipAssemblingMap, assemblyEase, brickFlight, brickJoinEdge, tileBuildTime, MAP_ROW, MAP_BUILD_MS, BRICK_FLIGHT_MS, EDGE_SPARK_MS } from '../src/crawler/vfx/mapAssembly.ts';

test('opening worker plans are reused without calling the planner in the crossing',()=>{
  const options={tide:false,living:true,gated:true,memory:null,weapon:'chakram' as const,roomier:true as const,dryRun:true as const};
  const seed=71;
  const prepared=prepareStripOpening(seed,options);
  const controller=createStripController(seed,undefined,()=>assert.fail('the gate replanned an already prepared opening'),options,undefined,prepared);
  assert.deepEqual(controller.initial,prepared.initial);
  const cold=createStripController(seed,undefined,undefined,options);
  assert.deepEqual(controller.initial,cold.initial);
  assert.deepEqual(controller.run.game.walls,cold.run.game.walls);
  assert.throws(()=>createStripController(seed,undefined,()=>{throw new Error('planner needed');},{...options,weapon:'echo'},undefined,prepared),/planner needed/);
  controller.dispose(); cold.dispose();
});
test('first gate chooses dungeon music on entry and a backstep cannot undo it',()=>{
  assert.equal(hasEnteredDungeon(460,448,true,false),false);
  assert.equal(hasEnteredDungeon(448,448,true,false),true);
  assert.equal(hasEnteredDungeon(460,448,true,true),true);
  assert.equal(hasEnteredDungeon(420,448,false,false),true);
});
test('a room assembles on first presentation only, independent of crossing or cache eviction',()=>{
  const track=createMapAssembly();
  assert.deepEqual(track.show(2,10,true,5),{since:10,origin:'gate'},'a one-pixel camera overlap does not spend the animation');
  assert.deepEqual(track.show(2,400,true,60),{since:400,origin:'gate'});
  assert.deepEqual(track.show(2,450,true,170),{since:400,origin:'gate'});
  assert.equal(track.show(2,400+MAP_BUILD_MS,true,350),undefined);
  assert.equal(track.show(2,2000,true,200),undefined,'returning does not restart the build');
  assert.equal(track.show(3,2010,false,100),undefined);
  assert.equal(track.show(3,2020,true,180),undefined,'reduced motion finishes immediately');
  assert.deepEqual(track.show(-1,2030,true,448),{since:2030,origin:'center'});
});
test('Descent starts in the middle and reaches all four edges later',()=>{
  const time=(col:number,row:number)=>tileBuildTime(col,row,'center',800,448);
  const middle=time(7,5);
  for(const [x,y] of [[0,5],[14,5],[7,0],[7,10]]) assert.ok(time(x,y)-middle>400);
  assert.ok(time(0,0)>time(7,0));
  assert.ok(time(0,0)+BRICK_FLIGHT_MS+EDGE_SPARK_MS<=MAP_BUILD_MS);
});
test('each dungeon course starts at the gate end, then builds toward the far wall',()=>{
  for(const height of [448,560,896]) {
    const entrance=Math.ceil(height/MAP_ROW)-1;
    const range=(row:number)=>Array.from({length:16},(_,col)=>tileBuildTime(col,row,'gate',800,height));
    for(let row=entrance;row>0;row--) assert.ok(Math.max(...range(row))<Math.min(...range(row-1)));
    assert.ok(range(entrance)[7]<range(entrance)[0]);
    assert.ok(Math.max(...range(0))+BRICK_FLIGHT_MS+EDGE_SPARK_MS<MAP_BUILD_MS);
  }
});
test('landing sparks are attached to the edge facing the finished masonry',()=>{
  const room={x:0,y:100,w:800,h:448};
  const left={x:100,y:260,w:56,h:44}, right={...left,x:645}, top={...left,x:380,y:160}, bottom={...top,y:494};
  assert.equal(brickJoinEdge(left,room,'center',7).x,left.x+left.w);
  assert.equal(brickJoinEdge(right,room,'center',7).x,right.x);
  assert.equal(brickJoinEdge(top,room,'center',7).y,top.y+top.h);
  assert.equal(brickJoinEdge(bottom,room,'center',7).y,bottom.y);
  assert.equal(brickJoinEdge(right,room,'gate',7).y,right.y+right.h);
});
test('piece movement is eased at both ends',()=>{
  assert.equal(assemblyEase(0),0); assert.equal(assemblyEase(.5),.5); assert.equal(assemblyEase(1),1);
  assert.ok(assemblyEase(.1)<.02&&1-assemblyEase(.9)<.02);
  assert.ok(assemblyEase(.55)-assemblyEase(.45)>.17);
});
test('full textured bricks fly in from both sides, then sit flush in the map',()=>{
  assert.ok(brickFlight(0,0,0).x< -50&&brickFlight(0,1,0).x>50);
  assert.ok(brickFlight(0,0,0).y< -40&&brickFlight(0,0,0).depth>brickFlight(280,0,0).depth);
  assert.ok(brickFlight(350,1,0).x>10,"the brick still has visible travel after the old landing time");
  assert.deepEqual(brickFlight(BRICK_FLIGHT_MS,1,0),{p:1,x:0,y:0,scale:1,depth:3,alpha:1});
  const source={width:800,height:480}, clips:number[][]=[], samples:unknown[][]=[];
  let clipped=false;
  const ctx={save(){},restore(){},beginPath(){},fillRect(){},rect(...r:number[]){clips.push(r);},clip(){clipped=true;},
    drawImage(...args:unknown[]){samples.push(args);}};
  const room={x:0,y:0,w:800,h:480};
  clipAssemblingMap(ctx as unknown as CanvasRenderingContext2D,source as HTMLCanvasElement,room,224,448,{since:0,origin:'gate'},225,432)();
  assert.ok(clipped&&clips.length>0);
  assert.ok(samples.length>0&&samples.every(s=>s[0]===source&&s.length===9));
  assert.ok(samples.some(s=>s[2]!==s[6]&&s[4]===MAP_ROW),'complete texture rectangles move through space');
  assert.ok(clips.some(r=>r[1]===396),'retain terrain immediately under the player');
  assert.ok(!clips.some(r=>r[0]===0&&r[1]===220),'distant tiles are still being built');
});
