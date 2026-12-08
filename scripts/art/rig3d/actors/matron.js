// Boss: the Matron. A drowned four-armed abbess floating in a dripping violet gown, staff with a caged orb.
import { THREE, TAU, ball, box, cone, glow, group, lerp, mesh, ring, span, tube } from '../core.js';

const VEIL = ['#0c0914', '#1b1429', '#2b2040', '#3f325a'];
const SKIN = ['#4a4f58', '#787e88', '#a3a8b0', '#cdd1d6'];
const ORB = '#c9a6ff', EYE = '#8affa8';
const TIERS = [[9.5, 15, 16], [15, 21, 15], [21, 29, 15]];

/** Gown tier: an open frustum; the last one gets a scalloped, dripping hem. */
function tier(rTop, rBot, h, last) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, 18, 1, true);
  if (last) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) {
      const a = Math.atan2(p.getX(i), p.getZ(i));
      p.setY(i, p.getY(i) - Math.abs(Math.sin(a * 4.5)) * 3.5);
    }
    g.computeVertexNormals();
  }
  return g;
}

function build() {
  const root = new THREE.Group();
  const waist = group(root, 0, 46, 0);
  const tiers = [];
  let parent = waist;
  TIERS.forEach(([a, b, h], i) => {
    const t = group(parent, 0, i ? -TIERS[i - 1][2] : 0, 0);
    mesh(t, tier(a, b, h, i === 2), 'violet', 0, -h / 2, 0);
    if (i < 2) mesh(t, ring(b + 0.2, 0.9), VEIL, 0, -h, 0).rotation.x = Math.PI / 2;
    tiers.push(t);
    parent = t;
  });
  const drips = [0, 1, 2, 3, 4].map(i => {
    const d = mesh(root, ball(1.3), 'violet');
    d.scale.y = 1.6;
    d.userData.a = i * 1.3 + 0.4;
    return d;
  });

  const torso = group(waist);
  mesh(torso, tube(8.5, 10.5, 28), 'violet', 0, 14, 0).scale.z = 0.75;
  mesh(torso, box(6, 24, 1.5), VEIL, 0, 13, 7.6).rotation.x = -0.05;
  mesh(torso, tube(10.5, 7.5, 8), 'brass', 0, 30, 0).scale.z = 0.85;
  mesh(torso, box(7, 5, 2), 'brass', 0, 27, 8);

  const head = group(torso, 0, 40, 0.8);
  mesh(head, ball(4.6), SKIN, 0, 0, 2).scale.set(0.82, 1.35, 0.8);
  const eyes = group(head, 0, 1, 5.6);
  for (const s of [1, -1]) mesh(eyes, box(2.4, 0.9, 0.8), glow(EYE), s * 1.7, 0, 0);
  mesh(head, ball(7), VEIL, 0, 1, -3.4).scale.set(1.05, 1.35, 1);
  mesh(head, cone(6.4, 20, 8), VEIL, 0, 15, -2.6).rotation.x = -0.18;
  const veil = [];
  parent = group(head, 0, 2, -6.5);
  for (let i = 0; i < 3; i++) {
    const seg = group(parent, 0, i ? -12 : 0, 0);
    mesh(seg, box(14 + i * 3, 12.5, 1.3), VEIL, 0, -6, 0);
    veil.push(seg);
    parent = seg;
  }

  const arm = (side, y, len, upper) => {
    const shoulder = group(torso, side * (upper ? 11 : 9.5), y, upper ? 0 : 1);
    mesh(shoulder, ball(upper ? 4.6 : 3.8), 'violet');
    mesh(shoulder, tube(3.2, 3, len), 'violet', 0, -len / 2, 0);
    const elbow = group(shoulder, 0, -len, 0);
    mesh(elbow, tube(3, 2.4, len), 'violet', 0, -len / 2, 0);
    mesh(elbow, cone(5.6, 8, 10), 'violet', 0, -len + 2, 0).rotation.x = Math.PI;
    const hand = group(elbow, 0, -len - 1, 0);
    mesh(hand, ball(2.5), SKIN).scale.set(1, 1.2, 0.8);
    const palm = mesh(hand, ball(2.4), glow(ORB), 0, -0.5, 1.6);
    // Kelp and a tiny bell hang from the sleeve hem, swinging on their own.
    const kelp = group(elbow, side * 4, -len + 0.5, -1);
    mesh(kelp, box(1.6, 9, 1), 'moss', 0, -4.5, 0);
    const kelpTip = group(kelp, 0, -9, 0);
    mesh(kelpTip, box(1.4, 7, 1), 'moss', 0, -3.5, 0);
    const bell = group(elbow, -side * 3.5, -len + 0.5, 2);
    mesh(bell, box(0.8, 3, 0.8), 'brass', 0, -1.5, 0);
    mesh(bell, cone(2.2, 3), 'brass', 0, -4, 0);
    return { shoulder, elbow, hand, palm, kelp, kelpTip, bell };
  };
  const armA = arm(-1, 25, 13, true), armB = arm(1, 25, 13, true);
  const armC = arm(-1, 14, 10, false), armD = arm(1, 14, 10, false);

  const staff = group(armA.hand);
  const lower = group(staff);
  mesh(lower, tube(1.7, 2.1, 28), 'wood', 0.6, -14, 0).rotation.z = 0.06;
  mesh(lower, tube(1.9, 1.6, 26), 'wood', 0.2, -40, 0).rotation.z = -0.1;
  mesh(lower, ball(2.4), 'wood', 1.1, -27, 0);
  const upperStaff = group(staff);
  mesh(upperStaff, tube(1.6, 1.7, 24), 'wood', 0.6, 12, 0).rotation.z = -0.1;
  mesh(upperStaff, tube(1.4, 1.6, 22), 'wood', -0.3, 34, 0).rotation.z = 0.15;
  mesh(upperStaff, ball(2.2), 'wood', 1.4, 23, 0);
  const top = group(upperStaff, -1.5, 50, 0);
  const orb = mesh(top, ball(4.6), glow(ORB));
  const orbDark = mesh(top, ball(4.4), VEIL);
  for (let i = 0; i < 3; i++) mesh(top, ring(5.8, 0.6), 'brass').rotation.y = i * Math.PI / 3;
  mesh(top, cone(3, 5, 6), 'brass', 0, 7.5, 0);
  mesh(top, tube(2.4, 1.6, 3), 'brass', 0, -6.5, 0);

  const sparks = [-1, 0, 1].map(() => mesh(root, ball(3.4), glow(ORB)));
  return { root, waist, tiers, drips, torso, head, eyes, veil, armA, armB, armC, armD, staff, upperStaff, orb, orbDark, top, sparks };
}

