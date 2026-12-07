// Writes boss, portrait, NPC and set-piece sheets into public/sprites (layouts match manifest.json).
import { sheet, savePng } from '../paint.mjs';
import { paintKeeper } from './keeper.mjs';
import { paintMatron } from './matron.mjs';
import { paintChoir } from './choir.mjs';
import { portrait } from './portraits.mjs';
import { paintShopkeeper, paintRack, paintLobbyBell, paintLobbyBoat, paintGate } from './npc.mjs';

const out = (n) => new URL('../../../public/sprites/' + n + '.png', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const BOSS = ['idle', 'walk', 'telegraph', 'active', 'recover', 'death'];
const build = (name, cw, ch, rowNames, frames, paint) => savePng(sheet(cw, ch, rowNames.map(() => frames), (c, r, f, n) => paint(c, rowNames[r], f, n)), out(name));
build('keeper', 96, 96, BOSS, 12, paintKeeper);
build('matron', 96, 96, BOSS, 12, paintMatron);
build('choir', 96, 96, BOSS, 12, paintChoir);
for (const id of ['keeper', 'matron', 'choir']) build('boss-portrait-' + id, 128, 128, ['portrait'], 1, portrait(id));
build('shopkeeper', 64, 64, ['idle', 'talk', 'happy'], 12, paintShopkeeper);
build('rack', 64, 64, ['unselected', 'selected'], 6, paintRack);
build('lobby-bell', 96, 96, ['sway'], 4, paintLobbyBell);
build('lobby-boat', 96, 64, ['static'], 1, paintLobbyBoat);
build('gate', 64, 48, ['states'], 6, paintGate);
console.log('bosses built');
