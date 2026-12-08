// Renders rig actors in headless Edge.
// Usage: node scripts/art/rig3d/build.mjs <id...|all> [--install]
// Writes production/qa/evidence/sprites/rig3d/<id>.png (sheet) and <id>-view.png (zoomed review).
// --install also writes public/sprites/<id>.png and its manifest.json entry. Run installs one at a time.
import { chromium } from 'playwright-core';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = 'production/qa/evidence/sprites/rig3d';
const DIR = 'scripts/art/rig3d';
const EDGE = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
const install = process.argv.includes('--install');
let ids = process.argv.slice(2).filter(a => !a.startsWith('--'));
const equipped = ['echo','reed','fan','lance','mortar','chakram'].map(weapon => `player-${weapon}`);
if (ids[0] === 'all') ids = [...readdirSync(`${DIR}/actors`).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)), ...equipped];
ids = ids.flatMap(id => id === 'equipped' ? equipped : [id]);
if (!ids.length) throw new Error('usage: build.mjs <id...|all> [--install]');

mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: EDGE, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage();
page.on('pageerror', e => console.error('page error:', e.message));
await page.route('http://rig.local/**', route => {
  const path = new URL(route.request().url()).pathname;
  const file = path.startsWith('/three.') ? `node_modules/three/build${path}` :
    path === '/renewed-3d/weapons.js' ? 'scripts/art/renewed-3d/weapons.js' : `${DIR}${path}`;
  return path !== '/' && existsSync(file)
    ? route.fulfill({ contentType: 'text/javascript', body: readFileSync(file) })
    : route.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset=utf-8>' });
});
await page.goto('http://rig.local/');
await page.addScriptTag({type:'importmap',content:JSON.stringify({imports:{three:'/three.module.js'}})});

for (const id of ids) {
  const result = await page.evaluate(async id => {
    const core = await import('/core.js');
    const actor = id.startsWith('player-') ? (await import('/equipped.js')).equipped(id) : (await import(`/actors/${id}.js`)).default;
    const out = core.renderActor(actor);
    // Review image: every row facing south-east, then idle in all 8 directions, 4x.
    const sheet = await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = out.url; });
    const [w, h] = out.cell, zoom = 4;
    const view = document.createElement('canvas');
    view.width = w * core.FRAMES * zoom;
    view.height = h * (out.rows.length + 1) * zoom;
    const x = view.getContext('2d');
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#34403f';
    x.fillRect(0, 0, view.width, view.height);
    out.rows.forEach((_, r) => x.drawImage(sheet, 0, (r * 8 + 1) * h, w * core.FRAMES, h, 0, r * h * zoom, w * core.FRAMES * zoom, h * zoom));
    for (let d = 0; d < 8; d++) x.drawImage(sheet, 0, d * h, w, h, d * w * zoom, out.rows.length * h * zoom, w * zoom, h * zoom);
    return { ...out, view: view.toDataURL('image/png'), frames: core.FRAMES, pixel: core.PIXEL };
  }, id);
  const png = url => Buffer.from(url.split(',')[1], 'base64');
  writeFileSync(`${OUT}/${id}.png`, png(result.url));
  writeFileSync(`${OUT}/${id}-view.png`, png(result.view));
  if (install) {
    writeFileSync(`public/sprites/${id}.png`, png(result.url));
    const path = 'public/sprites/manifest.json';
    const manifest = JSON.parse(readFileSync(path, 'utf8'));
    manifest[id] = {
      file: `${id}.png`, cell: result.cell, anchor: result.foot, facing: 'right', rows: result.rows,
      frames: Object.fromEntries(result.rows.map(r => [r, result.frames])), dirs: 8, scale: result.pixel, baked: true, hands: result.hands,
    };
    writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`);
  }
  console.log(id, `cell ${result.cell} rows ${result.rows.length}`, result.clipped.length ? `CLIPPED ${result.clipped.length}: ${result.clipped.slice(0, 5)}` : 'ok');
}
await browser.close();
