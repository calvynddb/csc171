// Acolyte: stooped bell-cult servant, bone and ochre robe, ceramic mask, swinging censer.
import { THREE, TAU, ball, box, cone, ease, glow, group, mesh, ring, span, tube } from '../core.js';

const OCHRE = ['#4a3212', '#7d561d', '#b07e2c', '#d8a847'];
const MASK = ['#8d8a86', '#c3c1bd', '#eae9e4', '#ffffff'];
const SKIN = ['#3c4046', '#62676d', '#8d9297', '#b5babd'];
const SMOKE = ['#9a9a86', '#c0bfa6', '#dedcc0', '#f4f1d6'];

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 18, 0);
  const skirt = group(hips, 0, 2, 0);
  mesh(skirt, tube(7, 11, 15), 'bone', 0, -7, 0);
  mesh(skirt, tube(10.8, 11.4, 2.6), OCHRE, 0, -13.6, 0);
  mesh(skirt, box(5, 14, 1.4), OCHRE, 0, -7.5, 9.4).rotation.x = -0.26;

  const torso = group(hips, 0, 2, 0);
  mesh(torso, tube(8.4, 7.2, 13), 'bone', 0, 6.5, 0).scale.z = 0.85;
  mesh(torso, ball(7.6), 'bone', 0, 9, -3.4);
  mesh(torso, tube(9.8, 9.2, 4), OCHRE, 0, 12, 0).scale.z = 0.85;
  mesh(torso, ring(7.6, 1.2), 'leather', 0, 0.6, 0).rotation.x = Math.PI / 2;
  const bells = [-4.6, 0, 4.6].map(x => {
    const b = group(torso, x, 0, 8.4 - Math.abs(x) * 0.25);
    mesh(b, tube(0.9, 2.1, 3.4), 'brass', 0, -2.4, 0);
    return b;
  });
  // Stiff high collar: a back plate standing behind the head.
  mesh(torso, tube(10, 7, 9, 12), OCHRE, 0, 17, -3.6).scale.z = 0.5;

  const head = group(torso, 0, 19, 3);
  mesh(head, ball(6.2), SKIN);
  mesh(head, ball(5.6), MASK, 0, -0.6, 2.6).scale.set(1, 1.18, 0.7);
  const eyes = [-2.3, 2.3].map(x => mesh(head, box(2.2, 1.3, 1), 'dark', x, 0.3, 6.7));
  const crack = group(head, 0.8, 0, 7);
  mesh(crack, box(1, 5, 0.8), 'dark', 0, 2, 0).rotation.z = 0.5;
  mesh(crack, box(1, 5, 0.8), 'dark', 0, -2, 0).rotation.z = -0.4;

  const arm = side => {
    const shoulder = group(torso, side * 9.4, 11, 0);
    mesh(shoulder, tube(3, 3.6, 8), 'bone', 0, -3.6, 0);
    const elbow = group(shoulder, 0, -7.6, 0);
    mesh(elbow, tube(2.8, 4.6, 7.6), 'bone', 0, -3.4, 0);
    mesh(elbow, tube(4.7, 4.7, 1.8), OCHRE, 0, -6.8, 0);
    mesh(elbow, ball(2.4), SKIN, 0, -8.8, 0);
    return { shoulder, elbow };
  };
  const armR = arm(-1), armL = arm(1);

  const foot = side => {
    const f = group(root, side * 4.8, 0, 3);
    mesh(f, box(5, 3.4, 8), SKIN, 0, 1.7, 1);
    mesh(f, tube(2.2, 2.2, 7), SKIN, 0, 6, -1);
    return f;
  };
  const footR = foot(-1), footL = foot(1);

  // Censer hangs from the right hand; posed in root space so it always obeys gravity.
  const censer = group(root);
  for (let i = 0; i < 3; i++) mesh(censer, ball(0.9), 'brass', 0, -2 - i * 2.6, 0);
  const pot = group(censer, 0, -12, 0);
  mesh(pot, cone(4.2, 3.6), 'brass', 0, 2.8, 0);
  const coal = mesh(pot, tube(4.4, 4.4, 2.8), glow('#fff3a8'));
  mesh(pot, tube(4.8, 2.4, 3.6), 'brass', 0, -2.8, 0);
  const smoke = [0, 1, 2].map(() => mesh(root, ball(2), SMOKE, 0, 20, 0));
  const burst = group(root, 0, 20, 0);
  for (let i = 0; i < 12; i++) mesh(burst, ball(2.6 - (i % 2) * 0.7), SMOKE, Math.sin(i / 12 * TAU) * 9, 0, Math.cos(i / 12 * TAU) * 9);
  return { root, hips, skirt, torso, head, eyes, crack, bells, armR, armL, footR, footL, censer, pot, coal, smoke, burst };
}