const IDLE = {
  lift: 5, wy: 46, lean: 0.05, roll: 0, twist: 0, head: 0.08, veil: 0, g0: 0, g1: 0, g2: 0, gz: 0, flare: 0,
  aSx: -0.25, aSz: -0.42, aEx: -1.2, bSx: -0.55, bSz: 0.5, bEx: -1.05,
  cSx: -0.45, cSz: 0.35, cEx: -1.5, dSx: -0.45, dSz: -0.35, dEx: -1.5,
  stf: 1.25, stfZ: 0.2, smear: 1, orb: 1, palm: 0, eye: 1, heap: 0, brk: 0, fan: 0, kelp: 0,
};
const TELEGRAPH = {
  ...IDLE, lift: 9, lean: -0.15, head: -0.2, veil: 0.35, g0: -0.03, g1: -0.05, g2: -0.06, flare: 0.12,
  aSx: -2.25, aSz: 0.15, aEx: -0.4, bSx: -2.6, bSz: -0.35, bEx: -0.5,
  cSx: -0.35, cSz: -1.15, cEx: -0.35, dSx: -0.35, dSz: 1.15, dEx: -0.35,
  stf: 2.6, stfZ: 0, orb: 1.35, palm: 1.3, eye: 3, kelp: 0.4,
};
const SWEEP = {
  ...IDLE, lift: 6, lean: 0.3, head: 0.15, veil: -0.3, g0: 0.04, g1: 0.06, g2: 0.08, flare: 0.08,
  aSx: -1.1, aSz: 0.35, aEx: -0.1, bSx: -1.0, bSz: -0.25, bEx: -0.4,
  cSx: -0.6, cSz: -0.9, cEx: -0.6, dSx: -0.6, dSz: 0.9, dEx: -0.6,
  stf: 2.7, stfZ: 0, orb: 1.7, palm: 0.9, eye: 2.6, kelp: -0.5,
};
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)]));

