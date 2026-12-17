import assert from 'node:assert/strict';
import test from 'node:test';
import { LIGHT_GRID, LIGHTING_THEMES, castShadowOffset, lightFixtures, lightRoomSamples, roomLightOccluded, sampleBodyLight, shadowPose, trackShadowMotion } from '../src/crawler/roomLighting.ts';
import { decodeGamePreferences, lightingPreferences } from '../src/crawler/gamePreferences.ts';

test('a raised obstruction casts light away from its source without blacking out its top',()=>{
  const wall={x:40,y:40,w:30,h:20};
  assert.equal(roomLightOccluded(15,50,100,50,wall),true);
  assert.equal(roomLightOccluded(15,20,100,20,wall),false);
  assert.equal(roomLightOccluded(15,50,52,50,wall),false);
  assert.equal(roomLightOccluded(55,12,55,95,wall),true);
  assert.equal(roomLightOccluded(20,12,20,95,wall),false);
});
test('an obstructed pool is dimmer past cover; Brighter keeps soft fill and intact gameplay lighting geometry',()=>{
  const room={index:0,width:800,height:448,bank:92,theme:'cistern' as const,walls:[]};
  const at={x:243,y:76}, wall={x:145,y:49,w:22,h:54};
  const plain=lightRoomSamples(room,[at])[0];
  const shaded=lightRoomSamples({...room,walls:[wall]},[at])[0];
  const bright=lightRoomSamples({...room,walls:[wall]},[at],true)[0];
  assert.ok(plain>.25 && shaded<plain*.8);
  assert.equal(plain,bright);
});
test('all 10 environments and both gate positions have deliberately different dominant light',()=>{
  const samples=[{x:400,y:74},{x:200,y:140},{x:580,y:150},{x:390,y:210},{x:600,y:295}];
  const values=LIGHTING_THEMES.map((theme,index)=>lightRoomSamples({index,theme,width:800,height:448,bank:92,walls:[]},samples).map(n=>n.toFixed(4)).join());
  assert.equal(new Set(values).size,10);
  const room={index:1,width:800,height:896,bank:92,theme:'archive' as const,walls:[]};
  assert.ok(lightRoomSamples({...room,gateOpen:true},[{x:400,y:82}])[0]>lightRoomSamples(room,[{x:400,y:82}])[0]);
  assert.equal(LIGHT_GRID,4);
});
test('painted sconces and open thresholds are the only sources, plus a live hearth',()=>{
  const room={index:3,width:800,height:448,bank:92,theme:'cistern' as const,walls:[]};
  const lamps=lightFixtures(room);
  assert.ok(lamps.every(l=>l.kind==='sconce'&&(l.x===53||l.x===747)));
  assert.deepEqual(lamps.slice(0,2).map(l=>l.y),[42,221]);
  assert.equal(lightFixtures({...room,gateOpen:true}).filter(l=>l.kind==='gate').length,1);
  assert.equal(lightFixtures({...room,hearth:{x:400,y:224}}).find(l=>l.kind==='hearth')?.groundY,230);
});
test('the moving body is lit toward the visible fixture and casts its shadow away',()=>{
  const room={index:3,width:800,height:448,bank:92,theme:'cistern' as const,walls:[]};
  const west=sampleBodyLight(room,{x:158,y:86}),east=sampleBodyLight(room,{x:660,y:86});
  assert.ok(west.x<-.4&&east.x>.2);
  assert.ok(castShadowOffset(west,40).x>8&&castShadowOffset(east,40).x< -4);
  const taller=castShadowOffset(west,68),short=castShadowOffset(west,26);
  assert.ok(Math.abs(taller.x)>Math.abs(short.x));
});
test('Descent fixtures cast equal warmth and strength across both banks',()=>{
  const room={index:-1,width:800,height:448,bank:92,theme:'descent' as const,walls:[]};
  const lamps=lightFixtures(room),left=lamps.filter(l=>l.side===-1),right=lamps.filter(l=>l.side===1);
  assert.equal(left.length,right.length);
  for(const [i,l] of left.entries()){
    assert.deepEqual(l.color,right[i].color); assert.equal(l.power,right[i].power);
    assert.equal(l.x+right[i].x,room.width); assert.equal(l.y,right[i].y);
  }
  const [west,east]=lightRoomSamples(room,[{x:145,y:85},{x:655,y:85}]);
  assert.ok(Math.abs(west-east)<1e-9);
});
test('pixel shadow pose follows strides, settles at rest and ignores teleports and repeated ticks',()=>{
  const idle=trackShadowMotion({x:100,y:100},1);
  assert.equal(shadowPose(idle).travel,0);
  const first=trackShadowMotion({x:107,y:100},1.05,idle);
  const next=trackShadowMotion({x:124,y:99},1.15,first);
  assert.ok(shadowPose(first).x>.5&&shadowPose(first).stride>.2);
  assert.ok(shadowPose(next).stride<0);
  assert.deepEqual(trackShadowMotion({x:124,y:99},1.15,next),next);
  let stationary=next;
  for(let i=1;i<=8;i++) stationary=trackShadowMotion({x:124,y:99},1.15+i*.04,stationary);
  assert.equal(shadowPose(stationary).travel,0);
  assert.equal(shadowPose(trackShadowMotion({x:600,y:270},1.55,stationary)).travel,0);
});
test('saved lighting preferences support older saves and a bounded independent brightness slider',()=>{
  assert.deepEqual(lightingPreferences(decodeGamePreferences('{"effects":false}')),{lightingMode:'atmospheric',lightingBrightness:100});
  assert.deepEqual(lightingPreferences(decodeGamePreferences('{"lighting":"clear","brightness":999}')),{lightingMode:'clear',lightingBrightness:130});
  assert.deepEqual(lightingPreferences(decodeGamePreferences('{"lighting":"bad","brightness":-1}')),{lightingMode:'atmospheric',lightingBrightness:85});
});
