// Renders diver/siltMortar/mirrorCrab/netWeaver/swarmling sheets: 12 frames x 8 rows -> public/sprites/<kind>.png
import { sheet, savePng } from '../paint.mjs';
import { paintDiver } from './diver.mjs';
import { paintSiltMortar } from './siltMortar.mjs';
import { paintMirrorCrab } from './mirrorCrab.mjs';
import { paintNetWeaver } from './netWeaver.mjs';
import { paintSwarmling } from './swarmling.mjs';
const rows = ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'hop', 'land'];
const jobs = [['diver', 64, paintDiver], ['siltMortar', 64, paintSiltMortar], ['mirrorCrab', 64, paintMirrorCrab], ['netWeaver', 64, paintNetWeaver], ['swarmling', 32, paintSwarmling]];
for (const [kind, c, fn] of jobs) savePng(sheet(c, c, rows.map(() => 12), (img, r, f, n) => fn(img, rows[r], f, n)), `public/sprites/${kind}.png`);