function apply(m, p) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.setScalar(1.05);
  m.waist.position.set(0, p.wy, 0);
  m.waist.rotation.set(0, p.twist, 0);
  m.torso.rotation.set(p.lean, 0, p.roll);
  // Tiers counter the torso so the gown hangs; each adds its own ripple.
  const g = [p.g0, p.g1, p.g2];
  m.tiers.forEach((t, i) => {
    t.rotation.set(g[i], 0, p.gz * (i + 1) * 0.5);
    t.scale.set(1 + (i === 2 ? p.flare : p.flare * 0.4) + p.heap * (0.05 + i * 0.06), 1 - p.heap * 0.6, 1 + p.flare * 0.5 + p.heap * 0.2);
  });
  m.head.rotation.set(p.head, 0, -p.roll * 0.5);
  m.eyes.scale.set(1, Math.max(0.001, p.eye), 1);
  m.veil.forEach((v, i) => v.rotation.set((i ? 0.06 : 0.12) - p.lean * (i ? 0 : 0.7) + p.veil * (i ? 0.6 : 1), 0, 0));
  for (const [arm, k] of [[m.armA, 'a'], [m.armB, 'b'], [m.armC, 'c'], [m.armD, 'd']]) {
    arm.shoulder.rotation.set(p[k + 'Sx'], 0, p[k + 'Sz']);
    arm.elbow.rotation.set(p[k + 'Ex'], 0, 0);
    arm.hand.rotation.set(0, 0, 0);
    arm.palm.scale.setScalar(Math.max(0.001, k === 'c' || k === 'd' ? p.palm : 0));
    const hang = -(p[k + 'Sx'] + p[k + 'Ex'] + p.lean);
    arm.kelp.rotation.set(hang + p.kelp, 0, 0);
    arm.kelpTip.rotation.set(p.kelp * 0.8, 0, 0);
    arm.bell.rotation.set(hang - p.kelp * 0.6, 0, 0);
  }
  m.staff.rotation.set(p.stf, 0, p.stfZ);
  m.staff.scale.set(0.88, 0.88 * p.smear, 0.88);
  m.upperStaff.rotation.set(0, 0, p.brk);
  m.orb.scale.setScalar(Math.max(0.001, p.orb));
  m.orbDark.visible = p.orb < 0.5;
  m.top.rotation.set(0, 0, -p.brk * 0.3);
  m.drips.forEach((d, i) => {
    const a = d.userData.a, f = (p.drip ?? 0) + i * 0.37, k = f - Math.floor(f);
    d.position.set(Math.sin(a) * 24, p.heap < 0.1 ? 2 - k * 7 : 30, Math.cos(a) * 24);
    d.visible = p.heap < 0.1;
  });
  // Spark orbs leave the staff head in a fan.
  m.root.updateMatrixWorld(true);
  const from = m.root.worldToLocal(m.top.getWorldPosition(new THREE.Vector3()));
  m.sparks.forEach((s, i) => {
    const a = (i - 1) * 0.9, r = p.fan * 24;
    s.visible = p.fan > 0.02 && p.fan < 0.85;
    s.position.set(from.x + Math.sin(a) * r, from.y - p.fan * 10, from.z + Math.cos(a) * r);
    s.scale.setScalar(1 - p.fan * 0.5);
  });
  m.lift = p.lift;
  m.grounded = [m.tiers[2]];
}

