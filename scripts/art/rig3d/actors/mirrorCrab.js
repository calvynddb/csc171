// Mirror Crab: wide dark mirror slab on six jointed legs, big right claw.
import { THREE, TAU, ball, box, glow, group, mesh, ramp, span, tube } from '../core.js';

const UP = new THREE.Vector3(0, 1, 0);
/** Tapered segment that can be stretched between any two points each frame. */
export function limb(parent, r0, r1, mat) {
  const m = mesh(parent, tube(r1, r0, 1, 7), mat);
  m.userData.set = (a, b) => {
    const d = new THREE.Vector3().subVectors(b, a);
    m.position.addVectors(a, b).multiplyScalar(0.5);
    m.scale.y = d.length();
    m.quaternion.setFromUnitVectors(UP, d.normalize());
  };
  return m;
}
const v = (x, y, z) => new THREE.Vector3(x, y, z);
const MIRROR = ['#0c1226', '#18244a', '#27396a', '#41598f'];
const STREAK = ['#8fb4c8', '#b4d6e2', '#d8f2f6', '#f4ffff'];

function build() {
  const root = new THREE.Group();
  const body = group(root);
  mesh(body, tube(17, 15, 8, 10), 'slate').scale.z = 0.72;
  mesh(body, tube(16, 12, 3, 10), 'bone', 0, -4.5, 0).scale.z = 0.72;
  const shards = [[-24, 14], [22, -16], [27, 9], [-18, -18]].map(([x, z], i) => {
    const p = mesh(root, new THREE.ConeGeometry(4.5 - i * 0.5, 2, 3), ramp(STREAK), x, 1, z);
    p.rotation.y = i * 2;
    return p;
  });
  const shell = group(body, 0, 5, -1);
  mesh(shell, tube(15, 22, 9, 8), MIRROR, 0, 2, 0).scale.z = 0.74;
  mesh(shell, tube(15, 15, 1, 8), MIRROR, 0, 7, 0).scale.z = 0.74;
  const streak = [
    mesh(shell, box(27, 1.4, 4), ramp(STREAK), 0, 7.6, 0),
    mesh(shell, box(14, 1.4, 2), ramp(STREAK), 4, 7.6, 5),
  ];
  for (const s of streak) s.rotation.y = 0.55;
  const crack = [0.0, 1.9, -1.1].map((a, i) => {
    const c = mesh(shell, box(26 - i * 6, 1, 2), 'dark', i * 2 - 2, 8.6, i * 2 - 2);
    c.rotation.y = a - 0.4;
    return c;
  });

  const eyes = [-1, 1].map(s => {
    const stalk = group(body, s * 5, 2, 11);
    mesh(stalk, tube(1.2, 1.5, 8, 6), 'slate', 0, 3.5, 0);
    const eye = mesh(stalk, ball(2.4), 'green', 0, 8, 0.5);
    return { stalk, eye };
  });
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    legs.push({
      s, i,
      upper: limb(root, 3.4, 3, 'steel'), lower: limb(root, 3, 1.4, 'slate'),
      joint: mesh(root, ball(3), 'teal'),
    });
  }
  const claws = [-1, 1].map(s => {
    const arm = limb(root, 3.6, 3.2, 'slate'), elbow = mesh(root, ball(3.8), 'teal');
    const fore = limb(root, 3.2, 3.6, 'slate');
    const hand = group(root);
    mesh(hand, ball(6), 'steel', 0, 0, 2).scale.set(0.85, 0.9, 1.15);
    const upper = group(hand, 0, 2.2, 6), lower = group(hand, 0, -2.2, 6);
    mesh(upper, new THREE.ConeGeometry(3.6, 12, 6), 'steel', 0, 0.6, 5).rotation.x = Math.PI / 2;
    mesh(lower, new THREE.ConeGeometry(2.6, 10, 6), 'steel', 0, -0.4, 4).rotation.x = Math.PI / 2;
    return { s, arm, elbow, fore, hand, upper, lower };
  });
  return { root, shards, body, shell, streak, crack, eyes, legs, claws };
}

