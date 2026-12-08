// Caster: drowned hierophant, floating violet robe, void face, violet orb.
import { THREE, TAU, ball, box, cone, ease, glow, group, mesh, ring, span, tube } from '../core.js';

const ROBE = ['#1d1230', '#37215a', '#523482', '#7a55ab'];
const TRIM = ['#2c1c4a', '#553a86', '#7f5cb8', '#ac8ade'];
const SKIN = ['#3c414c', '#666d78', '#969da6', '#c3c9ce'];
const LIGHT = '#dfc0ff';

function build() {
  const root = new THREE.Group();
  // Hem segments are nested so the bottom can trail behind.
  const skirt = group(root, 0, 22, 0);
  mesh(skirt, new THREE.CylinderGeometry(7.4, 10, 10, 10, 1, true), ROBE, 0, -5, 0);
  const hem = group(skirt, 0, -9, 0);
  mesh(hem, new THREE.CylinderGeometry(9.8, 12.6, 9, 10, 1, true), ROBE, 0, -4, 0);
  for (let i = 0; i < 9; i++) {
    const a = i / 9 * TAU;
    mesh(hem, cone(3.6, i % 2 ? 9 : 6, 4), i % 2 ? ROBE : TRIM, Math.sin(a) * 9.6, -10, Math.cos(a) * 9.6).rotation.x = Math.PI;
  }
  mesh(skirt, box(4.4, 17, 1.4), TRIM, 0, -8, 10.2).rotation.x = -0.2;

  const torso = group(root, 0, 22, 0);
  mesh(torso, tube(8.6, 7.4, 14), ROBE, 0, 7, 0).scale.z = 0.8;
  mesh(torso, tube(5, 12, 6), TRIM, 0, 13.5, 0).scale.z = 0.8;
  for (const x of [-8, 8]) mesh(torso, ball(2.8), 'brass', x, 13, 4.6);

  const belt = group(root, 0, 23, 0);
  mesh(belt, ring(8, 1.6), 'brass').rotation.x = Math.PI / 2;
  mesh(belt, box(1.8, 9, 1.8), 'brass', 3, -4, 9);
  mesh(belt, ball(2.2), 'brass', 3, -9, 9.4);

  const head = group(torso, 0, 20, 0.5);
  mesh(head, ball(8), ROBE).scale.set(1, 1.05, 0.95);
  const tip = group(head, 0, 4, -1);
  mesh(tip, cone(6.6, 18), ROBE, 0, 8, 0);
  mesh(head, ball(6), 'dark', 0, -0.8, 4.4).scale.set(1, 1.15, 0.8);
  mesh(head, ring(6.3, 1.1), TRIM, 0, -0.6, 7).scale.y = 1.12;
  const eyes = [-2.5, 2.5].map(x => mesh(head, box(2.6, 2.2, 1), glow(LIGHT), x, -0.4, 9.4));

  const arm = side => {
    const shoulder = group(torso, side * 10, 12, 0);
    mesh(shoulder, tube(3, 3.6, 8), ROBE, 0, -4, 0);
    const elbow = group(shoulder, 0, -8, 0);
    mesh(elbow, tube(2.8, 5.2, 8), ROBE, 0, -3.6, 0);
    mesh(elbow, tube(5.3, 5.3, 1.6), TRIM, 0, -7.4, 0);
    const hand = group(elbow, 0, -9.4, 0);
    mesh(hand, box(4, 3.6, 3), SKIN);
    for (const x of [-1.8, 0, 1.8]) mesh(hand, box(1.3, 5.4, 1.4), SKIN, x, -3.6, 0.4).rotation.z = x * 0.14;
    const spark = mesh(hand, ball(2), glow(LIGHT), 0, -6.4, 1);
    return { shoulder, elbow, hand, spark };
  };
  const armR = arm(-1), armL = arm(1);

  const orb = group(root, 0, 30, 0);
  mesh(orb, ball(5), glow('#a877ee'));
  mesh(orb, ball(3), glow('#f2e4ff'), 0, 0.5, 3);
  for (let i = 0; i < 4; i++) mesh(orb, box(1.6, 1.6, 1.6), glow(LIGHT), Math.sin(i * TAU / 4) * 7.4, Math.cos(i * TAU / 4) * 7.4, 0);
  return { root, skirt, hem, torso, belt, head, tip, eyes, armR, armL, orb };
}

