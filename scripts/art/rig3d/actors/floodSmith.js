// Boss: the Flood Smith. A squat kiln-bellied smith with one huge hammer arm, tongs and a back chimney.
import { THREE, TAU, ball, box, glow, group, lerp, mesh, ring, span, tube } from '../core.js';

const TEAL = ['#0d2a33', '#16505a', '#227076', '#3d9c94'];
const DEEP = ['#08181f', '#0f323b', '#184c55', '#287078'];
const IRON = ['#1c2230', '#343e54', '#56667e', '#8c9eb6'];
const EYE = '#9ff5ee';

// Barrel torso profile [radius, height].
const BARREL = [[0, 0], [17, 0], [23, 9], [24.5, 20], [21, 33], [12, 40], [0, 41]];

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 27, 0);
  mesh(hips, tube(15, 13, 10), DEEP, 0, 0, 0).scale.z = 0.82;

  const body = group(hips, 0, 2, 0);
  mesh(body, new THREE.LatheGeometry(BARREL.map(([r, y]) => new THREE.Vector2(r, y)), 16), TEAL).scale.z = 0.84;
  for (const [r, y] of [[21.8, 6], [22, 31]]) {
    const band = mesh(body, ring(r, 1.6), IRON, 0, y, 0);
    band.rotation.x = Math.PI / 2;
    band.scale.y = 0.84;
  }
  // Kiln belly: brass rim, dark throat, cool glow behind two grate bars.
  mesh(body, ball(9.5), 'dark', 0, 17, 18).scale.z = 0.4;
  mesh(body, ring(10, 2.1), 'brass', 0, 17, 21);
  const kiln = mesh(body, ball(6.5), glow(EYE), 0, 16, 20.5);
  for (const x of [-3.2, 3.2]) mesh(body, box(2, 17, 1.6), IRON, x, 17, 24);

  // Head sits low and forward so no shoulder can hide it.
  const head = group(body, 0, 41, 11);
  mesh(head, ball(8.4), IRON).scale.set(1, 0.92, 0.95);
  mesh(head, box(13, 9, 3), 'steel', 0, -1, 7);
  mesh(head, box(11.5, 3.8, 1), 'dark', 0, 0.2, 8.8);
  const eyes = group(head, 0, 0.2, 9.8);
  for (const x of [-3, 3]) mesh(eyes, box(3.2, 2.4, 0.8), glow(EYE), x, 0, 0);
  mesh(head, box(15, 2.4, 4), 'brass', 0, 4.6, 6.5);

  const chimney = group(body, 7, 30, -17);
  mesh(chimney, tube(5.2, 6.4, 27), IRON, 0, 12, 0);
  mesh(chimney, ring(5.4, 1.5), 'brass', 0, 25.5, 0).rotation.x = Math.PI / 2;
  const flue = mesh(chimney, ball(3.6), glow(EYE), 0, 26, 0);
  chimney.rotation.x = -0.28;

  // Right arm: oversized, with the only pauldron.
  const armR = (() => {
    const shoulder = group(body, -23, 32, 0);
    mesh(shoulder, ball(11.5), 'brass', -2, 2, 0).scale.set(1.15, 0.82, 1.1);
    mesh(shoulder, tube(10, 11.5, 3), IRON, -2, -3.5, 0);
    mesh(shoulder, tube(6.8, 6, 15), DEEP, 0, -8, 0);
    const elbow = group(shoulder, 0, -15, 0);
    mesh(elbow, ball(6), IRON);
    mesh(elbow, tube(7.8, 6.2, 14), IRON, 0, -7, 0);
    const hand = group(elbow, 0, -16, 0);
    mesh(hand, ball(6.4), DEEP);
    return { shoulder, elbow, hand };
  })();
  // Left arm: small, holding smith's tongs.
  const armL = (() => {
    const shoulder = group(body, 22, 31, 0);
    mesh(shoulder, ball(6), IRON);
    mesh(shoulder, tube(4.2, 3.6, 14), DEEP, 0, -7, 0);
    const elbow = group(shoulder, 0, -14, 0);
    mesh(elbow, tube(4, 3.4, 13), IRON, 0, -6.5, 0);
    const hand = group(elbow, 0, -14, 0);
    mesh(hand, ball(3.8), DEEP);
    for (const s of [1, -1]) {
      mesh(hand, box(2.2, 15, 2.2), 'steel', s * 2.4, -8, 1).rotation.z = s * 0.18;
      mesh(hand, box(2.4, 6, 2.4), 'steel', s * 2.4, -17, 1).rotation.z = -s * 0.5;
    }
    return { shoulder, elbow, hand };
  })();

  const hammer = group(armR.hand);
  mesh(hammer, tube(2.1, 2.1, 46), 'wood', 0, -16, 0);
  const hammerHead = group(hammer, 0, -40, 0);
  mesh(hammerHead, box(15, 15, 22), 'brass');
  for (const z of [-12.5, 12.5]) mesh(hammerHead, box(18, 18, 5), IRON, 0, 0, z);

  const leg = side => {
    const hip = group(hips, side * 12, -3, 0);
    mesh(hip, tube(7.5, 6.5, 12), DEEP, 0, -5.5, 0);
    const knee = group(hip, 0, -11, 0);
    mesh(knee, ball(6.8), IRON);
    mesh(knee, tube(6.6, 7.6, 10), IRON, 0, -5, 0);
    mesh(knee, box(15, 5.5, 18), IRON, 0, -10.5, 3);
    mesh(knee, box(15.4, 2.2, 3), 'brass', 0, -10.5, 11);
    return { hip, knee };
  };
  const legR = leg(-1), legL = leg(1);

  const sparks = [0, 1, 2, 3, 4, 5].map(i => {
    const s = mesh(root, box(3.4, 3.4, 3.4), i % 2 ? glow(EYE) : IRON);
    s.userData.angle = i * Math.PI / 3 + 0.3;
    return s;
  });
  return { root, hips, body, head, eyes, kiln, flue, armR, armL, hammer, legR, legL, sparks };
}

