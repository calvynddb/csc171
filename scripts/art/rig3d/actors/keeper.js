// Boss: the Bell Keeper. A cracked bronze bell for a torso on armoured legs, swinging a block hammer.
import { THREE, TAU, ball, box, cone, glow, group, lerp, mesh, span, tube } from '../core.js';

const BRONZE = ['#3a2410', '#6b461c', '#9c6a2c', '#cf9a4e'];
const MAIL = ['#161a24', '#2b3242', '#46506a', '#6a7690'];
const IRON = ['#14161c', '#2a2e38', '#454b58', '#6a7280'];
const VERDI = ['#0f3a3a', '#1f6a62', '#3a9a88', '#6cc8b0'];
const EYE = '#8affa8';

// Bell profile [radius, height], hem at y=0.
const BELL = [[0, 56], [11, 56], [13.5, 53], [14.5, 44], [15.5, 32], [18.5, 18], [23, 8], [27.5, 2], [28, 0], [25.5, 0.6]];
const radiusAt = y => {
  for (let i = 1; i < 8; i++) {
    const [r0, y0] = BELL[i], [r1, y1] = BELL[i + 1];
    if (y <= y0 && y >= y1) return lerp(r0, r1, (y0 - y) / (y0 - y1));
  }
  return 28;
};