/** k: wind-up weight, a: strike weight. */
function set(m, { k = 0, a = 0, bob = 0, sway = 0, gait = null, open = 0.2, curl = 0, dead = 0 } = {}) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1, 1, 1);
  const y = 13 + bob - k * 1.5;
  m.body.position.set(sway, y, a * 4);
  m.body.rotation.set(0, a * 0.2, 0);
  m.shell.rotation.set(k * 0.6 - a * 0.1, 0, 0);
  m.shell.position.set(0, 5 + k * 8, -1);
  for (const [i, s] of m.streak.entries()) {
    s.material = k > 0.5 ? glow('#ffffff') : ramp(STREAK);
    s.scale.set(1, 1, 1 + k * (i ? 1 : 0.8));
  }
  for (const c of [...m.crack, ...m.shards]) c.visible = false;
  for (const { stalk, eye } of m.eyes) {
    stalk.rotation.set(0.15 - k * 0.2 + Math.sin(bob * 2) * 0.08, 0, 0);
    eye.material = glow('#8affa8');
    eye.scale.setScalar(1 + k * 0.45);
  }
  for (const l of m.legs) {
    const { s, i } = l;
    const z = (1 - i) * 8.5;
    let dx = 0, lift = 0;
    if (gait !== null) {
      const q = gait * TAU + i * 2.1 + (s > 0 ? Math.PI : 0);
      dx = Math.sin(q) * 4;
      lift = Math.max(0, Math.cos(q)) * 6;
    }
    const hip = v(s * 13 + sway, y - 1, z * 0.7);
    const foot = v(s * (28 - curl * 20) + dx, lift + curl * 20 - dead * 22, z * 1.45);
    const knee = v((hip.x + foot.x) / 2 + s * 5, Math.max(hip.y, foot.y) + 5 + lift * 0.4 - dead * 17, (hip.z + foot.z) / 2);
    l.upper.userData.set(hip, knee);
    l.lower.userData.set(knee, foot);
    l.joint.position.copy(knee);
  }
  for (const c of m.claws) {
    const { s } = c;
    const big = s < 0 ? a : 0;
    const shoulder = v(s * 12 + sway, y, 9);
    const elbow = v(s * (28 - k * 6 - big * 10) + sway, y + 4 + k * 2, 12 - k * 6 + big * 8);
    const hand = v(s * (28 - k * 14 - big * 20) + sway, y + 15 - k * 6 - big * 10, 14 - k * 2 + big * 20);
    c.arm.userData.set(shoulder, elbow);
    c.fore.userData.set(elbow, hand);
    c.elbow.position.copy(elbow);
    c.hand.position.copy(hand);
    c.hand.rotation.set(-0.8 + k * 0.5 + big * 0.8, -s * 0.2, 0);
    c.hand.scale.setScalar((s < 0 ? 1.5 : 1.05) * (1 + big * 0.15));
    const o = open + (s < 0 ? a * 0.65 : 0) - k * 0.15;
    c.upper.rotation.x = -o;
    c.lower.rotation.x = o * 0.7;
  }
}


// The near claw cuts across the target while the off hand holds the guard.
// Both are redrawn as linked sections; the shell and planted legs bank into the rake.
function scissor(m,load,cut,reset) {
  const a=load*(1-reset), b=cut*(1-reset);
  set(m,{bob:-5*a,sway:-3*a+7*b,open:.2+.75*a-.65*b});
  m.body.rotation.set(-.07*a,.21*a-.45*b,.17*a-.31*b);
  m.shell.rotation.z=.14*a-.26*b;
  const y=m.body.position.y, drift=m.body.position.x;
  for(const c of m.claws) {
    const s=c.s, big=s<0, shoulder=v(s*12+drift,y,9);
    const elbow=v(s*(28+(big?6:2)*a-13*b)+drift,y+4+5*a-2*b,12+5*b);
    const hand=v(s*(28+(big?11:5)*a-(big?48:33)*b)+drift,y+15+(big?2:4)*a-9*b,14+(big?9:6)*a+9*b);
    c.arm.userData.set(shoulder,elbow); c.fore.userData.set(elbow,hand); c.elbow.position.copy(elbow);
    c.hand.position.copy(hand);
    c.hand.rotation.set(-.8+.53*b,-s*.2+s*(.67*a-1.28*b),s*.1*a);
    const jaw=.2+.82*a-.70*b;
    c.upper.rotation.x=-jaw;
    c.lower.rotation.x=jaw*.7;
  }
}

// Shield-flower: mate the pincers over the face, then peel them apart to thrust the eyes through.
function flower(m, gather, open) {
  set(m, { bob: 4*gather-6*open, open: .2 });
  const y=m.body.position.y;
  m.body.rotation.x=-.26*gather+.3*open;
  m.shell.rotation.x=-.16*gather+.16*open;
  for (const l of m.legs) {
    const { s, i }=l, z=(1-i)*9;
    const hip=v(s*13,y-1,z*.7), foot=v(s*(28+8*gather+3*open),0,z*1.45+(i===0?6*open:-3*gather));
    const knee=v((hip.x+foot.x)/2+s*5, y+5, (hip.z+foot.z)/2);
    l.upper.userData.set(hip,knee); l.lower.userData.set(knee,foot); l.joint.position.copy(knee);
  }
  for (const c of m.claws) {
    const s=c.s, shoulder=v(s*12,y,9);
    const elbow=v(s*(28-7*gather+4*open),y+4+12*gather+2*open,12+8*open);
    const hand=v(s*(28-22*gather+4*open),y+15+13*gather-9*open,14+1*gather+9*open);
    c.arm.userData.set(shoulder,elbow); c.fore.userData.set(elbow,hand); c.elbow.position.copy(elbow);
    c.hand.position.copy(hand);
    c.hand.rotation.set(-.8-.35*gather+.32*open,-s*(.2+.67*gather-.53*open),s*(.65*gather-.58*open));
    c.upper.rotation.x=-.2+.08*gather-.72*open;
    c.lower.rotation.x=.14-.06*gather+.5*open;
  }
  for (const { stalk } of m.eyes) stalk.rotation.x-=.4*open;
}

