// Diver: brass-helmet deep-sea diver with harpoon gun, hose and weighted boots.
import { Img, Mask, ramp, shade, fill, hex, noise } from '../paint.mjs';
import { pose, finish, bubbles, mixc, RUST } from './enemy-common.mjs';

const SUIT = ramp('#5b78b8', { shadow: '#0e1636' }), SUITD = ramp('#3d527f', { shadow: '#0a1024' });
const STEEL = ramp('#7a838a', { shadow: '#12182a' }), BRASS = ramp('#c89051', { light: '#fff3b0', shadow: '#2a1822' });
const BOOT = ramp('#4a4448', { shadow: '#0c0a18' }), RUBBER = ramp('#35504f', { shadow: '#0a1218' });
const MINT = hex('#a4ebce'), MINTD = hex('#3f8f85'), GLINT = hex('#fff1cd');
const tex = (x, y) => (noise(x, y, 3) > 0.86 ? -1 : noise(x, y, 4) > 0.94 ? 1 : 0);

export function paintDiver(img, row, f, n) {
  const p = pose(row, f, n), W = img.w, H = img.h, fy = 58, { wind, strike: str, slump: sl } = p;
  const body = new Img(W, H);
  const cx = 31 - str * 2 + p.shake * 0.8;
  const hipY = fy - 15 + p.bob + sl * 2, shY = hipY - 14 + sl * 3;
  const upX = cx - sl * 5 - str * 1.5 + wind * 1.5, hy = shY - 8 + sl * 2;
  const sw = p.step * 4, l1 = Math.max(0, p.step) * 3, l2 = Math.max(0, -p.step) * 3;
  const hose = new Mask(W, H), legsB = new Mask(W, H), legsF = new Mask(W, H), boots = new Mask(W, H), tank = new Mask(W, H), torso = new Mask(W, H),
    plate = new Mask(W, H), belt = new Mask(W, H), helm = new Mask(W, H), ring = new Mask(W, H), prt = new Mask(W, H), glass = new Mask(W, H),
    arm = new Mask(W, H), gun = new Mask(W, H), band = new Mask(W, H), bolt = new Mask(W, H);

  // hose: from helmet back, loops down; goes taut when winding up
  const amp = 1 - wind * 0.85, hx0 = upX - 10, hy0 = hy + 3, hx1 = cx - 14, hy1 = fy - 3;
  let px = hx0, py = hy0;
  for (let i = 1; i <= 16; i++) { const u = i / 16, x = hx0 + (hx1 - hx0) * u - Math.sin(u * Math.PI) * 4 * amp + Math.sin(p.ph + u * 3) * 1 * amp, y = hy0 + (hy1 - hy0) * u + Math.sin(u * Math.PI * 2) * 1.5 * amp; hose.limb(px, py, 1.5, x, y, 1.5); px = x; py = y; }
  // legs + boots
  legsB.limb(cx + 3, hipY - 1, 4, cx + 3 - sw, fy - 8 - l2, 3.6);
  legsF.limb(cx - 4, hipY - 1, 4, cx - 4 + sw, fy - 8 - l1, 3.6);
  boots.ellipse(cx + 5 - sw, fy - 3 - l2, 6.5, 3.4); boots.rect(cx + 0 - sw, fy - 8 - l2, cx + 7 - sw, fy - 5 - l2);
  boots.ellipse(cx - 2 + sw, fy - 3 - l1, 6.5, 3.4); boots.rect(cx - 7 + sw, fy - 8 - l1, cx + 0 + sw, fy - 5 - l1);
  // torso, backpack tank, chest plate, belt
  torso.poly([[upX - 9, shY], [upX + 9, shY], [cx + 10, hipY], [cx - 10, hipY]]); torso.ellipse(upX, shY + 1, 10, 3);
  tank.rect(upX - 15, shY + 2, upX - 8, hipY - 2); tank.ellipse(upX - 11.5, shY + 2, 3.5, 2); tank.ellipse(upX - 11.5, hipY - 2, 3.5, 2);
  plate.poly([[upX - 4, shY + 3], [upX + 8, shY + 3], [upX + 8, hipY - 5], [upX - 4, hipY - 5]]);
  belt.rect(cx - 10, hipY - 3, cx + 10, hipY + 1);
  // helmet
  helm.ellipse(upX + 1, hy, 10, 10); ring.ellipse(upX, shY - 1, 10.5, 3.2);
  prt.ellipse(upX + 6, hy + 0.5, 6, 6.5); glass.ellipse(upX + 6, hy + 0.5, 4.3, 4.8);
  // arm + harpoon gun
  const hx = upX + 15 - str * 2 + wind * 1, hyd = shY + 9 + sl * 5 - wind * 6 - str * 1;
  arm.limb(upX + 7, shY + 4, 3.2, hx - 3, hyd, 3);
  const gy = hyd - 1, gx0 = hx - 6, gx1 = hx + 13 - str * 1, gy1 = gy - 2 - wind * 3 + str * 0;
  gun.limb(gx0, gy + 1, 2.2, gx1, gy1, 1.7); gun.rect(gx0 - 1, gy - 1, gx0 + 3, gy + 5);
  band.rect(hx + 3, gy - 2.5 - wind * 0.9, hx + 5, gy + 2);
  if (str > 0.05) { const bl = str * 20; bolt.line(gx1 + 1, gy1, gx1 + 1 + bl, gy1, 0.55); bolt.line(gx1 + bl, gy1, gx1 + bl + 3, gy1, 1); }

  shade(body, hose, RUBBER, (x, y) => ((x + y) % 4 === 0 ? -1 : 0));
  shade(body, legsB, SUITD, tex); shade(body, boots, BOOT, tex); shade(body, legsF, SUIT, tex);
  shade(body, tank, STEEL, tex);
  shade(body, torso, SUIT, (x, y) => tex(x, y) + (((x + y * 2) % 7 === 0) ? -1 : 0));
  shade(body, plate, SUITD, tex);
  shade(body, belt, BRASS); for (let x = cx - 8; x < cx + 9; x += 4) body.set(x, hipY - 1, BRASS[0]);
  shade(body, arm, SUIT, tex);
  shade(body, ring, BRASS); shade(body, helm, BRASS, (x, y) => (noise(x, y, 5) > 0.9 ? -1 : 0));
  // helmet rivets + porthole ring
  for (let a = 0; a < 7; a++) { const an = -1.9 + a * 0.55; body.set(upX + 1 + Math.cos(an) * 8.2, hy + Math.sin(an) * 8.2, BRASS[4]); }
  shade(body, prt, STEEL);
  const gl = mixc(MINT, RUST, p.flash), gl2 = mixc(MINTD, hex('#a8402f'), p.flash);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (glass.on(x, y)) { const d = (x - (upX + 6)) + (y - hy) * 0.6; body.set(x, y, d > 2 ? gl2 : mixc(gl, GLINT, d < -2 ? 0.2 : 0)); }
  body.set(upX + 3, hy - 2, GLINT); body.set(upX + 4, hy - 3, GLINT); body.set(upX + 3, hy - 1, mixc(GLINT, gl, 0.5));
  if (p.flash > 0.3) for (const [dx, dy] of [[6, 0], [7, 1], [5, 1]]) body.set(upX + dx, hy + dy, mixc(RUST, hex('#fff1cd'), 0.4));
  shade(body, gun, STEEL); shade(body, band, BRASS);
  body.set(hx, hyd, hex('#8a6a58')); body.set(hx - 1, hyd, hex('#8a6a58'));
  fill(body, bolt, STEEL[4]);
  if (str > 0.2) { const mx = gx1 + 3, my = gy1; for (const [dx, dy, c] of [[0, 0, GLINT], [1, 0, hex('#ffd98a')], [-1, 0, GLINT], [0, -1, hex('#ffd98a')], [0, 1, hex('#ffd98a')], [2, 0, RUST]]) body.set(mx + dx, my + dy, c); }

  finish(img, body, p, { cx, shadowRx: 15 });
  if (row === 'idle' || row === 'recover') bubbles(img, upX + 7, hy - 9 - p.rise, p.t, row === 'recover' ? 5 : 2, 1, 22);
  if (row === 'death') bubbles(img, upX + 2, hy - 9 + p.dead * 20, p.t, 5, 2, 30);
  if (row === 'active') bubbles(img, upX + 6, hy - 9, p.t, 2, 3, 14);
}