/** Half ring around Y; side +1 covers x >= 0. */
const halfRing = (parent, r, t, y, mat, side) => {
  const m = mesh(parent, new THREE.TorusGeometry(r, t, 5, 10, Math.PI), mat, 0, y, 0);
  m.rotation.set(Math.PI / 2, 0, side > 0 ? -Math.PI / 2 : Math.PI / 2);
  return m;
};
/** A verdigris crack on the bell surface at angle phi (0 = front, +x side positive). */
const crack = (parent, phi, y, len, tilt) => {
  const g = group(parent, 0, y, 0);
  g.rotation.y = phi;
  mesh(g, box(2, len, 1.4), VERDI, 0, 0, radiusAt(y) + 0.4).rotation.z = tilt;
};

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 30, 0);
  const body = group(hips, 0, -6, 0);

  const halves = [1, -1].map(side => {
    const half = group(body);
    mesh(half, new THREE.LatheGeometry(BELL.map(([r, y]) => new THREE.Vector2(r, y)), 8, side > 0 ? 0 : Math.PI, Math.PI), BRONZE);
    halfRing(half, 27.2, 2, 1.2, BRONZE, side);
    halfRing(half, 15.2, 1.4, 44, BRONZE, side);
    halfRing(half, 18.9, 1.1, 18, BRONZE, side);
    // The long front crack zig-zags down the seam the bell will split along.
    crack(half, side * 0.05, 50, 7, side * 0.4);
    crack(half, side * 0.07, 40, 9, -side * 0.35);
    crack(half, side * 0.06, 28, 10, side * 0.3);
    crack(half, side * 0.05, 14, 11, -side * 0.3);
    crack(half, side * 1.1, 30, 12, side * 0.5);
    crack(half, side * 2.3, 22, 14, -side * 0.4);
    return half;
  });

  const crown = group(body, 0, 56, 0);
  mesh(crown, ball(11.5), BRONZE).scale.y = 0.35;
  for (const s of [1, -1]) mesh(crown, box(2.6, 13, 2.6), 'slate', s * 8, 6.5, -1);
  const roof = group(crown, 0, 14, -1);
  mesh(roof, cone(12, 9, 4), 'slate', 0, 4.5, 0).rotation.y = Math.PI / 4;
  mesh(roof, box(18, 2, 18), 'slate', 0, -0.4, 0).rotation.y = 0;
  const head = group(crown, 0, 4.5, 1);
  mesh(head, ball(6.4), 'cloth', 0, 0, 0).scale.set(1, 1.1, 1);
  mesh(head, cone(4, 6), 'cloth', 0, 1.5, -5).rotation.x = -1.4;
  mesh(head, ball(4.4), 'dark', 0, -0.6, 3.2).scale.set(1, 1, 0.8);
  const eyes = group(head, 0, -0.2, 6.6);
  for (const s of [1, -1]) mesh(eyes, box(2.4, 2, 1), glow(EYE), s * 1.9, 0, 0);

  const mantle = [];
  let parent = group(crown, 0, 2, -9);
  [[18, 22], [22, 26], [26, 22]].forEach(([a, b], i) => {
    const seg = group(parent, 0, i ? -13 : 0, 0);
    mesh(seg, box(lerp(a, b, 0.5), 13.5, 1.4), 'slate', 0, -6.5, 0);
    if (i === 2) for (const x of [-8, 0, 8]) mesh(seg, box(5, 4, 1.4), 'slate', x, -14, 0);
    mantle.push(seg);
    parent = seg;
  });

  const clapper = group(body, 0, 52, 0);
  mesh(clapper, tube(1.4, 1.4, 52), IRON, 0, -26, 0);
  mesh(clapper, ball(6.5), IRON, 0, -55, 0).scale.y = 1.25;

  const arm = side => {
    const shoulder = group(body, side * 20, 42, 0);
    mesh(shoulder, ball(7.6), MAIL, side * 1.5, 1, 0).scale.set(1, 0.85, 1.1);
    mesh(shoulder, tube(4.4, 3.8, 16), 'slate', 0, -8, 0);
    const elbow = group(shoulder, 0, -16, 0);
    mesh(elbow, ball(4.2), MAIL);
    mesh(elbow, tube(4, 3.4, 16), MAIL, 0, -8, 0);
    mesh(elbow, tube(4.8, 4.8, 4), IRON, 0, -13, 0);
    const hand = group(elbow, 0, -18, 0);
    mesh(hand, box(7, 7.5, 7), IRON);
    return { shoulder, elbow, hand };
  };
  const armR = arm(-1), armL = arm(1);

  const hammer = group(armR.hand, 0, 0, 0);
  const handle = group(hammer);
  mesh(handle, tube(1.7, 1.7, 34), 'wood', 0, -15, 0);
  const hammerHead = group(handle, 0, -31, 0);
  mesh(hammerHead, box(11, 12, 20), IRON);
  for (const z of [-7, 7]) mesh(hammerHead, box(12.4, 13.4, 2.2), 'brass', 0, 0, z);

  const leg = side => {
    const hip = group(hips, side * 10, 0, 0);
    mesh(hip, tube(6.2, 5.2, 15), MAIL, 0, -7.5, 0);
    const knee = group(hip, 0, -15, 0);
    mesh(knee, ball(5.8), IRON, 0, 0, 1);
    mesh(knee, tube(5.6, 4.6, 13), 'steel', 0, -6.5, 0);
    mesh(knee, box(12, 5, 16), 'steel', 0, -14, 2.5);
    return { hip, knee };
  };
  const legR = leg(-1), legL = leg(1);

  const chips = [0, 1, 2, 3, 4, 5].map(i => {
    const c = mesh(root, box(3.2, 3.2, 3.2), i % 2 ? 'slate' : IRON);
    c.userData.dir = [Math.cos(i * 1.05 + 0.3), Math.sin(i * 1.05 + 0.3)];
    return c;
  });
  return { root, hips, body, halves, crown, head, eyes, mantle, clapper, armR, armL, hammer, handle, legR, legL, chips };
}

const IDLE = {
  hy: 30, lean: 0.06, roll: 0, twist: 0, head: 0.05, crownY: 0,
  rSx: -0.2, rSz: -0.24, rEx: -0.3, lSx: 0.1, lSz: 0.26, lEx: -0.55, ham: 0.35, smear: 1,
  rHx: -0.12, rKx: 0.22, lHx: -0.12, lKx: 0.22, clap: 0, clapZ: 0, mantle: 0, eye: 1, split: 0, chips: 0,
};
const TELEGRAPH = {
  ...IDLE, hy: 26, lean: -0.32, roll: 0.04, twist: 0.1, head: -0.35,
  rSx: -2.95, rSz: 0.52, rEx: -0.35, lSx: -2.95, lSz: -0.52, lEx: -0.35, ham: -1.0,
  rHx: -0.5, rKx: 0.75, lHx: -0.2, lKx: 0.45, clap: 0.15, mantle: 0.4, eye: 1.9,
};
const STRIKE = {
  ...IDLE, hy: 21, lean: 0.4, roll: -0.04, twist: -0.1, head: 0.3,
  rSx: -1.4, rSz: 0.3, rEx: -0.05, lSx: -1.4, lSz: -0.3, lEx: -0.05, ham: 0.95,
  rHx: -0.75, rKx: 1.05, lHx: -0.1, lKx: 0.65, clap: -0.5, mantle: -0.5, eye: 1.6,
};
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)]));

