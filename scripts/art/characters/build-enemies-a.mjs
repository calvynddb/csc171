// Renders enemy sheets A: node scripts/art/characters/build-enemies-a.mjs  (64x64 cells, 8 rows x 12 frames)
import { sheet, savePng } from '../paint.mjs';
import { paintMudskipper } from './mudskipper.mjs';
import { paintWarden } from './warden.mjs';
import { paintCaster } from './caster.mjs';
import { paintLamprey } from './lamprey.mjs';
import { paintAcolyte } from './acolyte.mjs';

export const ROWS = ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'hop', 'land'];
const kinds = { mudskipper: paintMudskipper, warden: paintWarden, caster: paintCaster, lamprey: paintLamprey, acolyte: paintAcolyte };
for (const [k, fn] of Object.entries(kinds)) savePng(sheet(64, 64, ROWS.map(() => 12), (c, r, f, n) => fn(c, ROWS[r], f, n)), `public/sprites/${k}.png`);
console.log('wrote', Object.keys(kinds).join(','));
