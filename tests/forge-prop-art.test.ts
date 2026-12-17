import test from 'node:test';
import assert from 'node:assert/strict';
import {SIMPLE_RELICS,FORGE_FORMS,FORGE_TUNES} from '../src/crawler/relicCatalog.ts';
import {relicPropRaster} from '../src/crawler/vfx/relicArt.ts';
import {RELIC_PROP_RASTERS} from '../src/crawler/vfx/relicProps.ts';

test('all new simple powers have distinct detailed physical objects in an exact 16×16 palette',()=>{
  const ids=Object.keys(SIMPLE_RELICS);
  assert.equal(ids.length,8);
  const signatures=ids.map(id=>relicPropRaster(id)?.join('\n'));
  assert.equal(new Set(signatures).size,8);
  for(const [id,rows] of Object.entries(RELIC_PROP_RASTERS)) {
    assert.equal(rows.length,16,id);
    assert.ok(rows.every(row=>row.length===16&&/^[.x123boytcarpmswh]+$/.test(row)),id);
    const ink=rows.join('').replaceAll('.','');
    assert.ok(ink.length>60&&new Set(ink).size>=5&&ink.includes('x'),id);
  }
});

test('forge gear resolves physical sprites only for the new forge while legacy uses glyphs',()=>{
  for(const id of [...Object.keys(FORGE_FORMS),...Object.keys(FORGE_TUNES)]){
    assert.ok(relicPropRaster(id,true),id);
    assert.equal(relicPropRaster(id),undefined,id);
  }
  for(const id of ['forgeForce','forgeCadence','forgeTune','forgeUltimate'])assert.ok(relicPropRaster(id,true),id);
});
