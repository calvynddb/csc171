import { sheet, savePng } from '../paint.mjs';
import { paintPlayer } from './player.mjs';
const rows = ['idle', 'walk', 'dodge', 'fire', 'death'];
savePng(sheet(64, 64, rows.map(() => 12), (c, r, f, n) => paintPlayer(c, rows[r], f, n)), 'public/sprites/player.png');