// a/az/e right arm (casting), b/bz/f left; trail = hem drag.
const REST = { h: 3.5, lean: 0.06, twist: 0, nod: 0, a: -1.0, az: 0.45, e: -1.15, b: -0.3, bz: 0.4, f: -0.5, trail: 0.08, flare: 0, orb: 0, sq: 0 };
const WARN = { ...REST, h: 6, lean: -0.3, twist: -0.35, nod: 0.12, a: -3.35, az: 0.35, e: -0.55, b: -2.9, bz: 0.25, f: -0.7, trail: -0.15, flare: 0.1, orb: 1 };
const STRIKE = { ...REST, h: 2, lean: 0.45, twist: 0.3, nod: -0.3, a: -1.6, az: -0.05, e: -0.05, b: 0.7, bz: 0.7, f: -0.2, trail: 0.3, flare: 0.12, orb: 0.8 };
const CROUCH = { ...REST, h: 0, lean: 0.35, a: -0.4, e: -0.9, b: -0.2, flare: 0.3, sq: 0.18 };
const AIR = { ...REST, lean: -0.05, a: -2.2, az: 0.8, e: -0.4, b: -2.0, bz: 0.9, f: -0.4, trail: 0.2, flare: -0.15, sq: -0.14 };
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * k]));

function apply(m, p, wave = 0) {
  m.root.scale.set(1 + p.sq * 0.7, 1 - p.sq, 1 + p.sq * 0.7);
  m.torso.position.set(0, 22, 0);
  m.torso.rotation.set(p.lean, p.twist, 0);
  m.torso.scale.set(1, 1, 1);
  m.skirt.rotation.set(p.trail * 0.5 + Math.sin(wave - 1) * 0.04, p.twist * 0.4, 0);
  m.skirt.scale.set(1 + p.flare * 0.5, 1, 1 + p.flare * 0.5);
  m.hem.rotation.set(p.trail * 0.7 + Math.sin(wave - 2) * 0.1, 0, Math.cos(wave - 2) * 0.05);
  m.hem.scale.set(1 + p.flare, 1, 1 + p.flare);
  m.belt.position.set(0, 23, 0);
  m.belt.scale.setScalar(1);
  m.belt.rotation.set(p.trail * 0.2, 0, 0);
  m.head.position.set(0, 20, 0.5);
  m.head.rotation.set(p.nod, 0, 0);
  m.tip.rotation.set(-0.35 - p.trail * 0.6 + Math.sin(wave - 1.8) * 0.12, 0, 0);
  m.eyes.forEach(e => { e.visible = true; e.scale.set(1 + p.orb * 0.35, 1 + p.orb * 0.35, 1); });
  m.armR.shoulder.rotation.set(p.a, 0, -p.az);
  m.armR.elbow.rotation.set(p.e, 0, 0);
  m.armR.hand.rotation.set(0, 0, 0);
  m.armL.shoulder.rotation.set(p.b, 0, p.bz);
  m.armL.elbow.rotation.set(p.f, 0, 0);
  m.armR.spark.visible = true;
  m.armR.spark.scale.setScalar(1 + p.orb * 0.5);
  m.armL.spark.visible = p.orb > 0.5;
  m.orb.visible = false;
  m.orb.position.set(0, 30, 0);
  m.orb.scale.setScalar(0.1);
  m.lift = Math.max(0, p.h);
  m.grounded = [m.hem];
}
/** Puts the orb above the casting hand, pushed `out` units forward. */
function orbAt(m, size, out = 0, spin = 0) {
  m.root.updateMatrixWorld(true);
  const at = m.root.worldToLocal(m.armR.hand.localToWorld(new THREE.Vector3(0, -8, 2)));
  m.orb.position.set(at.x * (1 - out / 40), at.y, at.z + out);
  m.orb.scale.setScalar(Math.max(0.1, size));
  m.orb.rotation.z = spin;
  m.orb.visible = size > 0.1;
}


