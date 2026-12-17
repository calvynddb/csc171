// Net Weaver: tall spider crab, spiny dusty-rose shell, two arms holding a weighted net.
import { THREE, TAU, ball, cone, glow, group, mesh, span, tube } from '../core.js';
import { limb } from './mirrorCrab.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const ROSE = ['#3a2433', '#684258', '#96687a', '#c4949c'];

function build() {
  const root = new THREE.Group();
  const body = group(root);
  mesh(body, ball(10), ROSE).scale.set(1.05, 0.8, 1.1);
  for (const [x, y, z, rx, rz] of [[0, 8, -2, -0.2, 0], [-6, 6, -4, -0.4, 0.6], [6, 6, -4, -0.4, -0.6], [0, 5, -9, -1.1, 0], [-8, 3, 3, 0, 1.1], [8, 3, 3, 0, -1.1], [0, 7, 5, 0.5, 0]]) {
    mesh(body, cone(2.4, 7, 6), 'bone', x, y + 1, z).rotation.set(rx, 0, rz);
  }
  mesh(body, ball(5), 'slate', 0, -2, 9);
  const eyes = [-1, 1].map(s => mesh(body, ball(2), 'green', s * 3.2, 1, 12.4));
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    legs.push({ s, i, upper: limb(root, 2.4, 2, ROSE), lower: limb(root, 2.2, 1.1, 'steel'), joint: mesh(root, ball(2.4), 'bone') });
  }
  const arms = [-1, 1].map(s => ({ s, upper: limb(root, 3, 2.6, ROSE), fore: limb(root, 2.4, 3, ROSE), hand: mesh(root, ball(3.4), 'slate') }));

  const bundle = group(root);
  mesh(bundle, ball(6.5), 'bone').scale.set(1.3, 0.9, 0.9);
  for (const [rx, ry] of [[0, Math.PI / 2], [1.1, 0.6], [-1, -0.6]]) {
    mesh(bundle, new THREE.TorusGeometry(7, 1, 5, 14), 'wood').rotation.set(rx, ry, 0);
  }
  const tails = [-1, 0, 1].map(i => {
    const g = group(bundle, i * 5, -3, 0);
    mesh(g, tube(0.9, 0.9, 8, 5), 'bone', 0, -4, 0);
    mesh(g, ball(2.2), 'brass', 0, -8.5, 0);
    return g;
  });

  // Open mesh, hinged at the near edge so it can be flung forward.
  const net = group(root);
  const cord = (a, b) => limb(net, 0.9, 0.9, 'bone').userData.set(a, b);
  const at = (i, j) => v((i / 4 - 0.5) * (14 + j * 5.5), Math.sin(i / 4 * Math.PI) * 4 + Math.sin(j / 4 * Math.PI) * 4, j * 5.5);
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    if (i < 4) cord(at(i, j), at(i + 1, j));
    if (j < 4) cord(at(i, j), at(i, j + 1));
    if (j === 4 || (j === 2 && (i === 0 || i === 4))) mesh(net, ball(2.2), 'brass').position.copy(at(i, j));
  }
  return { root, body, eyes, legs, arms, bundle, tails, net };
}

