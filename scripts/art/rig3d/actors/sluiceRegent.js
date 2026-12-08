// Boss: the Sluice Regent. A tall gate-knight with a sluice crest, one broad gate shield and a hooked sluice key.
import { THREE, TAU, ball, box, glow, group, lerp, mesh, ring, span, tube } from '../core.js';

const TEAL = ['#0d2a33', '#16505a', '#227076', '#3d9c94'];
const DEEP = ['#08181f', '#0f323b', '#184c55', '#287078'];
const IRON = ['#1c2230', '#343e54', '#56667e', '#8c9eb6'];
const EYE = '#9ff5ee';

// Surcoat profile [radius, height] below the belt.
const COAT = [[9, 3], [10.5, -4], [12.5, -14], [15.5, -26]];

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 48, 0);
  mesh(hips, new THREE.LatheGeometry(COAT.map(([r, y]) => new THREE.Vector2(r, y)), 14), TEAL).scale.z = 0.82;
  mesh(hips, box(6.5, 25, 1.5), DEEP, 0, -12, 11).rotation.x = -0.2;
  mesh(hips, tube(10, 10, 3.6), 'brass', 0, 3, 0).scale.z = 0.84;

  const body = group(hips, 0, 4, 0);
  mesh(body, tube(12, 8.5, 31), TEAL, 0, 15, 0).scale.z = 0.76;
  mesh(body, ball(11), IRON, 0, 24, 2).scale.set(1.1, 0.9, 0.72);
  mesh(body, box(2.6, 22, 1.6), 'brass', 0, 11, 8.6);
  mesh(body, tube(6.5, 11, 6), IRON, 0, 33, 0).scale.z = 0.85;
  mesh(body, box(15, 30, 2), DEEP, 0, 17, -9.5).rotation.x = 0.08;

  const head = group(body, 0, 43, 1);
  mesh(head, ball(7.2), IRON).scale.set(0.95, 1.12, 0.95);
  mesh(head, box(11, 4.6, 2), 'dark', 0, -0.4, 6.4);
  const eyes = group(head, 0, -0.4, 7.8);
  mesh(eyes, box(8.5, 2.2, 1), glow(EYE));
  // Sluice-gate crest: tall middle blade, two prongs and a crossbar.
  const crest = group(head, 0, 7, -0.5);
  mesh(crest, box(4, 20, 7), 'brass', 0, 8, 0);
  for (const x of [-8, 8]) mesh(crest, box(3, 12, 4), 'brass', x, 5, 0);
  mesh(crest, box(19, 3, 4.5), 'brass', 0, 2, 0);

  const arm = side => {
    const shoulder = group(body, side * 13.5, 29, 0);
    mesh(shoulder, ball(7.5), IRON, side * 1, 0.5, 0).scale.set(1.05, 0.85, 1.05);
    mesh(shoulder, ring(6.6, 1), 'brass', side * 1, -2.5, 0).rotation.x = Math.PI / 2;
    mesh(shoulder, tube(4, 3.5, 17), TEAL, 0, -9, 0);
    const elbow = group(shoulder, 0, -18, 0);
    mesh(elbow, ball(3.8), IRON);
    mesh(elbow, tube(4.4, 3.4, 16), IRON, 0, -8, 0);
    const hand = group(elbow, 0, -18, 0);
    mesh(hand, ball(4), DEEP);
    return { shoulder, elbow, hand };
  };
  const armR = arm(-1), armL = arm(1);

  // Gate shield: arched teal slab, brass rim and two bands; thick enough to read edge-on.
  const shield = group(body);
  mesh(shield, box(30, 48, 6), DEEP, 0, -4, 0);
  const arch = mesh(shield, new THREE.CylinderGeometry(16, 16, 6, 18, 1, false, Math.PI / 2, Math.PI), DEEP, 0, 20, 0);
  arch.rotation.x = Math.PI / 2;
  arch.scale.z = 0.7;
  const archRim = mesh(shield, new THREE.TorusGeometry(16, 2, 6, 18, Math.PI), 'brass', 0, 20, 0);
  archRim.scale.y = 0.7;
  for (const x of [-16, 16]) mesh(shield, box(3.6, 49, 8.4), 'brass', x, -4, 0);
  mesh(shield, box(35, 3.8, 8.4), 'brass', 0, -29, 0);
  for (const y of [-12, 10]) mesh(shield, box(30, 3.4, 7.6), 'brass', 0, y, 0);
  mesh(shield, ball(3), glow(EYE), 0, -1, 3.5).scale.z = 0.5;

  // Sluice key held like a halberd: bow on top, hooked bit pointing forward.
  const key = group(armR.hand);
  mesh(key, tube(1.8, 1.8, 66), 'brass', 0, 3, 0);
  mesh(key, ring(5.5, 1.7), 'brass', 0, 41, 0);
  mesh(key, box(5, 6, 19), 'brass', 0, 30, 9);
  mesh(key, box(5, 13, 5), 'brass', 0, 23, 16);
  mesh(key, box(5, 5, 9), IRON, 0, 20, 5);
  mesh(key, ball(3), IRON, 0, -31, 0);

  const leg = side => {
    const hip = group(hips, side * 6.5, -2, 0);
    mesh(hip, tube(5, 4.2, 22), DEEP, 0, -11, 0);
    const knee = group(hip, 0, -22, 0);
    mesh(knee, ball(4.8), IRON, 0, 0, 0.5);
    mesh(knee, tube(4.6, 3.8, 20), IRON, 0, -10, 0);
    mesh(knee, box(9, 4.5, 14), IRON, 0, -21, 2.5);
    mesh(knee, box(9.4, 2, 3), 'brass', 0, -21, 8.6);
    return { hip, knee };
  };
  const legR = leg(-1), legL = leg(1);
  return { root, hips, body, head, crest, eyes, armR, armL, shield, key, legR, legL };
}

