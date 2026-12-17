import test from 'node:test';
import assert from 'node:assert/strict';
import {relicMotif,paintRelicIcon,paintRelicPedestal} from '../src/crawler/vfx/relicArt.ts';
import {RELICS,FORGE_FORMS,FORGE_TUNES,forgeForms,forgeTunes} from '../src/crawler/relicCatalog.ts';

test('all twenty shrine powers have individually authored core motifs',()=>{
  assert.equal(Object.keys(RELICS).length,20);
  assert.equal(new Set(Object.keys(RELICS).map(id=>relicMotif(id))).size,20);
});

test('every true weapon has two form and two tuning badges drawn to one fixed pixel grid',()=>{
  assert.equal(Object.keys(FORGE_FORMS).length,12);
  assert.equal(Object.keys(FORGE_TUNES).length,12);
  for(const weapon of ['echo','reed','fan','lance','mortar','chakram'] as const) {
    const options=[['form',forgeForms(weapon)],['tuning',forgeTunes(weapon)]] as const;
    for(const [kind,choices] of options) {
      assert.equal(choices.length,2);
      assert.equal(new Set(choices.map(c=>relicMotif(c.id,kind))).size,2);
      for(const candidate of choices){
        let count=0;
        const c={save(){},restore(){},translate(){},scale(){},fillRect(x:number,y:number,w:number,h:number) {
          count++; assert.ok(x>=0&&y>=0&&x+w<=24&&y+h<=24,candidate.id);
        }};
        paintRelicIcon(c as unknown as CanvasRenderingContext2D,candidate.id,12,12,1,{kind,palette:candidate.palette});
        assert.ok(count>5);
      }
    }
  }
});

test('reduced motion altar stays fixed over time while animated altar takes discrete steps',()=>{
  const pose=(time:number,motion:boolean)=>{
    const moved:number[][]=[];
    const c={save(){},restore(){},translate(x:number,y:number){moved.push([x,y]);},scale(){},fillRect(){},beginPath(){},ellipse(){},fill(){},lineTo(){},moveTo(){},closePath(){}};
    paintRelicPedestal(c as unknown as CanvasRenderingContext2D,200,180,{kind:'shrine',id:'anchorStep'},time,motion);
    return moved;
  };
  assert.deepEqual(pose(0,false),pose(1.6,false));
  assert.notDeepEqual(pose(0,true),pose(1.6,true));
});