/** k: rear back, a: lunge, curl: dead legs. */
function set(m, { k = 0, a = 0, bob = 0, gait = null, lag = 0, curl = 0, flat = 0, spool = 0, loft = 0, recoil = 0 } = {}) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1, 1, 1);
  const by = 24 + bob + k * 4 - a * 6 - flat * 17, bz = -k * 7 + a * 5;
  m.body.position.set(0, by, bz);
  m.body.rotation.set(-k * 0.6 + a * 0.25, 0, 0);
  for (const e of m.eyes) {
    e.material = glow(k > 0.5 ? '#e8ffee' : '#8affa8');
    e.scale.setScalar(1 + k * 0.5);
  }
  for (const l of m.legs) {
    const { s, i } = l;
    let dz = 0, lift = 0;
    if (gait !== null) {
      const q = gait * TAU + i * 1.4 + (s > 0 ? Math.PI : 0);
      dz = Math.sin(q) * 4.5;
      lift = Math.max(0, Math.cos(q)) * 6;
    }
    const front = i === 0 ? k : 0; // front pair paws the air when reared
    const hip = v(s * 8, by - 2, bz + (1 - i) * 5);
    const foot = v(s * (23 - curl * 14 - front * 3 + spool * (i===0 ? 0 : 4)), lift + front * 16, (1 - i) * 14 + dz + front * 4 - (i === 2 ? k * 4 : 0));
    const knee = v(s * (21 - curl * 2), Math.max(hip.y, foot.y) + 9 - curl * 6 - flat * 2 + lift * 0.3, (hip.z + foot.z) / 2);
    l.upper.userData.set(hip, knee);
    l.lower.userData.set(knee, foot);
    l.joint.position.copy(knee);
  }
  const hold = v(0, by - 5 + k * 26 - a * 2 + flat * 12, bz + 18 - k * 24 + a * 3 - flat * 14);
  hold.y += loft * 22 - spool * 5;
  hold.z += loft * 1.8 - recoil * 4;
  for (const arm of m.arms) {
    const { s } = arm;
    const shoulder = v(s * 7, by, bz + 7);
    const hand = v(s * (7 + a * 4 + flat * 8 - spool * 3 + loft * 4), hold.y - flat * 12 + s * spool * 3, hold.z + flat * 10 + s * spool * 1.6);
    const elbow = v(s * 15, (shoulder.y + hand.y) / 2 - 1 + k * 3, (shoulder.z + hand.z) / 2 + 1);
    arm.upper.userData.set(shoulder, elbow);
    arm.fore.userData.set(elbow, hand);
    arm.hand.position.copy(hand);
  }
  m.bundle.visible = a < 0.4;
  m.bundle.position.copy(hold);
  m.bundle.rotation.set(-k * 0.5, 0, 0);
  m.bundle.scale.setScalar(1 + k * 0.15);
  for (const [i, g] of m.tails.entries()) g.rotation.set(lag + k * 0.7 + Math.sin(lag * 8 + i) * 0.08, 0, 0);
  m.net.visible = !m.bundle.visible;
  m.net.position.set(0, hold.y, hold.z);
  m.net.rotation.set(0.2 - loft * .85, loft * .25, loft * .16);
  m.net.scale.set(0.4 + a * 0.7, 0.6, 0.25 + a * 0.55);
}

// Cat's cradle: flatten a taut diamond in front, release alternate corners like a slingshot.
function catCradle(m, tension, cast, drag) {
  set(m, { spool:.32*tension, a:cast, bob:-5*tension-2*drag, lag:-.48*tension+.44*drag });
  const y=m.body.position.y, z=m.body.position.z;
  const lead=cast+drag;
  m.body.rotation.set(.22*tension+.24*lead, -.2*tension+.33*cast, -.15*tension+.2*cast);
  for (const arm of m.arms) {
    const {s}=arm, shoulder=v(s*7,y,z+7);
    const hand=v(s*(7+15*tension+(s>0?11:3)*cast-11*drag),y-5+(s>0?4:-3)*tension-10*cast-3*drag,z+18-7*tension+(s>0?13:5)*cast-7*drag);
    const elbow=v(s*(15+7*tension+3*lead),(shoulder.y+hand.y)/2-1,(shoulder.z+hand.z)/2+1);
    arm.upper.userData.set(shoulder,elbow); arm.fore.userData.set(elbow,hand); arm.hand.position.copy(hand);
  }
  m.bundle.position.set(0,y-5,z+18-7*tension);
  m.bundle.rotation.y=.8*tension;
  m.bundle.scale.set(1+.62*tension,1-.28*tension,1);
  m.net.position.set(3*cast,y-5-9*cast,z+18+12*cast);
  m.net.rotation.set(.2+.85*cast,.45*cast,-.4*cast);
  m.net.scale.set(.4+.8*cast,.6+.08*cast,.25+.42*cast);
}