// kp = key pitch in model space (positive leans the bow forward); s* = shield position and turn.
const IDLE = {
  hy: 48, lean: 0.05, twist: 0, nod: 0, sx: 21, sy: 15, sz: 14, sry: 0.45, srx: 0, srz: 0,
  rSx: -0.3, rSz: -0.3, rEx: -0.6, lSx: -0.5, lSz: 0.34, lEx: -0.8, kp: 0.1,
  rHx: -0.1, rKx: 0.16, lHx: -0.1, lKx: 0.16, eye: 1, crest: 0,
};
const TELEGRAPH = {
  ...IDLE, hy: 43, lean: 0.18, twist: -0.65, nod: 0.1, sx: -6, sy: 17, sz: 18, sry: -0.55, srz: -0.2,
  rSx: 0.7, rSz: -0.5, rEx: -0.5, lSx: -1.35, lSz: -0.35, lEx: -0.9, kp: -0.9,
  rHx: 0.35, rKx: 0.7, lHx: -0.7, lKx: 0.85, eye: 2.1, crest: -0.12,
};
const STRIKE = {
  ...IDLE, hy: 42, lean: 0.34, twist: 0.7, nod: -0.05, sx: 27, sy: 22, sz: 22, sry: 0.7, srz: 0.18,
  rSx: -1.1, rSz: -0.5, rEx: -0.2, lSx: -1.5, lSz: 0.75, lEx: -0.1, kp: 1.2,
  rHx: -0.85, rKx: 0.95, lHx: 0.45, lKx: 0.45, eye: 1.7, crest: 0.2,
};
const SAG = { ...IDLE, hy: 45, lean: 0.3, nod: 0.3, sy: 6, sz: 18, kp: 0.5, rKx: 0.4, lKx: 0.4, rHx: -0.3, lHx: -0.3 };
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)]));

function apply(m, p) {
  m.root.rotation.set(0, 0, 0);
  m.hips.position.set(0, p.hy, 0);
  m.body.rotation.set(p.lean, p.twist, 0);
  m.head.rotation.set(p.nod, -p.twist * 0.6, 0);
  m.crest.rotation.set(p.crest, 0, 0);
  m.eyes.scale.set(1, Math.max(0.001, p.eye), 1);
  m.shield.position.set(p.sx, p.sy, p.sz);
  m.shield.rotation.set(p.srx, p.sry, p.srz);
  m.armR.shoulder.rotation.set(p.rSx, 0, p.rSz);
  m.armR.elbow.rotation.set(p.rEx, 0, 0);
  m.armL.shoulder.rotation.set(p.lSx, 0, p.lSz);
  m.armL.elbow.rotation.set(p.lEx, 0, 0);
  m.key.rotation.set(p.kp - p.lean - p.rSx - p.rEx, 0, -p.rSz);
  m.legR.hip.rotation.set(p.rHx, 0, -0.07);
  m.legR.knee.rotation.set(p.rKx, 0, 0);
  m.legL.hip.rotation.set(p.lHx, 0, 0.07);
  m.legL.knee.rotation.set(p.lKx, 0, 0);
  m.grounded = [m.legR.knee, m.legL.knee];
}

