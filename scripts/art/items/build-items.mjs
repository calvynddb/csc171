// node scripts/art/items/build-items.mjs [--preview]  -> public/sprites/<sheet>.png
import { sheet, savePng, upscale, Img, hex } from '../paint.mjs';
const PRE = process.argv.includes('--preview'), SCR = (process.env.TEMP || process.env.TMPDIR || '.') + '/';
const only = process.argv.filter(a => !a.startsWith('--')).slice(2);
const jobs = [];
const add = (name, cw, ch, frames, fn) => jobs.push({ name, cw, ch, frames, fn });
const { paintWeapons } = await import('./weapons.mjs');
add('weapons', 48, 48, [6, 6], paintWeapons);
try { const m = await import('./projectiles.mjs'); add('projectiles', 24, 24, [4, 4, 4, 2, 4, 4, 4, 4, 4], m.paintProjectile); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
try { const m = await import('./icons.mjs');
  add('perks', 32, 32, [4, 4, 4], m.paintPerk); add('items', 32, 32, [4, 4], m.paintItem); add('pickups', 24, 24, [4, 4, 4, 4, 4], m.paintPickup); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
try { const m = await import('./fx.mjs');
  for (const [n, cw, ch, fr] of [['fx-splash', 48, 48, [5]], ['fx-hop-shadow', 48, 24, [5]], ['fx-landing-dust', 48, 48, [5]], ['fx-hit-spark', 24, 24, [4]], ['fx-hit-player', 48, 48, [4]],
    ['fx-muzzle', 24, 24, [3, 3, 3, 3, 3, 3]], ['fx-bell-toll', 96, 96, [6]], ['fx-tide-front', 32, 48, [4]], ['fx-dissolve', 48, 48, [6]], ['fx-pickup', 48, 48, [5]], ['fx-gate-open', 64, 48, [5]]]) add(n, cw, ch, fr, m.fx[n]); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; }
for (const j of jobs) {
  if (only.length && !only.includes(j.name)) continue;
  const s = sheet(j.cw, j.ch, j.frames, (cell, r, f, n) => j.fn(cell, r, f, n));
  if (PRE) { const bg = new Img(s.w, s.h); for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) bg.set(x, y, ((x >> 3) + (y >> 3)) & 1 ? hex('#4a4640') : hex('#423e39')); bg.blit(s); savePng(upscale(bg, Math.max(2, Math.floor(1000 / s.w))), SCR + j.name + '.png'); }
  else savePng(s, `public/sprites/${j.name}.png`);
  console.log(j.name, s.w + 'x' + s.h);
}