const POSES = {
  idle(t) {
    const q = t * TAU, s = Math.sin(q);
    return {
      ...IDLE, lift: 5 + s * 1.6, drip: t, lean: IDLE.lean + Math.sin(q - 0.5) * 0.03, head: IDLE.head - Math.sin(q - 1) * 0.05,
      // Ripple starts at the hem and climbs.
      g2: Math.sin(q) * 0.07, g1: Math.sin(q - 0.8) * 0.05, g0: Math.sin(q - 1.6) * 0.03, flare: Math.sin(q) * 0.04,
      aSx: IDLE.aSx + Math.sin(q - 0.5) * 0.05, bSx: IDLE.bSx + Math.sin(q - 1) * 0.05,
      cEx: IDLE.cEx + Math.sin(q - 1.5) * 0.06, dEx: IDLE.dEx + Math.sin(q - 2) * 0.06,
      veil: Math.sin(q - 1.8) * 0.12, kelp: Math.sin(q - 2) * 0.3, eye: 1 + s * 0.2,
    };
  },
  walk(t) {
    const q = t * TAU, s = Math.sin(q);
    return {
      ...IDLE, lift: 6 + Math.sin(q * 2) * 1.2, drip: t * 2, lean: 0.18, roll: s * 0.06, twist: s * 0.1, head: 0.02,
      g2: 0.06 + Math.sin(q * 2) * 0.04, g1: 0.04 + Math.sin(q * 2 - 0.8) * 0.03, g0: 0.02, gz: Math.sin(q + 0.8) * 0.08,
      aSx: -0.4 + s * 0.25, aEx: -1.2 - s * 0.15, bSx: -0.55 + s * 0.2,
      cSx: IDLE.cSx - s * 0.1, dSx: IDLE.dSx + s * 0.1,
      veil: 0.35 + Math.sin(q * 2 - 1.5) * 0.12, kelp: 0.5 + Math.sin(q * 2 - 2) * 0.3,
    };
  },
  telegraph(t) {
    // Four arms rise one after another, upper pair first.
    const keys = ['a', 'b', 'c', 'd'];
    const p = mix(IDLE, TELEGRAPH, span(t, 0, 0.75));
    keys.forEach((k, i) => {
      const e = span(t, i * 0.08, 0.55 + i * 0.08);
      for (const j of ['Sx', 'Sz', 'Ex']) p[k + j] = lerp(IDLE[k + j], TELEGRAPH[k + j], e);
    });
    p.stf = lerp(IDLE.stf, TELEGRAPH.stf, span(t, 0.05, 0.6));
    p.g2 += Math.sin(span(t, 0.2, 1) * Math.PI * 2) * 0.1;
    p.orb += Math.sin(t * 50) * 0.08 * span(t, 0.7, 1);
    p.drip = t;
    return p;
  },
  active(t) {
    const swing = span(t, 0, 0.2), settle = span(t, 0.2, 0.55);
    const p = mix(TELEGRAPH, SWEEP, swing);
    p.smear = 1 + Math.sin(swing * Math.PI) * 0.15;
    p.lean += Math.sin(settle * Math.PI) * 0.12;
    p.aSx -= Math.sin(settle * Math.PI) * 0.15;
    p.orb = SWEEP.orb + Math.sin(settle * Math.PI) * 0.6 - span(t, 0.5, 1) * 0.5;
    p.g2 += Math.sin(span(t, 0.1, 1) * Math.PI * 2) * 0.15 * (1 - span(t, 0.6, 1));
    p.fan = span(t, 0.2, 1);
    return p;
  },
  recover(t) {
    const p = mix(SWEEP, IDLE, span(t, 0.05, 0.85));
    const decay = 1 - span(t, 0.3, 1);
    p.g2 += Math.sin(t * TAU * 1.5) * 0.12 * decay;
    p.g1 += Math.sin(t * TAU * 1.5 - 0.8) * 0.08 * decay;
    p.veil += Math.sin(t * TAU * 1.5 - 1.5) * 0.3 * decay;
    p.kelp += Math.sin(t * TAU * 1.5 - 2) * 0.5 * decay;
    p.orb = lerp(SWEEP.orb - 0.5, 1, span(t, 0, 0.6));
    return p;
  },
  death(t) {
    const jolt = span(t, 0, 0.15) * (1 - span(t, 0.15, 0.35)), sink = span(t, 0.25, 0.75), fold = span(t, 0.5, 0.9);
    const p = { ...IDLE };
    p.lift = lerp(5, 0, span(t, 0.1, 0.5));
    p.lean = 0.05 - jolt * 0.35 + fold * 1.25;
    p.roll = jolt * 0.15;
    p.head = 0.08 - jolt * 0.4 + fold * 0.3;
    p.wy = lerp(46, 16, sink);
    p.heap = sink;
    p.veil = fold * 0.6;
    p.aSx = lerp(IDLE.aSx, -0.6, fold) - jolt * 0.6;
    p.aSz = lerp(IDLE.aSz, -0.9, sink);
    p.aEx = lerp(IDLE.aEx, -0.2, sink);
    p.bSx = lerp(IDLE.bSx, -0.9, fold);
    p.bSz = lerp(IDLE.bSz, 0.9, sink);
    p.cSz = lerp(IDLE.cSz, -0.6, sink);
    p.dSz = lerp(IDLE.dSz, 0.6, sink);
    p.stf = lerp(IDLE.stf, 1.55, span(t, 0.2, 0.7));
    p.stfZ = lerp(0.2, 0.5, sink);
    p.brk = span(t, 0.35, 0.6) * 1.1;
    p.orb = 1 + jolt * 0.8 - span(t, 0.3, 0.6) * 2;
    p.eye = 1 + jolt * 1.5 - span(t, 0.3, 0.7) * 2;
    p.g2 = Math.sin(span(t, 0.2, 1) * Math.PI * 2) * 0.1 * (1 - span(t, 0.7, 1));
    p.kelp = Math.sin(span(t, 0.3, 1) * Math.PI) * 0.6;
    return p;
  },
};