function apply(m, p) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.setScalar(1.12);
  m.hips.position.set(0, p.hy, 0);
  m.hips.rotation.set(0, 0, 0);
  m.body.rotation.set(p.lean, p.twist, p.roll);
  m.halves.forEach((h, i) => {
    const s = i ? -1 : 1;
    h.position.set(s * p.split * 5, 0, 0);
    h.rotation.set(0, 0, -s * p.split * 0.32);
  });
  m.crown.position.y = 56 + p.crownY;
  m.crown.rotation.set(-p.crownY * 0.05, 0, 0);
  m.head.rotation.set(p.head, 0, 0);
  m.eyes.scale.setScalar(Math.max(0.001, p.eye));
  m.armR.shoulder.rotation.set(p.rSx, 0, p.rSz);
  m.armR.elbow.rotation.set(p.rEx, 0, 0);
  m.armL.shoulder.rotation.set(p.lSx, 0, p.lSz);
  m.armL.elbow.rotation.set(p.lEx, 0, 0);
  m.armR.hand.rotation.set(0, 0, 0);
  m.armL.hand.rotation.set(0, 0, 0);
  m.hammer.rotation.set(p.ham, 0, 0);
  m.handle.scale.set(1, p.smear, 1);
  m.legR.hip.rotation.set(p.rHx, 0, -0.08);
  m.legR.knee.rotation.set(p.rKx, 0, 0);
  m.legL.hip.rotation.set(p.lHx, 0, 0.08);
  m.legL.knee.rotation.set(p.lKx, 0, 0);
  // The clapper lags the bell but stays inside its mouth.
  const inside = a => Math.max(-0.38, Math.min(0.38, a));
  m.clapper.rotation.set(inside(p.clap - p.lean * 0.5), 0, inside(p.clapZ - p.roll * 0.5));
  m.mantle.forEach((c, i) => c.rotation.set((i ? 0.05 : -0.3) - (i ? 0 : p.lean * 0.6) + p.mantle * (i ? 0.5 : 0.8), 0, 0));
  m.chips.forEach((c, i) => {
    const [dx, dz] = c.userData.dir, r = 6 + p.chips * (14 + i * 2);
    c.visible = p.chips > 0.01 && p.chips < 0.99;
    c.position.set(dx * r, 2 + Math.sin(p.chips * Math.PI) * (16 + i * 3), 46 + dz * r * 0.7);
    c.rotation.set(p.chips * 5 + i, p.chips * 3, 0);
  });
  m.grounded = [m.legR.knee, m.legL.knee];
}