// hp = hammer pitch in model space: -1.1 rests forward-down, -4.2 hangs back over the head.
const IDLE = {
  hy: 27, lean: 0.14, twist: 0, nod: 0, rSx: -0.35, rSz: -0.3, rEx: -0.55, lSx: -0.2, lSz: 0.3, lEx: -0.6,
  hp: -1.12, rHx: -0.14, rKx: 0.26, lHx: -0.14, lKx: 0.26, glow: 1, eye: 1, sparks: 0, squish: 0,
};
const TELEGRAPH = {
  ...IDLE, hy: 21, lean: -0.3, twist: -0.18, nod: 0.12, rSx: -3.0, rSz: -0.2, rEx: -0.35, lSx: -2.5, lSz: -0.35, lEx: -0.5,
  hp: -4.15, rHx: -0.55, rKx: 0.9, lHx: -0.35, lKx: 0.8, glow: 1.6, eye: 2,
};
const STRIKE = {
  ...IDLE, hy: 19, lean: 0.45, twist: 0.1, nod: -0.25, rSx: -1.0, rSz: -0.12, rEx: -0.05, lSx: -1.1, lSz: -0.2, lEx: -0.3,
  hp: -1.65, rHx: -0.85, rKx: 1.2, lHx: -0.2, lKx: 0.9, glow: 1.4, eye: 1.5,
};
const DRAG = { ...STRIKE, hy: 24, lean: 0.34, nod: 0.25, rSx: -0.55, rEx: -0.4, lSx: -0.3, hp: -1.5, rHx: -0.4, rKx: 0.6, lKx: 0.5, glow: 0.7, eye: 1 };
// Volley and spit: hammer grounded behind, tongs levelled, kiln swollen. Nothing goes overhead.
const AIM = {
  ...IDLE, hy: 25, lean: -0.16, twist: 0.3, nod: -0.06, rSx: 0.45, rSz: -0.55, rEx: -0.15, lSx: -1.55, lSz: 0.05, lEx: -0.05,
  hp: 0.85, rHx: -0.05, rKx: 0.3, lHx: -0.6, lKx: 0.7, glow: 2.2, eye: 2,
};
const SHOT = { ...AIM, hy: 22, lean: 0.3, twist: 0.12, nod: 0.12, lSx: -1.75, glow: 1.5, eye: 1.4 };
const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(k => [k, lerp(a[k], b[k], t)]));

