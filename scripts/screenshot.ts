// Headless review screenshots: `npm run shots`. Writes production/qa/evidence/fx-fix/NN-*.png at 1280x720.
// Drives the dev server through the DEV-only window.__btb hook (src/crawler/StripPlay.tsx).
// Shortcut: rooms are cleared with __btb.dev.clearRoom() (DEV mutation) instead of fought; the first room is fought for real.
import { chromium } from 'playwright-core';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const PORT = 4173, URL = `http://localhost:${PORT}/?seed=171`, OUT = 'production/qa/evidence/fx-fix/pixelfx';
const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
if (!exe) { console.error('No Edge/Chrome found'); process.exit(2); }
mkdirSync(OUT, { recursive: true });

const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort', '--configLoader', 'runner'], { shell: true, stdio: 'ignore' });
const killVite = () => { try { spawnSync('taskkill', ['/PID', String(vite.pid), '/T', '/F'], { stdio: 'ignore' }); } catch { /* already gone */ } };
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
let failed = '';

async function main() {
  for (let i = 0; ; i++) {
    try { if ((await fetch(URL)).ok) break; } catch { /* not up yet */ }
    if (i > 120) throw new Error('vite did not start');
    await sleep(500);
  }
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[console.${m.type()}]`, m.text()); });
    page.on('pageerror', e => console.log('[pageerror]', e.message));
    page.on('response', r => { if(r.status()>=400) console.log(`[http.${r.status()}]`,r.url()); });
    await page.goto(URL);
    await page.getByRole('button', { name: 'Descend', exact: true }).waitFor();
    await sleep(600);
    await page.screenshot({ path: `${OUT}/00-title.png` });
    await page.getByRole('button', { name: 'Descend', exact: true }).click();
    await page.waitForFunction(() => (window as any).__btb, null, { timeout: 30000 });
    const st = () => page.evaluate(() => (window as any).__btb.state());
    const shot = async (name: string) => { await page.screenshot({ path: `${OUT}/${name}.png` }); console.log('saved', name); };
    const until = async (what: string, ok: (s: any) => boolean, ms = 20000) => {
      for (const end = Date.now() + ms; Date.now() < end; await sleep(30)) { const s = await st(); if (ok(s)) return s; }
      throw new Error('timeout waiting for ' + what);
    };
    const held = new Set<string>();
    const hold = async (want: string[]) => {
      for (const k of [...held]) if (!want.includes(k)) { await page.keyboard.up(k); held.delete(k); }
      for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
    };
    const tap = async (k: string) => { await page.keyboard.down(k); await sleep(80); await page.keyboard.up(k); };
    const dbg = () => page.screenshot({ path: `${OUT}/debug-navigation.png` });
    let forceRooms = false; // DEV: keep profile.rooms>=2 while crossing so the toll can fire
    const goTo = async (x: number, y: number, tol = 12, ms = 20000, stop?: (s: any) => boolean) => {
      let last = { x: 0, y: 0 }, still = 0, side = 0, strafe = 0;
      for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) {
        if (forceRooms) await page.evaluate(() => { const b = (window as any).__btb; if (b.state().rooms < 2) b.dev.setRooms(2); });
        const s = await st(), dx = x - s.x, dy = y - s.y;
        still = Math.hypot(s.x - last.x, s.y - last.y) < 0.5 ? still + 1 : 0; last = s;
        if (still > 12 && !strafe) { side = side ? -side : (s.x < 400 ? 1 : -1); strafe = 40; still = 0; } // blocked: sidestep around the obstacle
        if (strafe > 0) { strafe--; await hold([side > 0 ? 'KeyD' : 'KeyA', 'KeyW']); continue; }
        if ((Math.abs(dx) < tol && Math.abs(dy) < tol) || stop?.(s)) { await hold([]); return s; }
        await hold([dx > 8 ? 'KeyD' : dx < -8 ? 'KeyA' : '', dy > 8 ? 'KeyS' : dy < -8 ? 'KeyW' : ''].filter(Boolean));
      }
      await hold([]); await dbg();
      throw new Error(`could not reach ${x},${y}; state ${JSON.stringify({ ...(await st()), enemies: undefined })}`);
    };

    // Lobby: equip reed rack (400,270+448), walk into the gate (400,472).
    await until('lobby', s => s.lobby && !s.paused);
    await goTo(400, 718, 20);
    await tap('KeyE');
    await until('weapon equipped', s => s.weapon);
    await goTo(400, 500, 10, 20000, s => !s.lobby);
    // 01: first fight room as soon as it plays.
    await until('first fight room', s => !s.lobby && !s.paused);
    await goTo(400, -1e9, 12, 15000, s => s.enemies.length > 0);
    await until('an enemy', s => s.enemies.length > 0);
    await shot('01-fight-room');

    // 02/03: aim at nearest enemy, hold fire until a shot and a hit land.
    const aimFire = async () => {
      const s = await st();
      const p = { x: s.x, y: s.y };
      const e = [...s.enemies].sort((a: any, b: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
      if (e) await page.mouse.move(e.screen.x, e.screen.y);
      return s;
    };
    await aimFire();
    await page.mouse.down();
    let s = await until('first shot', s => (aimFire(), s.events.shot > 0));
    await shot('02-fire');
    s = await until('a hit', s => (aimFire(), s.events.hit > 0));
    await shot('03-hit');
    await page.mouse.up();

    // Clear rooms (DEV skip) and walk north; toll fires on entering a fight room once profile.rooms>=2.
    let devRooms = false;
    for (;;) {
      s = await st();
      if (s.status === 'dead') throw new Error('player died');
      if (s.landmark === 'shrine') break;
      await sleep(250);
      await page.evaluate(() => (window as any).__btb.dev.clearRoom());
      const room = s.room;
      await until('gate open', t => t.room !== room || t.gateOpen === true, 15000);
      if (s.room >= 1 && (await st()).rooms < 2) devRooms = forceRooms = true; // after the window closes, before crossing
      await goTo(400, -1e9, 12, 30000, t => t.room !== room);
    }
    // 05/04: shrine.
    s = await until('shrine room', t => t.landmark === 'shrine' && t.gateOpen !== null);
    await sleep(500);
    await shot('05-shrine');
    const pt = s.shrinePoints[1];
    await goTo(pt.x, pt.y + 30, 14, 20000);
    await tap('KeyE');
    await until('offering used', t => t.used === true);
    await sleep(150);
    await shot('04-pickup');
    // 07: the weapon mod pop-up freezes the run until a pick.
    if (await page.locator('.mod-pick').isVisible()) { await shot('07-mod-pick'); await tap('Digit1'); await page.locator('.mod-pick').waitFor({ state: 'hidden' }); }
    // 06: toll fires on entering the next fight room once profile.rooms>=2 (shrines are not fight rooms).
    if ((await st()).rooms < 2) devRooms = forceRooms = true;
    const shrine = (await st()).room;
    await goTo(400, -1e9, 12, 30000, t => t.room !== shrine);
    await sleep(120);
    await shot('06-toll');
    console.log('toll room state', JSON.stringify({ ...(await st()), enemies: undefined }));
    if (devRooms) console.log('NOTE: profile.rooms was DEV-set to 2 (toll gate not reached legitimately)');

    // Capture dressed rooms after the existing title and mod-pick shots.
    const dressed = new Set<number>();
    const captureDressed = async () => {
      const roomState = await st();
      if (roomState.theme && !dressed.has(roomState.room)) {
        dressed.add(roomState.room);
        await shot(`08-room-${roomState.room}-${roomState.theme}${roomState.quirk ? `-${roomState.quirk}` : ''}`);
      }
    };
    await captureDressed();
    const advanceRoom = async () => {
      const roomState = await st(), room = roomState.room;
      if (roomState.landmark !== 'shrine') await page.evaluate(() => (window as any).__btb.dev.clearRoom());
      await until('gate open', t => t.room !== room || t.gateOpen === true, 15000);
      await goTo(400, -1e9, 12, 30000, t => t.room !== room);
      await sleep(160);
    };
    await advanceRoom();
    await captureDressed();
    await advanceRoom();
    await advanceRoom(); // shrine to the next fight
    await captureDressed();
    await advanceRoom();
    await captureDressed();
    // Seed 171's room index 7 is 2x: capture its live camera and its full-height scenery plate.
    const tall=await st();
    if(tall.roomHeight!==896) throw new Error(`expected a 2x room, got ${tall.roomHeight}`);
    await shot('12-room-2x-camera');
    await page.evaluate(async state=>{
      const {stripScenery}=await import('/src/crawler/art.ts');
      const plate=stripScenery(171,state.room,-1,-1,state.roomWalls,undefined,1,state.theme??undefined,state.roomHeight);
      plate.id='tall-room-capture';
      plate.style.cssText='position:fixed;left:0;top:0;z-index:99999;width:800px;height:896px';
      document.body.append(plate);
    },tall);
    await page.setViewportSize({width:1280,height:1000});
    await page.locator('#tall-room-capture').screenshot({path:`${OUT}/12-room-2x-full.png`});
    console.log('saved 12-room-2x-full');
    await page.locator('#tall-room-capture').evaluate(element=>element.remove());
    await page.setViewportSize({width:1280,height:720});
    await page.evaluate(() => (window as any).__btb.dev.goto(6));

    // Frozen render-only fixtures make every visual reachable without changing live RNG or clocks.
    const fixture = async (theme:string,kind?:string,state='warn',quirk?:string) => {
      const result=await page.evaluate(args => (window as any).__btb.dev.visualFixture(...args),[theme,kind,state,quirk]);
      if(!result) throw new Error('visual fixture requires an active room');
      if(kind && result.states.some((actual:string)=>actual!==state)) throw new Error(`${kind}: expected ${state}, got ${result.states}`);
      await sleep(180);
      const after=await st();
      if(after.tick!==result.simulationTick) throw new Error('render fixture advanced the simulation');
      return result;
    };
    for(const theme of ['market','archive','cistern','foundry','crypt','boiler']) {
      await fixture(theme); await shot(`08-room-theme-${theme}`);
    }
    for(const kind of ['spikes','steam','jet','crumble','clapper']) {
      // Clappers are continuously active in trapState; there is no simulated warning phase.
      for(const state of kind==='clapper'?['active']:['warn','active']) {
        await fixture('cistern',kind,state); await shot(`09-trap-${kind}-${state}`);
      }
    }
    console.log('NOTE: clapper is continuously active; no warning state exists');
    for(const [kind,state] of [['steam','warn'],['jet','active'],['clapper','active']]) {
      await fixture('archive',kind,state,'dark'); await shot(`10-dark-${kind}-${state}`);
    }
    for(const quirk of ['lowTide','echo']) {
      await fixture('boiler',undefined,'warn',quirk); await shot(`10-quirk-${quirk}`);
    }
    // Real effects on frozen copies: the live run's tick, RNG and entities stay untouched.
    const effects:Record<string,string[]>={weapon:['echo','reed','fan','lance','mortar','chakram'],impact:['all'],entry:['splash','land'],
      item:['tideDraught','tideWard','smokeLantern','anchorMine','drowningBell','lanternFish','cursedPearl','pearlMagnet','blinkShell'],
      boss:['quake','ringIn','spit','riptide','canon','chord'],bossDeath:['keeper','matron','choir'],clear:['room']};
    for(const [kind,details] of Object.entries(effects)) for(const detail of details) {
      const result=await page.evaluate(args=>(window as any).__btb.dev.effectFixture(...args),[kind,detail]);
      if(!result) throw new Error(`effect fixture failed: ${kind}/${detail}`);
      await sleep(kind==='weapon'?30:kind==='item'||kind==='clear'?350:120);
      await shot(`13-fx-${kind}-${detail}`);
      if((await st()).tick!==result.simulationTick) throw new Error('effect fixture advanced live simulation');
    }
    await page.goto(`http://localhost:${PORT}/?gallery`);
    await page.setViewportSize({width:1280,height:1200});
    await page.waitForFunction(()=>document.querySelector<HTMLCanvasElement>('canvas.gallery')?.dataset.ready==='true');
    await shot('11-gallery-all-rows');
  } finally { await browser.close(); }
}

main().catch(e => { failed = String(e); console.error('FAIL:', failed); }).finally(() => { killVite(); process.exit(failed ? 1 : 0); });
