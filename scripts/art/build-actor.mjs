// node scripts/art/build-actor.mjs <id> [--out <new-file.png>]
import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { resolve, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Img, savePng } from './paint.mjs';
import { nearestColor } from './palette.mjs';
import { parseMap, composeParts, selectiveOutline, validateFrame } from './pixmap.mjs';
import { frameParams, finish } from './characters/_rig.mjs';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const manifest = JSON.parse(readFileSync(resolve(root, 'public/sprites/manifest.json'), 'utf8'));
export function actorSpec(id) {
  if (!/^[A-Za-z][A-Za-z0-9-]*$/.test(id) || !Object.hasOwn(manifest, id) || !manifest[id].baked) throw new Error(`Unknown actor: ${id}`);
  return manifest[id];
}
export async function loadActor(id) {
  actorSpec(id);
  return import(pathToFileURL(resolve(root, 'scripts/art/actors', `${id}.mjs`)).href);
}

export function renderActor(id, actor) {
  const spec = actorSpec(id), { parts, poses } = actor;
  if (!parts || !poses) throw new Error('Actor must export parts and poses');
  for (const map of Object.values(parts)) parseMap(map);
  if (actor.shadow !== undefined && (!Number.isInteger(actor.shadow) || actor.shadow < 0)) throw new Error('Shadow radius must be a nonnegative integer');
  if (Object.keys(poses).some(row => !spec.rows.includes(row))) throw new Error('Pose table has a row absent from the manifest');
  const [w, h] = spec.cell, cells = {}, bodies = {};
  const sheet = new Img(Math.max(...Object.values(spec.frames)) * w, spec.rows.length * h);
  spec.rows.forEach((row, r) => {
    const entries = poses[row], count = spec.frames[row];
    if (!Array.isArray(entries) || !entries.length || entries.some(p => !Number.isInteger(p.hold) || p.hold < 1) || entries.reduce((n, p) => n + p.hold, 0) !== count) throw new Error(`${id}/${row}: holds must total ${count} frames`);
    cells[row] = []; bodies[row] = [];
    let f = 0;
    for (const pose of entries) {
      const body = composeParts(w, h, parts, pose.layers);
      validateFrame(body, `${id}/${row} authored pose`);
      selectiveOutline(body);
      for (let hold = 0; hold < pose.hold; hold++, f++) {
        const params = frameParams(row, f, count), cell = new Img(w, h);
        // Poses own hop/squash offsets; keep map transforms on the integer grid.
        params.lift = 0;
        finish(cell, body, params, ...spec.anchor, { flatten: false, pixelMap: true, paletteColor: nearestColor, shadow: actor.shadow ?? Math.round(w / 5) });
        validateFrame(cell, `${id}/${row}/${f}`);
        cells[row].push(cell); bodies[row].push(body);
        sheet.blit(cell, f * w, r * h);
      }
    }
  });
  return { spec, sheet, cells, bodies };
}

export function writeActor(id, rendered, out = resolve(root, 'public/sprites', actorSpec(id).file)) {
  out = resolve(out);
  if (existsSync(out)) throw new Error(`Refusing to overwrite ${out}; choose a new --out path`);
  // Also catch an existing public PNG reached through a directory symlink.
  if (existsSync(dirname(out)) && existsSync(resolve(realpathSync(dirname(out)), basename(out)))) throw new Error(`Refusing to overwrite ${out}`);
  savePng(rendered.sheet, out);
  return out;
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [id, flag, out, ...extra] = process.argv.slice(2);
    if (!id || extra.length || (flag && (flag !== '--out' || !out))) throw new Error('Usage: node scripts/art/build-actor.mjs <id> [--out <new-file.png>]');
    const rendered = renderActor(id, await loadActor(id));
    console.log(writeActor(id, rendered, out));
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