function apply(m, p) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1 + p.squish * 0.4, 1 - p.squish, 1 + p.squish * 0.4);
  m.hips.position.set(0, p.hy, 0);
  m.body.rotation.set(p.lean, p.twist, 0);
  m.head.rotation.set(p.nod - p.lean * 0.5, 0, 0);
  m.eyes.scale.set(1, Math.max(0.001, p.eye), 1);
  const g = Math.max(0.001, p.glow);
  m.kiln.scale.set(g, g, 0.35);
  m.flue.scale.setScalar(g);
  m.armR.shoulder.rotation.set(p.rSx, 0, p.rSz);
  m.armR.elbow.rotation.set(p.rEx, 0, 0);
  m.armL.shoulder.rotation.set(p.lSx, 0, p.lSz);
  m.armL.elbow.rotation.set(p.lEx, 0, 0);
  m.hammer.rotation.set(p.hp - p.lean - p.rSx - p.rEx, 0, -p.rSz);
  m.legR.hip.rotation.set(p.rHx, 0, -0.1);
  m.legR.knee.rotation.set(p.rKx, 0, 0);
  m.legL.hip.rotation.set(p.lHx, 0, 0.1);
  m.legL.knee.rotation.set(p.lKx, 0, 0);
  m.sparks.forEach((s, i) => {
    const a = s.userData.angle, r = 7 + p.sparks * (14 + i * 1.5);
    s.visible = p.sparks > 0.01 && p.sparks < 0.99;
    s.position.set(-16 + Math.cos(a) * r, 5 + Math.sin(p.sparks * Math.PI) * (12 + i * 2.4), 40 + Math.sin(a) * r * 0.6);
    s.rotation.set(p.sparks * 4 + i, p.sparks * 2, 0);
  });
  m.grounded = [m.legR.knee, m.legL.knee];
}

const UNDERHAND_LOAD = { ...IDLE, hy: 22, lean: .23, twist: -.53, nod: .1, rSx: .33, rSz: -.74, rEx: -.39,
  lSx: -.83, lSz: .62, hp: -.18, lHx: -.52, lKx: .64, rHx: -.48, rKx: .75, glow: 1.48 };
const UNDERHAND_FINISH = { ...IDLE, hy: 27, lean: -.19, twist: .46, nod: -.11, rSx: -2.32, rSz: -.54, rEx: -.24,
  lSx: -.55, lSz: .65, hp: -3.24, lHx: -.46, lKx: .7, rHx: -.1, rKx: .31, glow: 1.55 };