const POSES = {
  idle(m, t) {
    set(m, { bob: Math.sin(t * TAU) * 0.8, open: 0.2 + (t > 0.5 && t < 0.7 ? 0.3 : 0) });
  },
  walk(m, t) {
    set(m, { gait: t, bob: Math.sin(t * TAU * 2) * 0.5, sway: Math.sin(t * TAU) * 2 });
  },
  telegraph(m, t) { set(m, { k: span(t, 0, 0.7), bob: Math.sin(t * 40) * 0.3 * span(t, 0.6, 0.8) }); },
  active(m, t) {
    const hit = span(t, 0, 0.18);
    const over = Math.sin(span(t, 0.1, 0.5) * Math.PI) * 0.2;
    set(m, { k: 1 - hit, a: hit + over });
    if (t > 0.05 && t < 0.15) m.claws[0].hand.scale.z *= 1.4;
  },
  recover(m, t) { set(m, { a: 1 - span(t, 0.15, 0.9), open: 0.2 + Math.sin(span(t, 0.6, 1) * Math.PI) * 0.2 }); },
  death(m, t) {
    const jolt = Math.sin(span(t, 0, 0.3) * Math.PI), flip = span(t, 0.25, 0.7);
    set(m, { k: jolt * 0.5, dead: span(t, 0.45, 1), curl: span(t, 0.45, 1) * 0.4, open: 0.2 + jolt * 0.5 });
    m.root.rotation.z = flip * Math.PI * 0.94;
    m.lift = Math.sin(flip * Math.PI) * 9;
    if (t > 0.65) {
      for (const c of m.shards) c.visible = true;
      // Shards are scattered on the floor, so undo the body flip for them.
      m.root.updateMatrixWorld(true);
      m.shards.forEach((p, i) => {
        const x = [-24, 22, 27, -18][i], z = [14, -16, 9, -18][i], a = m.root.rotation.z;
        p.position.set(x * Math.cos(a), -x * Math.sin(a), z);
        p.rotation.z = -a;
      });
      m.grounded = [m.body];
      for (const c of m.crack) c.visible = true;
      for (const { eye } of m.eyes) eye.material = glow('#1c2c24');
    }
  },
  hop(m, t) {
    const crouch = span(t, 0, 0.25) * (1 - span(t, 0.25, 0.4));
    const air = span(t, 0.25, 0.45);
    set(m, { bob: -crouch * 5 + air * 2, open: 0.2 + air * 0.4, curl: air * 0.35 });
    m.lift = Math.sin(Math.max(0, (t - 0.25) / 0.85) * Math.PI) * 14;
  },
  land(m, t) {
    const q = span(t, 0, 0.35) * (1 - span(t, 0.35, 0.65)), r = span(t, 0.4, 0.65) * (1 - span(t, 0.65, 1));
    set(m, { bob: -q * 7 + r * 3, open: 0.2 + q * 0.4 });
    m.root.scale.set(1 + q * 0.1, 1 - q * 0.15 + r * 0.06, 1 + q * 0.1);
  },
  telegraphAlt(m,t) { const q=span(t,0,.72); scissor(m,q,0,0); },
  activeAlt(m,t) { scissor(m,1,span(t,0,.24),span(t,.29,1)*.18); },
  recoverAlt(m,t) { scissor(m,1,1,.18+.82*span(t,.04,.93)); },
  telegraphAlt2(m,t) { flower(m,span(t,0,.72),0); },
  activeAlt2(m,t) {
    const a=span(t,.04,.28), settle=span(t,.45,.92);
    flower(m,1-a,a*(1-.44*settle));
  },
  recoverAlt2(m,t) { flower(m,0,.56*(1-span(t,0,.85))); },
};

export default {
  id: 'mirrorCrab',
  cell: [96, 96],
  foot: [48, 66],
  rows: Object.keys(POSES),
  build,
  pose(m, row, t) { POSES[row](m, t); },
};