const ALT_LOAD={...IDLE, lift:8, lean:-.18, twist:-.49, roll:.12, aSx:-1.65, aSz:-.95, bSx:-.62, bSz:.72, cSz:-.82, dSz:.36, stf:1.88, stfZ:-.73, g1:.18, gz:.16, flare:.13, orb:1.2, eye:2.2};
const ALT_STRIKE={...IDLE, lift:5, lean:.25, twist:.28, roll:-.12, aSx:-.85, aSz:.18, bSx:-1.65, bSz:.94, cSz:-.85, dSz:.56, stf:2.24, stfZ:.55, g1:-.12, gz:-.19, flare:.18, orb:1.45, eye:2.1};
function alternate(row,t){
  if(row==='telegraphAlt') return mix(IDLE,ALT_LOAD,span(t,.03,.76));
  if(row==='activeAlt') return mix(ALT_LOAD,ALT_STRIKE,span(t,.015,.3));
  return mix(ALT_STRIKE,IDLE,span(t,.16,.96));
}

// Four hands close a swaddle, then spread its folds like an opening bell.
const FOLD={...IDLE,lift:3,wy:38,lean:.49,head:.36,flare:-.22,g0:.16,g1:.22,g2:.30,veil:.43,
  aSx:-1.02,aSz:.27,aEx:-1.23,bSx:-.91,bSz:-.28,bEx:-1.41,cSx:-.74,cSz:.33,cEx:-1.06,dSx:-.79,dSz:-.33,dEx:-.95,stf:.92,stfZ:.36,orb:.76};
const BLOOM={...IDLE,lift:8,wy:47,lean:-.22,head:-.34,flare:.34,g0:-.22,g1:-.18,g2:-.34,veil:-.46,
  aSx:-1.26,aSz:-1.25,aEx:-.18,bSx:-1.33,bSz:1.22,bEx:-.13,cSx:-.63,cSz:-1.12,cEx:-.24,dSx:-.65,dSz:1.11,dEx:-.34,stf:1.18,stfZ:-.40,eye:2,orb:1.56};
const PETALS={...BLOOM,lift:6,wy:43,lean:.02,head:-.11,flare:.19,g1:-.10,g2:-.14};
function alternate2(row,t){
  if(row==='telegraphAlt2') return mix(IDLE,FOLD,span(t,.04,.74));
  if(row==='activeAlt2') return mix(mix(FOLD,BLOOM,span(t,.015,.27)),PETALS,span(t,.38,.92));
  const p=mix(PETALS,IDLE,span(t,.05,.94));
  p.g2+=.17*Math.sin(t*Math.PI*2);
  return p;
}

// Knot all four arms over the breast; bloom as an X, then gather the pairs one at a time.
const BURST_BRACE={...IDLE,wy:43,lift:0,lean:.20,head:-.16,twist:.10,flare:-.17,g1:.2,g2:.29,aSx:-1.46,aSz:.43,aEx:-1.61,bSx:-1.34,bSz:-.54,bEx:-1.51,cSx:-.89,cSz:.38,cEx:-1.27,dSx:-.95,dSz:-.47,dEx:-1.26,stf:.72,stfZ:.40,orb:.92};
const BURST_BREAK={...IDLE,wy:47,lift:1,lean:-.26,head:-.38,flare:.44,g0:-.32,g1:-.42,g2:-.33,veil:-.55,aSx:-2.22,aSz:-1.09,aEx:-.10,bSx:-2.13,bSz:1.14,bEx:-.13,cSx:-.62,cSz:-1.24,cEx:-.09,dSx:-.63,dSz:1.2,dEx:-.11,stf:1.41,stfZ:-.29,orb:1.15};
const BURST_SETTLE={...BURST_BREAK,wy:40,lean:.24,head:.14,aSx:-1.43,bSx:-1.23,aSz:-.79,bSz:.72,cSz:-.60,dSz:.68,flare:.22,g1:-.17,g2:-.13};
function burst(row,t) {
  if(row==='burstBrace') return mix(IDLE,BURST_BRACE,span(t,.025,.63));
  if(row==='burstBreak') return mix(mix(BURST_BRACE,BURST_BREAK,span(t,0,.20)),BURST_SETTLE,span(t,.26,.88));
  const p=mix(BURST_SETTLE,IDLE,span(t,.22,.98));
  for(const k of ['c','d']) for(const suffix of ['Sx','Sz','Ex'])
    p[k+suffix]=lerp(BURST_SETTLE[k+suffix],IDLE[k+suffix],span(t,.36,1));
  return p;
}

export default {
  id: 'matron',
  cell: [160, 160],
  foot: [80, 128],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death','telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2','burstBrace','burstBreak','burstSettle'],
  build,
  pose(m, row, t) {
    apply(m, row.startsWith('burst')?burst(row,t):row.endsWith('Alt2')?alternate2(row,t):row.endsWith('Alt')?alternate(row,t):POSES[row](t));
    if (row === 'death') m.grounded = null;
  },
};