// Drag the head across the floor, stamp a low cross-body sweep and catch the haft at the thigh.
const RAKE_LOAD = {...IDLE,hy:20,lean:.41,twist:.76,nod:.25,rSx:.39,rSz:-.45,rEx:-.62,lSx:-1.38,lSz:-.24,lEx:-.61,hp:-.75,rHx:-.64,rKx:1.12,lHx:.25,lKx:.55,glow:1.52};
const RAKE_HIT = {...IDLE,hy:20,lean:.23,twist:-.73,nod:-.12,rSx:-1.15,rSz:.52,rEx:-.16,lSx:-.4,lSz:.79,lEx:-.55,hp:-1.56,rHx:.19,rKx:.52,lHx:-.81,lKx:1.06,glow:1.72};
const RAKE_CATCH = {...RAKE_HIT,hy:22,lean:.28,twist:-.42,rSx:-.66,rSz:.31,hp:-1.34,glow:1.32};
// The furnace closes as the sledge rises. Legs fail a little under the strike.
const BURST_BRACE={...IDLE,hy:22,lean:-.13,twist:.31,nod:-.13,rSx:-2.48,rSz:-.52,rEx:-.64,lSx:-2.21,lSz:.55,lEx:-.75,hp:-2.46,rHx:-.39,rKx:.83,lHx:-.42,lKx:.85,glow:.61};
const BURST_BREAK={...IDLE,hy:16,lean:.54,twist:-.11,nod:.26,rSx:-.88,rSz:.22,rEx:-.27,lSx:-1.07,lSz:-.15,lEx:-.54,hp:-.99,rHx:-.62,rKx:1.34,lHx:-.53,lKx:1.28,glow:1.19};
const BURST_SETTLE={...BURST_BREAK,hy:20,lean:.43,twist:.16,nod:.07,hp:-1.07,rSx:-.68,rKx:1.05,lKx:.97,glow:.92};
const ROWS = {
  idle(t) {
    const s = Math.sin(t * TAU), lag = Math.sin(t * TAU - 1.2);
    return { ...IDLE, hy: 27 + s * 1.3, lean: 0.14 + s * 0.035, nod: -lag * 0.07, lSx: -0.2 + lag * 0.12, glow: 1 + s * 0.18 };
  },
  walk(t) {
    const p = t * TAU, s = Math.sin(p);
    return {
      ...IDLE, hy: 27 - Math.abs(Math.cos(p)) * 1.5, lean: 0.22, twist: s * 0.14,
      rHx: -0.14 - s * 0.5, rKx: 0.28 + Math.max(0, Math.cos(p)) * 0.8, lHx: -0.14 + s * 0.5, lKx: 0.28 + Math.max(0, -Math.cos(p)) * 0.8,
      lSx: -0.2 - s * 0.35, hp: -1.05 - Math.abs(s) * 0.12,
    };
  },
  telegraph(t) {
    const p = mix(IDLE, TELEGRAPH, span(t, 0, 0.7));
    const held = span(t, 0.72, 1);
    p.glow += held * 0.2;
    p.lean += Math.sin(t * 40) * 0.012 * held;
    return p;
  },
  active(t) {
    const smash = span(t, 0, 0.24), settle = span(t, 0.24, 0.75);
    const p = mix(TELEGRAPH, STRIKE, smash);
    p.squish = 0.12 * Math.sin(settle * Math.PI);
    p.lean += Math.sin(settle * Math.PI) * 0.12;
    p.sparks = span(t, 0.22, 0.95);
    return p;
  },
  aim(t) {
    const p = mix(IDLE, AIM, span(t, 0, 0.6));
    p.glow += Math.sin(t * TAU * 3) * 0.25 * span(t, 0.5, 1);
    return p;
  },
  shoot(t) {
    const kick = Math.sin(span(t, 0, 0.7) * Math.PI);
    const p = mix(AIM, SHOT, span(t, 0, 0.2));
    p.lean -= kick * 0.3;
    p.squish = 0.07 * kick;
    p.glow += kick * 0.8;
    return p;
  },
  recover(t) {
    const p = t < 0.5 ? mix(STRIKE, DRAG, span(t, 0.05, 0.45)) : mix(DRAG, IDLE, span(t, 0.5, 1));
    const pant = Math.sin(t * TAU * 2) * Math.sin(t * Math.PI);
    p.hy += pant * 1.8;
    p.nod += pant * 0.12;
    return p;
  },
  telegraphAlt(t) { return mix(IDLE, UNDERHAND_LOAD, span(t, .04, .76)); },
  activeAlt(t) {
    const rise = span(t, .02, .3);
    const pose = mix(UNDERHAND_LOAD, UNDERHAND_FINISH, rise);
    pose.hp -= Math.sin(rise * Math.PI) * .26;
    pose.glow += Math.sin(rise * Math.PI) * .19;
    return pose;
  },
  recoverAlt(t) { return mix(UNDERHAND_FINISH, IDLE, span(t, .12, .93)); },
  telegraphAlt2(t) { return mix(IDLE,RAKE_LOAD,span(t,.04,.76)); },
  activeAlt2(t) {
    const p = mix(mix(RAKE_LOAD,RAKE_HIT,span(t,.03,.27)),RAKE_CATCH,span(t,.39,.94));
    p.sparks = span(t,.27,.91);
    return p;
  },
  recoverAlt2(t) { return mix(RAKE_CATCH,IDLE,span(t,.10,.93)); },
  burstBrace(t) { return mix(IDLE,BURST_BRACE,span(t,.02,.64)); },
  burstBreak(t) { return mix(mix(BURST_BRACE,BURST_BREAK,span(t,0,.2)),BURST_SETTLE,span(t,.26,.88)); },
  burstSettle(t) {
    const p=mix(BURST_SETTLE,IDLE,span(t,.25,.98));
    p.nod+=.11*Math.sin(t*Math.PI*2)*(1-t);
    return p;
  },
  death(t) {
    const jolt = span(t, 0, 0.15) * (1 - span(t, 0.15, 0.35)), knees = span(t, 0.2, 0.5);
    const p = { ...IDLE };
    p.hy = lerp(27, 17, knees);
    p.lean = 0.14 - jolt * 0.4 + knees * 0.28;
    p.nod = -jolt * 0.3 + knees * 0.4;
    p.rHx = p.lHx = lerp(-0.14, -0.2, knees);
    p.rKx = p.lKx = lerp(0.26, 1.5, knees);
    p.rSx = lerp(-0.35, -0.7, knees);
    p.rSz = lerp(-0.3, -0.7, knees);
    p.hp = lerp(-1.12, -1.5, knees);
    p.glow = 1 + jolt * 0.6 - span(t, 0.45, 0.85) * 2;
    p.eye = 1 + jolt - span(t, 0.5, 0.85) * 2;
    return p;
  },
};

export default {
  id: 'floodSmith',
  cell: [160, 160],
  foot: [80, 128],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'aim', 'shoot', 'telegraphAlt', 'activeAlt', 'recoverAlt', 'telegraphAlt2','activeAlt2','recoverAlt2','burstBrace','burstBreak','burstSettle'],
  build,
  pose(m, row, t) {
    apply(m, ROWS[row](t));
    if (row === 'death') {
      // Keels over sideways once on its knees.
      const fall = span(t, 0.55, 0.9);
      m.root.rotation.z = fall * 1.15;
      m.root.position.x = fall * 10;
      if (fall > 0) m.grounded = null;
    }
  },
};
