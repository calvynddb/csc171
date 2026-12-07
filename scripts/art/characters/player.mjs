// Player: hooded bell-diver, jade cloak, brass belt, glowing eyes. Exemplar for the other rigs.
import { Img, Mask, ramp, shade, fill, outline, hex, noise } from '../paint.mjs';

const CLOAK = ramp('#58a89a', { shadow: '#10162a', light: '#f4ffe8' }), CLOAKD = ramp('#3b7870', { shadow: '#0c1220' });
const LEATHER = ramp('#6a4a34'), BOOT = ramp('#3e2d29'), BRASS = ramp('#c89051', { light: '#fff3b0' }), SKIN = ramp('#c89a78');
const CLOTH = ramp('#7b8a86');
const EYE = hex('#a4ebce');

/** row: idle|walk|dodge|fire|death ; f frame 0..n-1 */
export function paintPlayer(img, row, f, n) {
  const W = img.w, H = img.h, t = f / n, ph = t * Math.PI * 2;
  let bob = 0, lean = 0, step = 0, crouch = 0, kick = 0, fall = 0;
  if (row === 'idle') bob = Math.round(Math.sin(ph) * 0.9);
  if (row === 'walk') { bob = -Math.abs(Math.sin(ph * 2)) * 2.4; step = Math.sin(ph); lean = 2; }
  if (row === 'dodge') { crouch = 9; lean = 4; step = 0; }
  if (row === 'fire') { kick = t < .5 ? t * 4 : (1 - t) * 4; lean = -kick * .6; }
  if (row === 'death') { fall = Math.min(1, t * 1.4); }
  const cx = 32 + lean - fall * 3, fy = 58;
  const hipY = fy - 17 + crouch + bob + fall * 12, shY = hipY - 12 + fall * 3;

  const body = new Img(W, H);
  const cape = new Mask(W, H), legs = new Mask(W, H), legs2 = new Mask(W, H), torso = new Mask(W, H), hood = new Mask(W, H),
    face = new Mask(W, H), arm = new Mask(W, H), arm2 = new Mask(W, H), belt = new Mask(W, H), boots = new Mask(W, H), pouch = new Mask(W, H), trim = new Mask(W, H);

  // Cloak back panel streams opposite to movement; flutters with phase.
  const flow = (row === 'walk' ? -3 : -1) + Math.sin(ph + 1) * 1.4;
  cape.poly([[cx - 6, shY - 2], [cx + 3, shY - 2], [cx + 2 + flow * .4, hipY + 6], [cx - 8 + flow, fy - 3 + fall * 4 - crouch * .3], [cx - 14 + flow * 1.3, fy - 6 - crouch * .3], [cx - 10, hipY]]);
  // frayed hem
  for (let i = 0; i < 5; i++) cape.rect(cx - 14 + flow * 1.2 + i * 2.6, fy - 6 - crouch * .3, cx - 13 + flow * 1.2 + i * 2.6, fy - 3 - (i % 2) * 2 - crouch * .3 + fall * 4);

  // Legs.
  const sw = step * 7, lift1 = Math.max(0, step) * 2.2, lift2 = Math.max(0, -step) * 2.2;
  legs.limb(cx - 2, hipY, 3, cx - 3 + sw, fy - 3 - lift1 + fall * 2, 2.4);
  legs2.limb(cx + 3, hipY, 3, cx + 4 - sw, fy - 3 - lift2 + fall * 2, 2.4);
  boots.limb(cx - 3 + sw, fy - 5 - lift1 + fall * 2, 2.8, cx - 1 + sw, fy - 1 - lift1 + fall * 2, 3); boots.rect(cx - 1 + sw, fy - 3 - lift1 + fall * 2, cx + 3 + sw, fy - lift1 + fall * 2);
  boots.limb(cx + 4 - sw, fy - 5 - lift2 + fall * 2, 2.8, cx + 6 - sw, fy - 1 - lift2 + fall * 2, 3); boots.rect(cx + 5 - sw, fy - 3 - lift2 + fall * 2, cx + 9 - sw, fy - lift2 + fall * 2);

  // Torso: leather jerkin under cloak, shoulders wide.
  torso.poly([[cx - 6, shY], [cx + 7, shY], [cx + 8, shY + 3], [cx + 6, hipY + 2], [cx - 5, hipY + 2], [cx - 7, shY + 3]]);
  belt.rect(cx - 6, hipY - 2, cx + 7, hipY + 1);
  trim.rect(cx - 1, shY + 1, cx + 1, hipY - 2);
  pouch.rect(cx + 4, hipY - 1, cx + 9, hipY + 5);

  // Hood + head.
  const hy = shY - 8 + (row === 'death' ? fall * 9 : 0);
  hood.ellipse(cx + 1, hy + 1, 7.5, 8.5);
  hood.poly([[cx - 5, hy + 6], [cx + 8, hy + 6], [cx + 9, shY + 3], [cx - 7, shY + 3]]);
  hood.poly([[cx - 8, hy - 2], [cx - 14 + flow * .5, hy + 5], [cx - 7, hy + 7]]);       // hood tail
  face.ellipse(cx + 3, hy + 2, 4.2, 5);

  // Arms: back arm holds forward for weapon, front arm bent.
  const ax = cx + 5, ay = shY + 2;
  arm.limb(ax, ay, 2.6, cx + 12 + kick * 1.5 - (row === 'dodge' ? 14 : 0), ay + 5 - kick * .6, 2.1);
  arm2.limb(cx - 5, ay, 2.4, cx - 5 - sw * .4, ay + 9, 2);

  const tex = (x, y) => (noise(x, y, 3) > .86 ? -1 : noise(x, y, 4) > .93 ? 1 : 0);
  shade(body, cape, CLOAKD, tex);
  shade(body, legs2, LEATHER); shade(body, legs, LEATHER);
  shade(body, boots, BOOT);
  shade(body, torso, LEATHER, tex);
  // jerkin lacing
  fill(body, trim, BRASS[1]);
  shade(body, belt, BRASS); body.set(cx + 1, hipY - 1, EYE);
  shade(body, pouch, LEATHER);
  shade(body, arm2, CLOAK, tex);
  shade(body, hood, CLOAK, (x, y) => tex(x, y) + (y > hy + 4 ? 0 : 0));
  // face recess
  fill(body, face, hex('#0c0f18'));
  // glowing eyes + chin
  const ey = hy + 1;
  for (const ex of [cx + 3, cx + 6]) { body.set(ex, ey, hex('#e8fff4')); body.set(ex + 1, ey, EYE); body.set(ex, ey + 1, [...EYE.slice(0, 3), 120]); }
  body.set(cx + 3, ey - 1, [...EYE.slice(0, 3), 110]); body.set(cx + 6, ey - 1, [...EYE.slice(0, 3), 110]);
  shade(body, arm, CLOAK, tex);
  // hand
  body.set(cx + 13 + kick * 1.5 - (row === 'dodge' ? 14 : 0), ay + 5 - kick * .6, SKIN[2]);
  outline(body, hex('#0b0912'), false);

  // ground shadow
  const sh = new Img(W, H);
  for (let y = -3; y <= 3; y++) for (let x = -12; x <= 12; x++) if ((x / 12) ** 2 + (y / 3) ** 2 <= 1) sh.set(cx + x, fy + y, [8, 6, 16, 95]);
  img.blit(sh); img.blit(body);
  if (row === 'death' && f > n - 3) { /* settle */ }
}
