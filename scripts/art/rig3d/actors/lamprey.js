// Lamprey: upright eel in an S-curve, coiled tail, round toothed sucker. Body is beads on a spline.
import { THREE, TAU, ball, cone, glow, group, lerp, mesh, ring, span, tube } from '../core.js';

const SKIN = ['#17333a', '#2c565c', '#4a7d7e', '#82b4ac'];
const BELLY = ['#5c6a5e', '#8c9c86', '#bccaac', '#e4eccc'];
const N = 30;

// Control points from tail tip to head, [x, y, z].
const SHAPES = {
  idle: [[-4, 2, 9], [-11, 2.5, -3], [0, 3.5, -12], [8, 4.5, -2], [0, 7, 3], [0, 15, -5], [0, 24, -3], [0, 29, 6]],
  coil: [[-4, 2, 10], [-13, 2.5, -2], [0, 3.5, -13], [12, 5, -2], [-2, 8, 5], [-3, 12, -9], [0, 19, -11], [0, 22, -6]],
  strike: [[0, 3, -24], [3, 4, -17], [-3, 6, -10], [2, 9, -4], [0, 12, 2], [0, 14, 8], [0, 15, 13], [0, 15, 19]],
  cork: [[-3, 2, 11], [-9, 2.5, 0], [4, 4, -11], [12, 7, -5], [10, 11, 3], [2, 20, 5], [-7, 22, 2], [-11, 18, -4]],
  knot: [[5, 2, 9], [-5, 3, 0], [-8, 8, -11], [-4, 20, -12], [5, 25, -6], [7, 21, 6], [4, 11, 8], [0, 11, 13]],
  snap: [[5, 3, -22], [-6, 5, -15], [3, 9, -9], [-4, 8, -2], [2, 6, 4], [0, 8, 11], [0, 11, 17], [0, 12, 21]],
  limp: [[-3, 2, 3], [4, 2.5, 5], [8, 2.5, -3], [0, 3, -11], [-12, 3.5, -4], [-11, 3.5, 10], [2, 4, 15], [12, 4, 9]],
};

function build() {
  const root = new THREE.Group();
  const radius = i => { const u = i / (N - 1); return u < 0.5 ? lerp(1.6, 5.8, u * 2) : lerp(5.8, 5.2, u * 2 - 1); };
  const beads = Array.from({ length: N }, (_, i) => ({
    back: mesh(root, ball(radius(i)), SKIN),
    belly: mesh(root, ball(radius(i) * 0.72), BELLY),
    r: radius(i),
  }));
  const head = group(root);
  mesh(head, ball(6.2), SKIN).scale.set(1, 1, 1.15);
  const mouth = group(head, 0, 0, 6);
  mesh(mouth, tube(6.4, 4.8, 4, 12), SKIN).rotation.x = Math.PI / 2;
  mesh(mouth, tube(5, 5, 1, 12), 'dark', 0, 0, 2).rotation.x = Math.PI / 2;
  mesh(mouth, ring(5.2, 1.1), 'bone', 0, 0, 2.6);
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * TAU;
    mesh(mouth, cone(1.3, 3.6, 4), 'bone', Math.cos(a) * 4, Math.sin(a) * 4, 3).rotation.z = a + Math.PI / 2;
  }
  const eyes = [-1, 1].map(s => mesh(head, ball(1.8), 'dark', s * 5, 3.2, 2.4));
  const glints = [-1, 1].map(s => mesh(head, ball(0.9), 'cyan', s * 5.8, 4.2, 3.4));
  const gills = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) gills.push({ s, i, m: mesh(root, ball(1.4), 'dark') });
  const crest = Array.from({ length: 9 }, () => mesh(root, cone(1.7, 5, 4), 'teal'));
  return { root, beads, head, mouth, eyes, glints, gills, crest };
}

const X = new THREE.Vector3(1, 0, 0), UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);

/** weights: blend of SHAPES; wave: travelling S-wave amplitude, phase in turns. */
function set(m, weights, { wave = 0, phase = 0, bob = 0, open = 0.8, flare = false, dead = false, stretch = 1, twist = 0 } = {}) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1, 1, 1);
  const points = SHAPES.idle.map((base, i) => {
    const p = new THREE.Vector3();
    let total = 0;
    for (const [name, w] of Object.entries(weights)) {
      p.addScaledVector(new THREE.Vector3(...SHAPES[name][i]), w);
      total += w;
    }
    p.addScaledVector(new THREE.Vector3(...base), 1 - total);
    // Phase lags toward the tail, so the wave runs head to tail.
    p.x += Math.sin(phase * TAU - (7 - i) * 0.9) * wave * (i === 7 ? 0.6 : 1);
    if (i >= 5) p.y += bob * (i - 4) / 3;
    p.z *= stretch;
    // A travelling spiral runs through the flesh; the jaw still leads roughly forward.
    const u = i / 7, angle = twist * Math.sin(Math.PI * u);
    const x = p.x, y = p.y - 8;
    p.x = x * Math.cos(angle) - y * Math.sin(angle);
    p.y = 8 + y * Math.cos(angle) + x * Math.sin(angle);
    return p;
  });
  const curve = new THREE.CatmullRomCurve3(points);
  const spot = u => {
    const p = curve.getPointAt(u), t = curve.getTangentAt(u);
    const n = new THREE.Vector3().crossVectors(X, t).normalize();
    return { p, t, n };
  };
  m.beads.forEach((b, i) => {
    const { p, n } = spot(i / (N - 1));
    b.back.position.copy(p);
    b.belly.position.copy(p).addScaledVector(n, b.r * 0.45);
  });
  const end = spot(1);
  m.head.position.copy(end.p).addScaledVector(end.t, 1);
  const aim = end.t.clone().setY(end.t.y * 0.3 + (dead ? 0 : 0.1)).normalize();
  m.head.quaternion.setFromUnitVectors(FWD, aim);
  m.mouth.scale.set(open, open, 1);
  for (const e of m.eyes) {
    e.material = glow(flare ? '#c4fffa' : '#05070a');
    e.scale.setScalar(flare ? 1.4 : 1);
  }
  for (const e of m.glints) e.visible = !flare && !dead;
  for (const g of m.gills) {
    const { p, n, t } = spot(0.84 - g.i * 0.065);
    const side = new THREE.Vector3().crossVectors(t, n).normalize();
    g.m.position.copy(p).addScaledVector(side, g.s * 5.1).addScaledVector(n, 1);
  }
  m.crest.forEach((c, i) => {
    const { p, n } = spot(0.36 + i * 0.065);
    c.position.copy(p).addScaledVector(n, -5.8);
    c.quaternion.setFromUnitVectors(UP, n.negate());
  });
}