const ROWS = {
  idle(t) {
    const s = Math.sin(t * TAU), lag = Math.sin(t * TAU - 1.2);
    return { ...IDLE, hy: 48 + s * 1.5, lean: 0.05 + s * 0.03, sy: 15 + lag * 1.8, crest: lag * 0.08, nod: -lag * 0.05, rKx: 0.16 - s * 0.06, lKx: 0.16 - s * 0.06 };
  },
  walk(t) {
    const p = t * TAU, s = Math.sin(p);
    return {
      ...IDLE, hy: 48 - Math.abs(Math.cos(p)) * 1.6, lean: 0.16, twist: s * 0.12, sy: 15 + Math.sin(p * 2 - 1) * 1.8,
      rHx: -0.1 - s * 0.55, rKx: 0.2 + Math.max(0, Math.cos(p)) * 0.9, lHx: -0.1 + s * 0.55, lKx: 0.2 + Math.max(0, -Math.cos(p)) * 0.9,
      rSx: -0.3 + s * 0.2, kp: 0.15 + s * 0.12, crest: Math.sin(p * 2 - 1.5) * 0.08,
    };
  },
  telegraph(t) {
    const p = mix(IDLE, TELEGRAPH, span(t, 0, 0.7));
    p.lean += Math.sin(t * 40) * 0.01 * span(t, 0.72, 1);
    return p;
  },
  active(t) {
    const swing = span(t, 0, 0.24), settle = span(t, 0.24, 0.75);
    const p = mix(TELEGRAPH, STRIKE, swing);
    p.sz += Math.sin(swing * Math.PI) * 14;
    p.twist += Math.sin(settle * Math.PI) * 0.28;
    p.lean += Math.sin(settle * Math.PI) * 0.14;
    p.hy -= Math.sin(settle * Math.PI) * 3;
    return p;
  },
  recover(t) {
    return t < 0.45 ? mix(STRIKE, SAG, span(t, 0, 0.4)) : mix(SAG, IDLE, span(t, 0.55, 1));
  },
  death(t) {
    const jolt = span(t, 0, 0.15) * (1 - span(t, 0.15, 0.35)), knees = span(t, 0.22, 0.52), drop = span(t, 0.45, 0.75), fall = span(t, 0.65, 0.95);
    const p = { ...IDLE };
    p.hy = lerp(48, 28, knees);
    p.lean = 0.05 - jolt * 0.35 + knees * 0.15 + fall * 0.7;
    p.nod = -jolt * 0.4 + fall * 0.5;
    p.rHx = p.lHx = lerp(-0.1, -0.15, knees);
    p.rKx = p.lKx = lerp(0.16, 1.65, knees);
    // The shield slips from the arm and falls flat in front.
    p.sx = lerp(21, 15, drop);
    p.sy = lerp(15, -12, drop);
    p.sz = lerp(14, 34, drop);
    p.srx = lerp(0, 1.5 - p.lean, drop);
    p.lSx = lerp(-0.5, -0.9, fall);
    p.rSx = lerp(-0.3, -0.7, knees);
    p.kp = lerp(0.1, 1.45, drop);
    p.crest = fall * 0.3;
    p.eye = 1 + jolt - span(t, 0.6, 0.9) * 2;
    return p;
  },
};