const POSES = {
  idle(m, t) { set(m, { bob: Math.sin(t * TAU) * 1.5, lag: Math.sin(t * TAU - 1.3) * 0.2 }); },
  walk(m, t) { set(m, { gait: t, bob: Math.sin(t * TAU * 2) * 1.4, lag: -0.25 + Math.sin(t * TAU * 2 - 1.2) * 0.25 }); },
  telegraph(m, t) { set(m, { k: span(t, 0, 0.7) }); },
  active(m, t) {
    const hit = span(t, 0, 0.2), over = Math.sin(span(t, 0.12, 0.55) * Math.PI) * 0.2;
    set(m, { k: 1 - hit, a: hit + over });
    if (t > 0.06 && t < 0.2) m.net.scale.z *= 1.2;
  },
  recover(m, t) { set(m, { a: 1 - span(t, 0.1, 0.9), lag: Math.sin(span(t, 0.65, 1) * TAU) * 0.35 }); },
  telegraphAlt(m, t) {
    const setFeet = span(t, 0, .68);
    set(m, { spool: setFeet, bob: -setFeet * 3, lag: -setFeet * .35 });
  },
  activeAlt(m, t) {
    const toss = span(t, .05, .27), rack = span(t, .35, .85);
    set(m, { spool: 1 - toss, loft: toss * (1 - rack * .76), a: toss,
      bob: -3 * (1 - toss) + 2 * Math.sin(toss * Math.PI), recoil: rack, lag: rack * .38 });
  },
  recoverAlt(m, t) {
    const down = 1 - span(t, 0, .83);
    set(m, { loft: .24 * down, a: down, recoil: down, lag: .38 * down });
  },
  death(m, t) {
    const jolt = Math.sin(span(t, 0, 0.3) * Math.PI), flat = span(t, 0.25, 0.75);
    set(m, { k: jolt * 0.6, curl: span(t, 0.4, 0.95), flat });
    if (t > 0.5) {
      const drop = span(t, 0.5, 0.9);
      m.bundle.visible = false;
      m.net.visible = true;
      m.net.position.set(0, 28 - drop * 20, -14);
      m.net.rotation.set(0, 0.35 * drop, 0.1 * drop);
      m.net.scale.set(0.8, 0.9, 0.4 + drop * 0.7);
    }
    if (t > 0.65) for (const e of m.eyes) e.material = glow('#1c2c24');
  },
  hop(m, t) {
    const crouch = span(t, 0, 0.25) * (1 - span(t, 0.25, 0.4)), air = span(t, 0.25, 0.45);
    set(m, { bob: -crouch * 9 + air * 2, curl: air * 0.55, lag: -air * 0.6 });
    m.lift = Math.sin(Math.max(0, (t - 0.25) / 0.85) * Math.PI) * 14;
  },
  land(m, t) {
    const q = span(t, 0, 0.35) * (1 - span(t, 0.35, 0.65)), r = span(t, 0.4, 0.65) * (1 - span(t, 0.65, 1));
    set(m, { bob: -q * 13 + r * 5, lag: q * 0.7 - r * 0.4 });
  },
  telegraphAlt2(m,t) { catCradle(m,span(t,0,.72),0,0); },
  activeAlt2(m,t) {
    const cast=span(t,.02,.28), reel=span(t,.35,.94);
    catCradle(m,1-cast,cast*(1-.36*reel),.7*reel);
  },
  recoverAlt2(m,t) {
    const a=1-span(t,0,.85); catCradle(m,0,.64*a,.7*a);
  },
};

export default {
  id: 'netWeaver',
  cell: [80, 80],
  foot: [40, 56],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'hop', 'land', 'telegraphAlt', 'activeAlt', 'recoverAlt', 'telegraphAlt2', 'activeAlt2', 'recoverAlt2'],
  build,
  pose(m, row, t) { POSES[row](m, t); },
};