const POSES = {
  idle(m, t) { set(m, {}, { wave: 1.6, phase: t, bob: Math.sin(t * TAU) * 1.2, open: 0.8 + Math.sin(t * TAU) * 0.1 }); },
  walk(m, t) { set(m, {}, { wave: 5, phase: t, bob: Math.sin(t * TAU * 2) * 1.5 }); },
  telegraph(m, t) {
    const k = span(t, 0, 0.7);
    set(m, { coil: k }, { open: lerp(0.8, 1.35, k), flare: k > 0.5, wave: Math.sin(t * 30) * 0.6 * span(t, 0.6, 0.8) });
  },
  active(m, t) {
    const hit = span(t, 0, 0.2), over = Math.sin(span(t, 0.12, 0.55) * Math.PI) * 0.12;
    set(m, { coil: 1 - hit, strike: hit + over }, { open: 1.35, flare: true, stretch: t > 0.05 && t < 0.2 ? 1.12 : 1 });
  },
  recover(m, t) {
    const a = 1 - span(t, 0.1, 0.9);
    set(m, { strike: a }, { open: lerp(0.8, 1.35, a), wave: Math.sin(span(t, 0.4, 1) * Math.PI) * 3, phase: t * 2 });
  },
  telegraphAlt(m, t) {
    const hold = span(t, .02, .71);
    set(m, { cork: hold }, { open: .8 + hold * .42, flare: hold > .55 });
  },
  activeAlt(m, t) {
    const whip = span(t, .025, .32), coil = 1 - whip;
    set(m, { cork: coil, strike: whip }, { open: 1.22, flare: true,
      wave: 4.8 * Math.sin(whip * Math.PI), phase: t * 1.7, twist: Math.sin(whip * Math.PI) * 1.35 });
  },
  recoverAlt(m, t) {
    const fade = 1 - span(t, .06, .94);
    set(m, { strike: fade }, { open: .8 + fade * .42, wave: 3 * Math.sin(t * Math.PI),
      phase: .2 + t * 2, twist: -.55 * Math.sin(t * Math.PI) });
  },
  // Fold the head through an upright loop; then send the kink down the body.
  telegraphAlt2(m, t) {
    const k = span(t, .02, .78);
    set(m, { knot: k }, { open: .8 - .26 * k, flare: k > .78 });
  },
  activeAlt2(m, t) {
    const u = span(t, .01, .29), recoil = span(t, .34, .91);
    set(m, { knot: 1 - u, snap: u * (1 - .22 * recoil) },
      { open: .54 + .83 * u - .53 * recoil, flare: true, wave: 2.8 * Math.sin(u * Math.PI), phase: t * 2 });
  },
  recoverAlt2(m, t) {
    const fade = 1 - span(t, .07, .9);
    set(m, { snap: .78 * fade },
      { open: .8 + .04 * fade - Math.sin(t * TAU * 2) * fade * .16, flare: t < .14, wave: Math.sin(t * Math.PI) * fade * 3.3, phase: t * 2.3 });
  },
  death(m, t) {
    const jolt = Math.sin(span(t, 0, 0.35) * Math.PI), fall = span(t, 0.3, 0.85);
    set(m, { coil: jolt * 0.7, limp: fall }, { open: lerp(1.3, 0.7, fall), wave: jolt * 5, phase: t * 3, dead: t > 0.5 });
  },
  hop(m, t) {
    const crouch = span(t, 0, 0.25) * (1 - span(t, 0.25, 0.4)), air = span(t, 0.25, 0.5);
    set(m, { coil: crouch, strike: air * 0.25 }, { wave: air * 3, phase: t * 2, open: 1 });
    m.lift = Math.sin(Math.max(0, (t - 0.25) / 0.85) * Math.PI) * 12;
  },
  land(m, t) {
    const q = span(t, 0, 0.35) * (1 - span(t, 0.35, 0.65)), r = span(t, 0.4, 0.65) * (1 - span(t, 0.65, 1));
    set(m, { coil: q }, { bob: r * 5, wave: r * 2, phase: t });
    m.root.scale.set(1 + q * 0.15, 1 - q * 0.2, 1 + q * 0.15);
  },
};

export default {
  id: 'lamprey',
  cell: [56, 56],
  foot: [28, 40],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'hop', 'land', 'telegraphAlt', 'activeAlt', 'recoverAlt', 'telegraphAlt2', 'activeAlt2', 'recoverAlt2'],
  build,
  pose(m, row, t) { POSES[row](m, t); },
};