const POSES = {
  idle(t) {
    const s = Math.sin(t * TAU), lag = Math.sin(t * TAU - 1.3);
    return {
      ...IDLE, hy: 30 + s * 1.5, lean: IDLE.lean + s * 0.02, head: IDLE.head - lag * 0.06,
      lSx: IDLE.lSx + lag * 0.06, rSx: IDLE.rSx + s * 0.03, clap: lag * 0.07, roll: s * 0.1, clapZ: Math.sin(t * TAU * 2 - 2) * 0.03,
      mantle: Math.sin(t * TAU - 2) * 0.12, eye: 1 + s * 0.15,
    };
  },
  walk(t) {
    const p = t * TAU, s = Math.sin(p);
    return {
      ...IDLE, hy: 30 - Math.abs(Math.cos(p)) * 1.2, lean: 0.14, roll: s * 0.07, twist: s * 0.08, head: 0.02 + Math.sin(p * 2 - 1) * 0.05,
      rHx: -0.15 - s * 0.55, rKx: 0.25 + Math.max(0, Math.cos(p)) * 1.0,
      lHx: -0.15 + s * 0.55, lKx: 0.25 + Math.max(0, -Math.cos(p)) * 1.0,
      rSx: -0.35 + s * 0.18, lSx: 0.05 - s * 0.35, ham: 0.75 - s * 0.15,
      clap: -0.12 + Math.sin(p * 2 - 1.6) * 0.18, clapZ: -Math.sin(p - 1.4) * 0.3, mantle: 0.25 + Math.sin(p * 2 - 2) * 0.2,
    };
  },
  telegraph(t) {
    const p = mix(IDLE, TELEGRAPH, span(t, 0, 0.75));
    // Bell and clapper trail the lift, then shiver in the held pose.
    p.clap += Math.sin(span(t, 0.2, 1) * Math.PI * 2) * 0.35 * (1 - span(t, 0.7, 1));
    p.lean += Math.sin(t * 40) * 0.008 * span(t, 0.75, 1);
    return p;
  },
  active(t) {
    const swing = span(t, 0, 0.22), settle = span(t, 0.22, 0.75);
    const p = mix(TELEGRAPH, STRIKE, swing);
    p.smear = 1 + Math.sin(swing * Math.PI) * 0.45;
    // Overshoot past the strike pose on impact, then settle.
    p.lean += Math.sin(settle * Math.PI) * 0.22;
    p.hy -= Math.sin(settle * Math.PI) * 5;
    p.clap = STRIKE.clap + Math.sin(span(t, 0.15, 1) * Math.PI * 3) * 0.6 * (1 - span(t, 0.5, 1));
    p.chips = span(t, 0.22, 0.95);
    p.eye = lerp(1.9, 1.6, swing) + Math.sin(settle * Math.PI) * 0.4;
    return p;
  },
  recover(t) {
    const p = mix(STRIKE, IDLE, span(t, 0.05, 0.85));
    const decay = 1 - span(t, 0.3, 1);
    p.clap += Math.sin(t * TAU * 1.5) * 0.4 * decay;
    p.mantle += Math.sin(t * TAU * 1.5 - 1) * 0.4 * decay;
    return p;
  },
  death(t) {
    const jolt = span(t, 0, 0.15) * (1 - span(t, 0.15, 0.35)), knees = span(t, 0.25, 0.55), crack = span(t, 0.5, 0.8);
    const p = { ...IDLE };
    p.lean = 0.06 - jolt * 0.35 + knees * 0.3;
    p.roll = jolt * 0.12 - knees * 0.05;
    p.head = 0.05 - jolt * 0.3 + span(t, 0.55, 0.9) * 0.6;
    p.hy = lerp(30, 16, knees);
    p.rHx = p.lHx = lerp(-0.12, -0.05, knees);
    p.rKx = p.lKx = lerp(0.22, 1.55, knees);
    p.rSx = lerp(-0.2, -0.4, knees);
    p.rSz = lerp(-0.24, -0.34, crack);
    p.lSz = lerp(0.26, 0.6, crack);
    p.lSx = lerp(0.1, -0.3, knees);
    p.ham = lerp(0.35, -1.05, span(t, 0.1, 0.45));
    p.lean += crack * 0.55;
    p.crownY = -crack * 7;
    p.clap = Math.sin(span(t, 0.1, 1) * Math.PI * 3) * 0.5 * (1 - span(t, 0.6, 1)) - knees * 0.2;
    p.mantle = Math.sin(span(t, 0.4, 1) * Math.PI) * 0.6;
    p.eye = 1 + jolt * 0.8 - span(t, 0.5, 0.85) * 2;
    return p;
  },
};

