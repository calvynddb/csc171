// Run: node scripts/art/env/build-env.mjs  -> public/sprites/{tiles-dungeon,tiles-water,props,pedestal-glow,title-scene,hud}.png
import { sheet, savePng } from '../paint.mjs';
import { dungeonSheet, waterSheet } from './tiles.mjs';
import { paintProp } from './props.mjs';
import { pedestalGlow, titleScene, hudKit } from './scenes.mjs';

import { paintGate } from './gate.mjs';
import './cistern.mjs';
const out = (n) => `public/sprites/${n}.png`;
savePng(sheet(32, 32, [8, 8, 8, 4, 0, 0], (c, r, f) => dungeonSheet(c, r, f)), out('tiles-dungeon'));
savePng(sheet(32, 32, [4, 4, 4, 4, 4], (c, r, f) => waterSheet(c, r, f)), out('tiles-water'));
savePng(sheet(48, 48, [8, 8], (c, r, f) => paintProp(c, r * 8 + f)), out('props'));
savePng(sheet(32, 32, [4], (c, r, f) => pedestalGlow(c, f)), out('pedestal-glow'));
savePng(titleScene(), out('title-scene'));
savePng(hudKit(), out('hud'));
savePng(sheet(64, 48, [6], (c, r, f) => paintGate(c, r, f)), out('gate'));
console.log('env sprites written');