// Two-hand bow cast: obscured spark -> off-hand sights -> shoulders draw apart.
const DRAW = { ...REST, h: .8, lean: .39, twist: -.62, nod: -.14,
  a: .68, az: .41, e: -.8, b: -1.46, bz: .27, f: -.15, trail: -.32, flare: .2 };
const SNAP = { ...REST, h: 7, lean: -.13, twist: .39, nod: -.15,
  a: -1.82, az: .3, e: -.18, b: .58, bz: .96, f: -.28, trail: .43, flare: -.13 };
const BANK = { ...SNAP, h: 5, lean: .13, twist: .52,
  a: -2.16, az: .26, e: -1.12, b: .12, bz: .7, flare: .07 };
const ROWS = {
  idle(m, t) {
    const w = t * TAU, s = Math.sin(w);
    apply(m, { ...REST, h: 3.5 + s * 1.6, lean: 0.06 + s * 0.03, a: -1.0 + Math.sin(w + 0.7) * 0.18, e: -1.15 + Math.sin(w + 1.3) * 0.2, b: -0.3 + Math.sin(w - 0.6) * 0.1 }, w);
    m.armR.spark.scale.setScalar(1 + Math.sin(w * 2) * 0.25);
  },
  walk(m, t) {
    const w = t * TAU, s = Math.sin(w);
    apply(m, { ...REST, h: 3.5 + Math.sin(w * 2) * 1.4, lean: 0.24, twist: s * 0.18, nod: -0.15, a: -0.9 + s * 0.4, b: -0.3 - s * 0.7, trail: 0.22 }, w * 2);
    m.torso.rotation.z = Math.cos(w) * 0.07;
    m.hem.rotation.z = s * 0.16;
  },
  telegraph(m, t) {
    apply(m, mix(REST, WARN, ease(t / 0.75)), t * 8);
    orbAt(m, span(t, 0.1, 0.85) * (1 + 0.1 * Math.sin(t * 30)), 0, t * 5);
  },
  active(m, t) {
    const k = span(t, 0.02, 0.3) * 1.15 - span(t, 0.3, 0.65) * 0.15;
    apply(m, mix(WARN, STRIKE, k), t * 9);
    const out = span(t, 0.3, 0.75);
    orbAt(m, (1 - span(t, 0.5, 0.85)) * 0.9, out * 20, t * 9);
    m.orb.scale.z *= 1 + Math.sin(out * Math.PI) * 1.2;
  },
  recover(m, t) {
    const k = span(t, 0.1, 0.95), p = mix(STRIKE, REST, k);
    p.trail += Math.sin(t * 10) * 0.2 * (1 - t);
    p.orb *= 1 - t;
    apply(m, p, k * TAU);
  },
  death(m, t) {
    const jolt = span(t, 0, 0.2) * (1 - span(t, 0.2, 0.45)), sink = span(t, 0.3, 0.8), flat = span(t, 0.5, 0.95);
    apply(m, { ...REST, h: 3.5 * (1 - span(t, 0.2, 0.4)) + jolt * 4, lean: -jolt * 0.5 + sink * 1.35, nod: -jolt * 0.5 + sink * 0.3, a: -1 - jolt * 1.4 + sink * 0.2, e: -1.15 + sink, b: -0.3 - jolt * 1.8, flare: flat * 0.55, trail: 0 }, t * 6);
    // The body drains out of the robe: everything flattens, the belt stays on top.
    m.skirt.scale.y = 1 - flat * 0.3;
    m.skirt.rotation.x = 0;
    m.torso.position.set(0, 22 - sink * 17, -flat * 2);
    m.torso.scale.set(1 + flat * 0.2, 1 - flat * 0.55, 1 - flat * 0.55);
    m.head.position.set(0, 20 - flat * 4, 0.5 + flat * 3);
    m.eyes.forEach(e => { e.visible = t < 0.55; });
    m.armR.spark.visible = t < 0.4;
    m.belt.position.set(0, 23 - sink * 9, sink * 5);
    m.belt.scale.setScalar(1 + flat * 0.25);
    m.belt.rotation.x = flat * 0.25;
    m.grounded = null;
  },
  hop(m, t) {
    const p = mix(mix(mix(REST, CROUCH, span(t, 0, 0.3)), AIR, span(t, 0.3, 0.5)), { ...AIR, sq: 0, flare: 0.25, trail: -0.2 }, span(t, 0.55, 0.85));
    p.h = Math.sin(span(t, 0.3, 1) * Math.PI * 0.75) * 15;
    apply(m, p, t * 7);
  },
  land(m, t) {
    const deep = { ...CROUCH, sq: 0.2, flare: 0.5, lean: 0.55, nod: 0.2 };
    const p = mix(mix(mix(AIR, deep, span(t, 0, 0.25)), { ...REST, h: 6, sq: -0.08, flare: -0.05 }, span(t, 0.4, 0.7)), REST, span(t, 0.7, 1));
    if (t < 0.4) p.h = 0;
    apply(m, p, t * 9);
  },
  // Draw a wand-like figure eight with the glowing hand, letting robe and free arm counter the arc.
  telegraphAlt(m, t) {
    const g=span(t, .04, .75), turn=Math.sin(g*TAU), loop=Math.sin(g*TAU*2);
    const p={...REST,h:3+g*2,lean:.08-.21*g,twist:.37*turn-.35*g,nod:.1*g,
      a:-1-1.4*g+.57*loop, az:.45+.72*g+.42*turn,e:-1.15+.43*g+.35*loop,
      b:-.3-.65*g,bz:.4+.56*g,f:-.5-.22*g,trail:.08-.26*turn,flare:.09*g};
    apply(m,p,t*4);
    m.armR.hand.rotation.z=.65*turn-.25*g;
    orbAt(m,.16+.6*g,0,t*6);
  },
  activeAlt(m, t) {
    const q=span(t,0,.24), follow=span(t,.26,1);
    const p={...REST,h:5-3*q,lean:-.13+.37*q,twist:-.35+1.07*q-.21*follow,nod:.10-.34*q,
      a:-2.4+.63*q,az:1.17-1.03*q,e:-.72+.61*q,b:-.95+1.22*q,bz:.96-.2*q,
      f:-.72+.46*q,trail:.08+.51*q,flare:.09+.14*q};
    apply(m,p,t*5);
    m.armR.hand.rotation.z=-.25+1.08*q-.38*follow;
    // The gem remains at the wrist; the real projectile is the only flying spell.
    orbAt(m,.76*(1-span(t,.18,.42)),0,t*6);
  },
  telegraphAlt2(m, t) {
    const k = span(t, 0, .68);
    apply(m, mix(REST, DRAW, k), t * 7);
    orbAt(m, .13 + .41 * k, 0, t * 4);
  },
  activeAlt2(m, t) {
    const draw = span(t, .01, .27), bank = span(t, .31, .87);
    apply(m, mix(mix(DRAW, SNAP, draw), BANK, bank), 7 + t * 5);
    orbAt(m, .54 * (1 - span(t, .25, .47)), 0, 4 + t * 6);
  },
  recoverAlt2(m, t) {
    apply(m, mix(BANK, REST, span(t, .08, .91)), 12 + t * 4);
  },
  recoverAlt(m, t) {
    const k=1-span(t,.05,1);
    apply(m,{...REST,h:3.5-1.5*k,lean:.06+.18*k,twist:.51*k,nod:-.24*k,
      a:-1-.77*k,az:.45-.31*k,e:-1.15+1.04*k,b:-.3+.57*k,bz:.4+.36*k,
      f:-.5+.24*k,trail:.08+.51*k,flare:.23*k},t*5);
    m.armR.hand.rotation.z=.45*k;
  },
};

export default {
  id: 'caster',
  cell: [80, 80],
  foot: [40, 62],
  rows: [...Object.keys(ROWS).filter(row => !row.endsWith('Alt2')), 'telegraphAlt2', 'activeAlt2', 'recoverAlt2'],
  build,
  pose: (m, row, t) => ROWS[row](m, t),
};