const ALT_LOAD={...IDLE, hy:24, lean:.33, twist:-.51, roll:-.19, rSx:-.48, rSz:-.82, rEx:-.72, lSx:.22, lSz:.88, ham:1.12, rKx:.73, lKx:.82, mantle:.52, eye:1.9};
const ALT_STRIKE={...IDLE, hy:29, lean:.15, twist:.40, roll:.13, rSx:-2.08, rSz:.36, rEx:-.25, lSx:-.28, lSz:.67, ham:-.39, rKx:.57, lKx:.41, mantle:-.64, clap:-.62, eye:1.6};
function alternate(row,t){
  if(row==='telegraphAlt') return mix(IDLE,ALT_LOAD,span(t,.03,.76));
  if(row==='activeAlt') return mix(ALT_LOAD,ALT_STRIKE,span(t,.015,.3));
  return mix(ALT_STRIKE,IDLE,span(t,.16,.96));
}

// Roll the key from behind both shoulders and drive its bit forward, then unlock the wrist.
const KEY_LOAD={...IDLE,hy:26,lean:-.24,twist:.69,roll:-.21,head:.12,rSx:-2.20,rSz:-.58,rEx:-1.14,lSx:-1.75,lSz:.50,lEx:-1.18,ham:2.20,rHx:.27,rKx:.47,lHx:-.59,lKx:.71,mantle:.48};
const KEY_PIN={...IDLE,hy:23,lean:.46,twist:-.37,roll:.16,head:-.25,rSx:-1.42,rSz:-.06,rEx:-.08,lSx:-.45,lSz:1.04,lEx:-.70,ham:-.50,rHx:-.68,rKx:.75,lHx:.30,lKx:.60,eye:2.2,clap:.58,mantle:-.56};
const KEY_TURN={...KEY_PIN,hy:26,lean:.31,rSx:-1.18,rSz:.27,ham:-.08,twist:-.22,clap:-.21};
function alternate2(row,t){
  if(row==='telegraphAlt2') return mix(IDLE,KEY_LOAD,span(t,.04,.77));
  if(row==='activeAlt2') return mix(mix(KEY_LOAD,KEY_PIN,span(t,.03,.27)),KEY_TURN,span(t,.41,.85));
  const p=mix(KEY_TURN,IDLE,span(t,.08,.94));
  p.ham-=.40*Math.sin(t*Math.PI);
  return p;
}

// Brace with the key crosswise behind the bell; drive the bit home, then lever it free.
const BURST_BRACE={...IDLE,hy:24,lean:-.23,roll:-.08,twist:.17,head:-.13,rSx:-2.69,rSz:-.61,rEx:-.66,lSx:-2.24,lSz:.76,lEx:-.85,ham:1.48,rHx:-.23,lHx:-.29,rKx:.78,lKx:.78,clap:-.21,mantle:.33};
const BURST_BREAK={...IDLE,hy:17,lean:.38,roll:.07,twist:-.11,head:.21,rSx:-.88,rSz:-.23,rEx:-.38,lSx:-1.04,lSz:.27,lEx:-.47,ham:-.62,rHx:-.48,lHx:-.50,rKx:1.23,lKx:1.19,clap:.33,mantle:-.49};
const BURST_SETTLE={...BURST_BREAK,hy:21,lean:.17,twist:-.29,head:.10,rSx:-.64,lSz:.57,ham:-.17,clap:-.24,rKx:.92,lKx:.94};
function burst(row,t) {
  if(row==='burstBrace') return mix(IDLE,BURST_BRACE,span(t,.025,.63));
  if(row==='burstBreak') return mix(mix(BURST_BRACE,BURST_BREAK,span(t,0,.20)),BURST_SETTLE,span(t,.26,.88));
  const p=mix(BURST_SETTLE,IDLE,span(t,.22,.98));
  return p;
}

export default {
  id: 'keeper',
  cell: [192, 192],
  foot: [96, 144],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death','telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2','burstBrace','burstBreak','burstSettle'],
  build,
  pose(m, row, t) {
    apply(m, row.startsWith('burst')?burst(row,t):row.endsWith('Alt2')?alternate2(row,t):row.endsWith('Alt')?alternate(row,t):POSES[row](t));
    if (row === 'death') m.grounded = [m.legR.knee, m.legL.knee, ...m.halves];
  },
};