const ALT_LOAD={...IDLE, hy:43, lean:.1, twist:-.50, sx:13, sy:20, sz:14, sry:1.12, rSx:.1, rSz:-.69, rEx:-.42, lSx:-1.28, lSz:.56, kp:-.52, rKx:.55, lKx:.66, eye:1.9};
const ALT_STRIKE={...IDLE, hy:44, lean:.29, twist:.53, sx:13, sy:11, sz:15, sry:1.02, srz:-.26, rSx:-.8, rSz:-.88, rEx:-.16, lSx:-.69, lSz:.29, kp:.87, rHx:-.63, rKx:.7, lKx:.54, crest:.26, eye:1.6};
function alternate(row,t){
  if(row==='telegraphAlt') return mix(IDLE,ALT_LOAD,span(t,.03,.76));
  if(row==='activeAlt') return mix(ALT_LOAD,ALT_STRIKE,span(t,.015,.3));
  return mix(ALT_STRIKE,IDLE,span(t,.16,.96));
}

// The shield becomes a sluice wheel: hoist, wrench across the centerline, lock it low.
const WHEEL_UP={...IDLE,hy:46,lean:-.24,twist:-.32,nod:-.29,sx:4,sy:32,sz:27,sry:.24,srx:-.45,srz:.75,
  rSx:-1.65,rSz:-.45,rEx:-.49,lSx:-1.52,lSz:.64,lEx:-.52,kp:-.59,rHx:.2,rKx:.48,lHx:-.48,lKx:.65,eye:1.9,crest:-.12};
const WHEEL_LOCK={...IDLE,hy:36,lean:.35,twist:.24,nod:.13,sx:-6,sy:8,sz:31,sry:-.28,srx:.41,srz:-1.1,
  rSx:-1.12,rSz:.34,rEx:-.67,lSx:-1.55,lSz:-.38,lEx:-.38,kp:.63,rHx:-.55,rKx:1.08,lHx:-.13,lKx:.71,eye:2.1,crest:.26};
const WHEEL_PAUSE={...WHEEL_LOCK,hy:39,lean:.22,sy:10,srz:-.88,nod:.03};
function alternate2(row,t){
  if(row==='telegraphAlt2') return mix(IDLE,WHEEL_UP,span(t,.04,.77));
  if(row==='activeAlt2') return mix(mix(WHEEL_UP,WHEEL_LOCK,span(t,.02,.28)),WHEEL_PAUSE,span(t,.4,.9));
  return mix(WHEEL_PAUSE,IDLE,span(t,.13,.98));
}

// Lock the shield to the floor, torque the key like a valve, and wrench it back out.
const BURST_BRACE={...IDLE,hy:37,lean:.33,twist:-.31,nod:.13,sx:3,sy:-4,sz:23,sry:.15,srx:-.06,srz:.08,rSx:-1.42,rSz:-.12,rEx:-.93,lSx:-1.00,lSz:.29,lEx:-.49,kp:-.45,rHx:-.51,rKx:.82,lHx:.25,lKx:.63,crest:.12};
const BURST_BREAK={...BURST_BRACE,hy:30,lean:.51,twist:.54,nod:-.21,sx:2,sy:-2,sz:22,sry:-.48,srx:.16,srz:-.19,rSx:-1.67,rSz:.22,rEx:-.70,lSz:.5,kp:.75,rHx:-.37,rKx:1.11,lHx:-.07,lKx:.93,crest:-.23};
const BURST_SETTLE={...BURST_BREAK,hy:34,lean:.25,twist:.30,nod:.03,sy:-3,srz:-.04,rSx:-1.25,rSz:.03,kp:.5,rKx:.94,lKx:.80};
function burst(row,t) {
  if(row==='burstBrace') return mix(IDLE,BURST_BRACE,span(t,.025,.63));
  if(row==='burstBreak') return mix(mix(BURST_BRACE,BURST_BREAK,span(t,0,.20)),BURST_SETTLE,span(t,.26,.88));
  const p=mix(BURST_SETTLE,IDLE,span(t,.22,.98));
  return p;
}

export default {
  id: 'sluiceRegent',
  cell: [160, 160],
  foot: [80, 128],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death','telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2','burstBrace','burstBreak','burstSettle'],
  build,
  pose(m, row, t) { apply(m, row.startsWith('burst')?burst(row,t):row.endsWith('Alt2')?alternate2(row,t):row.endsWith('Alt')?alternate(row,t):ROWS[row](t)); },
};