// a/az/e censer arm, b/bz/f free arm; cx/cz = censer swing (negative cx swings it forward).
const REST = { hy: 18, lean: 0.34, twist: 0, nod: -0.2, a: -0.75, az: 0.75, e: -0.7, b: -0.15, bz: 0.2, f: -0.6, cx: 0, cz: 0.15, heat: 1, sq: 0 };
const WARN = { ...REST, lean: -0.28, twist: -0.3, nod: 0, a: -2.75, az: 0.4, e: -0.2, b: -0.9, bz: 0.5, f: -0.8, cx: 2.3, heat: 1.6 };
const STRIKE = { ...REST, hy: 15.5, lean: 0.5, twist: 0.25, nod: -0.4, a: -2.15, az: 0.35, e: 0, b: 0.6, bz: 0.7, f: -0.3, cx: -1.45, cz: 0, heat: 1.6 };
const CROUCH = { ...REST, hy: 13, lean: 0.6, a: -0.5, b: -0.2, cz: 0.3, sq: 0.12 };
const AIR = { ...REST, hy: 20, lean: 0.1, a: -1.5, az: 0.8, b: -0.8, bz: 0.7, f: -0.6, cx: 0.5, cz: 0.5, sq: -0.1 };
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * k]));

function apply(m, p, wave = 0) {
  m.root.scale.set(1 + p.sq * 0.7, 1 - p.sq, 1 + p.sq * 0.7);
  m.hips.position.set(0, p.hy, 0);
  m.skirt.rotation.set(0, p.twist * 0.4, 0);
  const wide = 1 + Math.max(0, 18 - p.hy) * 0.05;
  m.skirt.scale.set(wide, (p.hy - 1) / 17, wide);
  m.torso.rotation.set(p.lean, p.twist, 0);
  m.head.rotation.set(p.nod, 0, 0);
  m.crack.visible = false;
  m.bells.forEach((b, i) => b.rotation.set(-p.lean + Math.sin(wave - i * 0.9) * 0.25, 0, 0));
  m.armR.shoulder.rotation.set(p.a, 0, -p.az);
  m.armR.elbow.rotation.set(p.e, 0, 0);
  m.armL.shoulder.rotation.set(p.b, 0, p.bz);
  m.armL.elbow.rotation.set(p.f, 0, 0);
  m.footR.position.set(-4.8, 0, 3);
  m.footL.position.set(4.8, 0, 3);
  m.footR.rotation.set(0, -0.2, 0);
  m.footL.rotation.set(0, 0.2, 0);
  m.root.updateMatrixWorld(true);
  m.censer.position.copy(m.root.worldToLocal(m.armR.elbow.localToWorld(new THREE.Vector3(0, -9, 0))));
  m.censer.rotation.set(p.cx, 0, -p.cz);
  m.coal.scale.setScalar(0.7 + p.heat * 0.3);
  m.coal.visible = p.heat > 0.2;
  m.root.updateMatrixWorld(true);
  const at = m.root.worldToLocal(m.pot.localToWorld(new THREE.Vector3()));
  m.smoke.forEach((s, i) => {
    const k = (wave / TAU + i / 3) % 1;
    s.position.set(at.x + Math.sin(k * 6) * 2, at.y + 4 + k * 15, at.z - k * 4);
    s.scale.setScalar(Math.sin(k * Math.PI) * (0.5 + p.heat * 0.4) + 0.05);
    s.visible = p.heat > 0.2;
  });
  m.burst.visible = false;
  m.burst.position.set(at.x, Math.max(10, at.y), at.z);
  m.burst.scale.setScalar(0.1);
  m.grounded = [m.footR, m.footL];
}

const OFFER_GATHER = { ...REST, hy: 12.5, lean: .61, twist: .08, nod: .27, a: -.65, b: -.58, az: .13, bz: .12, e: -1.3, f: -1.28, heat: .95 };
const OFFER_OPEN = { ...REST, hy: 20, lean: -.13, twist: -.22, nod: -.3, a: -1.56, b: -1.42, az: 1.02, bz: 1.04, e: -.2, f: -.14, heat: 1.42 };
// Deep censer bow: pull it behind the body, then rise and thrust upward with one arm.
const BOW = { ...REST, hy: 10.5, lean: .92, twist: -.38, nod: .31, a: .77, az: .72, e: -.3, b: .4, bz: .66, f: -.15, cx: .72, heat: .85 };
const THRUST = { ...REST, hy: 20, lean: -.22, twist: .16, nod: -.38, a: -2.86, az: .35, e: -.36, b: -1.08, bz: .98, f: -.45, cx: .72, heat: 1.36 };
const BOW_CATCH = { ...THRUST, hy: 18.5, lean: -.04, nod: -.24, a: -2.62, cx: -.28 };
const ROWS = {
  idle(m, t) {
    const w = t * TAU, s = Math.sin(w);
    apply(m, { ...REST, hy: 18 + s * 0.4, lean: 0.34 + s * 0.04, nod: -0.2 + Math.sin(w - 0.8) * 0.08, cx: Math.sin(w - 1.4) * 0.35, cz: 0.1 + Math.cos(w - 1.4) * 0.12 }, w);
    m.torso.rotation.z = s * 0.06;
  },
  walk(m, t) {
    const w = t * TAU, s = Math.sin(w);
    apply(m, { ...REST, hy: 17.2 + Math.abs(s) * 1.2, lean: 0.44, twist: s * 0.16, a: -0.75 - s * 0.2, b: -0.15 + s * 0.4, cx: Math.sin(w - 1.5) * 0.85, cz: 0.15 + Math.cos(w - 1.2) * 0.2 }, w * 2);
    m.torso.rotation.z = Math.cos(w) * 0.12;
    m.skirt.rotation.z = Math.cos(w - 0.6) * 0.1;
    for (const [f, q] of [[m.footL, w], [m.footR, w + Math.PI]]) {
      f.position.z = 3 + Math.sin(q) * 9;
      f.position.y = Math.max(0, Math.cos(q)) * 4;
    }
  },
  telegraph(m, t) {
    apply(m, mix(REST, WARN, ease(t / 0.75)), t * 10);
  },
  active(m, t) {
    const k = span(t, 0.02, 0.32) * 1.14 - span(t, 0.32, 0.65) * 0.14;
    apply(m, mix(WARN, STRIKE, k), t * 11);
    const puff = span(t, 0.25, 1);
    m.burst.visible = t > 0.25;
    m.burst.scale.set(0.4 + puff * 0.9, 1 - puff * 0.3, 0.4 + puff * 0.9);
  },
  recover(m, t) {
    const p = mix(STRIKE, REST, span(t, 0.1, 0.9));
    p.cx += Math.sin(t * 11) * 0.7 * (1 - t);
    apply(m, p, t * TAU * 2);
  },
  telegraphAlt(m, t) { apply(m, mix(REST, OFFER_GATHER, span(t, .03, .74)), t * 3); },
  activeAlt(m, t) {
    const open = span(t, .025, .32);
    apply(m, mix(OFFER_GATHER, OFFER_OPEN, open), t * 5);
    m.burst.visible = t > .29 && t < .85;
    m.burst.scale.set(.24 + open * .39, .6, .24 + open * .39);
  },
  recoverAlt(m, t) { apply(m, mix(OFFER_OPEN, REST, span(t, .1, .94)), t * 3); },
  telegraphAlt2(m, t) {
    const k = span(t, .02, .75);
    apply(m, mix(REST, BOW, k), t * 4);
    m.footL.position.set(4.8, 0, 3 + 7 * k);
  },
  activeAlt2(m, t) {
    const rise = span(t, .01, .28), hold = span(t, .45, .9);
    apply(m, mix(mix(BOW, THRUST, rise), BOW_CATCH, hold), 4 + t * 4);
    m.footL.position.z = 10;
    m.burst.visible = t >= .28 && t < .64;
    m.burst.scale.set(.43, .72, .43);
  },
  recoverAlt2(m, t) {
    apply(m, mix(BOW_CATCH, REST, span(t, .08, .8)), 8 + t * 4);
    m.footL.position.z = 10 - 7 * span(t, .22, .95);
  },
  death(m, t) {
    const jolt = span(t, 0, 0.18) * (1 - span(t, 0.2, 0.4)), knees = span(t, 0.2, 0.55), fall = span(t, 0.55, 0.85);
    const p = mix(REST, { ...REST, hy: 10, lean: 0.5, nod: -0.1, a: -0.9, b: -2.4, bz: 0.3, f: -0.4 }, knees);
    p.lean -= jolt * 0.7;
    p.nod -= jolt * 0.4;
    p.heat = 1 - span(t, 0.65, 0.95);
    apply(m, p, t * 8);
    m.hips.position.set(0, p.hy - fall * 3, fall * 2);
    m.torso.rotation.x = p.lean + fall * 0.95;
    m.skirt.rotation.x = fall * 1.25;
    m.skirt.scale.y = 1 - knees * 0.35;
    m.head.rotation.x = p.nod - fall * 0.2;
    m.crack.visible = t > 0.7;
    for (const f of [m.footR, m.footL]) { f.position.z = 3 - fall * 18; f.position.y = fall * 2; f.rotation.x = fall * 1.2; }
    m.censer.position.lerp(new THREE.Vector3(-18, 4, 16), fall);
    m.censer.rotation.set(-fall * 1.5, 0, -fall * 0.8);
    m.smoke.forEach(s => { s.visible = t < 0.55; });
    m.grounded = [m.torso, m.head, m.footL, m.footR];
  },
  hop(m, t) {
    const p = mix(mix(mix(REST, CROUCH, span(t, 0, 0.3)), AIR, span(t, 0.3, 0.5)), { ...AIR, sq: 0, hy: 16, cx: -0.7 }, span(t, 0.55, 0.85));
    apply(m, p, t * 7);
    const up = span(t, 0.3, 0.5);
    m.footL.position.y = up * 4;
    m.footR.rotation.x = up * 0.7;
    m.lift = Math.sin(span(t, 0.3, 1) * Math.PI * 0.75) * 13;
  },
  land(m, t) {
    const deep = { ...CROUCH, hy: 10, sq: 0.2, lean: 0.75, nod: 0.15, cx: -0.9, a: -1.2 };
    apply(m, mix(mix(mix(AIR, deep, span(t, 0, 0.25)), { ...REST, hy: 20, lean: 0.1, sq: -0.07, cx: 0.7 }, span(t, 0.4, 0.7)), REST, span(t, 0.7, 1)), t * 9);
  },
};

export default {
  id: 'acolyte',
  cell: [80, 80],
  foot: [40, 62],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'hop', 'land', 'telegraphAlt', 'activeAlt', 'recoverAlt', 'telegraphAlt2', 'activeAlt2', 'recoverAlt2'],
  build,
  pose: (m, row, t) => ROWS[row](m, t),
};
