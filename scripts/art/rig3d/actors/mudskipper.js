// Mudskipper: wide flat head with bulging eyes on top, two fin-arms, ridged dorsal fin, curled tail.
import { THREE, TAU, ball, box, cone, glow, group, lerp, mesh, ramp, span, tube } from '../core.js';

const SKIN = ['#33241a', '#5e452c', '#8a6a44', '#bc9866'];
const BELLY = ['#7a6c52', '#a8987a', '#d2c4a0', '#f2e8c6'];
const FIN = ['#2e1c22', '#4c3440', '#70525a', '#9c7a76'];

function build() {
  const root = new THREE.Group();
  const body = group(root);
  mesh(body, ball(8), SKIN).scale.set(1, 0.9, 1.25);
  mesh(body, ball(6.8), BELLY, 0, -2.4, 2).scale.set(1, 0.8, 1.2);
  for (const [x, y, z] of [[4, 6, -2], [-5, 5, 2], [-2, 6.6, -6]]) mesh(body, ball(1.8), 'wood', x, y, z);
  for (let i = 0; i < 4; i++) mesh(body, cone(3, 12 - i * 1.8, 4), FIN, 0, 11 - i * 1.2, 2 - i * 3.6).rotation.x = -0.7;

  const head = group(body, 0, 3, 9);
  head.scale.setScalar(1.15);
  mesh(head, ball(9), SKIN, 0, 1.5, 1).scale.set(1.25, 0.65, 0.95);
  const jaw = group(head, 0, -1, -1);
  mesh(jaw, ball(8), BELLY, 0, -1.8, 2.5).scale.set(1.2, 0.42, 0.95);
  const maw = mesh(head, ball(6.5), 'dark', 0, -1.5, 3.5);
  // Frown: centre bar with two drooping corners.
  const lips = [mesh(head, box(10, 1.6, 2), 'dark', 0, -0.4, 9.6)];
  for (const s of [-1, 1]) {
    const lip = mesh(head, box(5, 1.6, 2), 'dark', s * 6.6, -1.6, 8.4);
    lip.rotation.set(0, s * 0.45, -s * 0.5);
    lips.push(lip);
  }
  const teeth = [-5, -2, 2, 5].map(x => mesh(head, cone(1.1, 3, 4), 'bone', x, -0.8, 9));
  for (const tooth of teeth) tooth.rotation.x = Math.PI;
  const eyes = [-1, 1].map(s => {
    mesh(head, ball(4.2), SKIN, s * 6, 6, 2);
    const eye = mesh(head, ball(3), 'green', s * 6.3, 7.6, 3.6);
    const pupil = mesh(head, ball(1.2), 'dark', s * 6.5, 8, 6.4);
    return { eye, pupil };
  });

  const arms = [-1, 1].map(s => {
    const shoulder = group(body, s * 7, -1, 4);
    mesh(shoulder, ball(4.2), SKIN);
    mesh(shoulder, tube(3.4, 2.8, 8, 8), SKIN, s * 2, -3.5, 0).rotation.z = s * 0.55;
    const elbow = group(shoulder, s * 4, -6.5, 0);
    mesh(elbow, tube(2.8, 2.4, 7, 8), SKIN, 0, -2.5, 1).rotation.x = -0.35;
    for (let i = -1; i <= 1; i++) {
      const toe = group(elbow, 0, -5.6, 2);
      toe.rotation.y = i * 0.55 + s * 0.2;
      mesh(toe, box(2.6, 1.8, 7), FIN, 0, 0, 3);
    }
    return { s, shoulder, elbow };
  });

  const tail = [];
  let parent = group(body, 0, 0, -8);
  for (let i = 0; i < 5; i++) {
    const seg = group(parent, 0, 0, i ? -5 : 0);
    mesh(seg, ball(5.4 - i * 0.8), SKIN, 0, 0, -2.5).scale.z = 1.3;
    tail.push(seg);
    parent = seg;
  }
  mesh(parent, ball(5), FIN, 0, 1, -7).scale.set(0.25, 1, 0.9);
  return { root, body, head, jaw, maw, lips, teeth, eyes, arms, tail };
}

/** k: coil back, a: leap. */
function set(m, { k = 0, a = 0, bob = 0, pitch = 0, whip = 0, whipPhase = 0, open = 0, step = null, dead = false } = {}) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1, 1, 1);
  m.body.position.set(0, 13 + bob - k * 2, -k * 4 + a * 2);
  m.body.rotation.set(-0.15 - k * 0.55 - a * 0.05 + pitch, 0, 0);
  m.body.scale.set(1 - a * 0.08, 1 - a * 0.08, 1 + a * 0.2);
  const gape = Math.max(open, k * 0.7, a);
  m.head.position.set(0, 3, 9);
  m.head.rotation.set(0.1 - k * 0.15 - gape * 0.25 - pitch * 0.5, 0, 0);
  m.jaw.rotation.x = gape * 0.8;
  m.jaw.position.y = -1 - gape * 2.5;
  m.maw.scale.set(1.15, 0.15 + gape * 0.75, 0.9 + gape * 0.15);
  for (const [i, lip] of m.lips.entries()) lip.visible = gape < (i ? 0.35 : 0.2);
  for (const t of m.teeth) t.visible = gape > 0.35;
  for (const { eye, pupil } of m.eyes) {
    eye.material = dead ? ramp(['#1c2a20', '#283a2c', '#34483a', '#405646']) : glow(k > 0.5 || a > 0.5 ? '#e4ffe8' : '#8affa8');
    eye.scale.setScalar(1 + k * 0.35);
    pupil.visible = k < 0.5;
  }
  for (const [i, { s, shoulder, elbow }] of m.arms.entries()) {
    let swing = 0, up = 0;
    if (step !== null) {
      const q = step * TAU + i * Math.PI;
      swing = -Math.sin(q) * 0.8;
      up = Math.max(0, Math.cos(q)) * 0.9;
    }
    shoulder.rotation.set(0.1 + k * 0.55 + a * 1.4 + swing - pitch, 0, s * (up * 0.4 + a * 0.5));
    elbow.rotation.set(-up * 0.8 - a * 0.1, 0, 0);
  }
  // Tail rests curled round to one side and slightly up.
  m.tail.forEach((seg, i) => {
    const curl = 1 - a;
    seg.rotation.set(
      lerp(0.02, i < 2 ? -0.1 : 0.22, curl) + k * (i ? 0.05 : 0.45),
      curl * (i ? 0.5 : 0.15) + Math.sin(whipPhase * TAU - i * 1.1) * whip,
      0,
    );
  });
}

/** Flat, wide coil with fins splayed; eyes are counter-scaled to stay readable. Call after set(). */
function squash(m, q) {
  m.root.scale.set(1 + q * 0.2, 1 - q * 0.28, 1 + q * 0.05);
  m.body.position.y -= q * 1.5;
  m.body.rotation.x += q * 0.45;
  for (const { eye } of m.eyes) eye.scale.y /= 1 - q * 0.28;
  for (const { s, shoulder } of m.arms) shoulder.rotation.z += s * q * 0.65;
}

// Twitchy: idle and walk are quantised into snappy holds.
const snap = (t, n) => (Math.floor(t * n) + span((t * n) % 1, 0.5, 1)) / n;

// Scorpion bait: chin down, tail hooked above the body; slap into a fin-spread tripod.
function scorpion(m, coil, slap, sink) {
  set(m, { pitch:.48*coil-.2*slap+.36*sink, bob:-3*coil-4*sink, open:.16*coil+.72*slap });
  m.body.rotation.z=.12*coil-.18*slap;
  m.head.rotation.x+=.16*coil-.33*slap;
  for (const {s,shoulder,elbow} of m.arms) {
    shoulder.rotation.z+=s*(.3*coil+1.02*slap+.44*sink);
    shoulder.rotation.x-=.37*coil+.25*slap;
    elbow.rotation.x+=.52*slap-.75*sink;
  }
  for (const [i, seg] of m.tail.entries()) {
    seg.rotation.x+=coil*(i===0?.85:.55)-slap*(i===0?.52:.20);
    seg.rotation.y*=1-.78*(coil+slap);
  }
  m.lift=5*slap;
}

const POSES = {
  idle(m, t) {
    const s = Math.sin(snap(t, 4) * TAU);
    set(m, { bob: s * 1.4, pitch: s * 0.08, whip: 0.15, whipPhase: t, open: t > 0.5 && t < 0.62 ? 0.3 : 0 });
  },
  walk(m, t) {
    set(m, { step: snap(t, 8), bob: Math.max(0, Math.sin(t * TAU)) * 5, pitch: Math.sin(t * TAU * 2) * 0.1, whip: 0.7, whipPhase: t });
  },
  telegraph(m, t) {
    const k = span(t, 0, 0.7);
    set(m, { k, whip: 0.15 * span(t, 0.6, 0.8), whipPhase: t * 4 });
    squash(m, k);
  },
  active(m, t) {
    const hit = span(t, 0, 0.18), over = Math.sin(span(t, 0.1, 0.5) * Math.PI) * 0.12;
    set(m, { k: 1 - hit, a: hit + over, open: 1 });
    squash(m, 1 - hit);
    // Spear: level, slim, fins tucked.
    m.body.rotation.x *= 1 - hit;
    m.head.rotation.x *= 1 - hit;
    m.body.scale.x *= 1 - hit * 0.12;
    m.body.scale.y *= 1 - hit * 0.18;
    for (const { shoulder } of m.arms) shoulder.rotation.z *= 1 - hit * 0.8;
    if (t > 0.05 && t < 0.15) m.body.scale.z *= 1.2;
    m.lift = Math.sin(t * Math.PI * 0.85) * 9;
  },
  recover(m, t) {
    const a = 1 - span(t, 0.1, 0.75);
    set(m, { a, bob: -a * 3, whip: Math.sin(span(t, 0.4, 1) * Math.PI) * 0.7, whipPhase: t * 2 });
    // Shallow U: belly down, head and tail up, easing out with a.
    m.body.rotation.x *= 1 - a;
    m.head.position.y += a * 3;
    m.head.rotation.x -= a * 0.3;
    for (const seg of m.tail) seg.rotation.x += a * 0.16;
    m.lift = 4 * (1 - span(t, 0, 0.25));
  },
  death(m, t) {
    const jolt = Math.sin(span(t, 0, 0.3) * Math.PI), roll = span(t, 0.3, 0.7);
    set(m, { k: jolt, open: roll * 0.5, whip: (1 - span(t, 0.6, 1)) * 0.6, whipPhase: t * 3, dead: t > 0.65 });
    m.root.rotation.z = roll * 1.4;
    for (const { s, shoulder } of m.arms) shoulder.rotation.z = s * roll * 1.1;
    m.lift = Math.sin(roll * Math.PI) * 8;
  },
  hop(m, t) {
    const crouch = span(t, 0, 0.25) * (1 - span(t, 0.25, 0.4)), air = span(t, 0.25, 0.45);
    set(m, { a: air * 0.7, bob: -crouch * 5, pitch: -air * 0.35 + span(t, 0.65, 1) * 0.65, open: air * 0.3 });
    m.lift = Math.sin(Math.max(0, (t - 0.25) / 0.85) * Math.PI) * 14;
  },
  land(m, t) {
    const q = span(t, 0, 0.35) * (1 - span(t, 0.35, 0.65)), r = span(t, 0.4, 0.65) * (1 - span(t, 0.65, 1));
    set(m, { bob: -q * 4 + r * 3, whip: r * 0.6, whipPhase: t * 2 });
    m.root.scale.set(1 + q * 0.2, 1 - q * 0.3 + r * 0.1, 1 + q * 0.15);
  },
  // Belly flop: coil sideways, show the belly midair, then slap flat.
  telegraphAlt(m,t) {
    const k=span(t,0,.76);
    set(m,{k,pitch:-.2*k,whip:.5*k,whipPhase:.4,open:.3});
    squash(m,k); m.root.rotation.z=-.38*k; m.body.rotation.y=.45*k;
  },
  activeAlt(m,t) {
    const jump=span(t,0,.23), flat=span(t,.27,.62), hold=1-span(t,.73,1)*.25;
    set(m,{bob:-3*flat,pitch:-.65*jump+.8*flat,whip:.8*(1-flat),whipPhase:t,open:.55});
    m.root.rotation.z=-.38+1.1*jump-.72*flat;
    m.root.scale.set(1+.32*flat*hold,1-.4*flat*hold,1+.22*flat);
    for(const {s,shoulder} of m.arms) shoulder.rotation.z+=s*(.2+.8*flat);
    m.lift=Math.sin(span(t,0,.62)*Math.PI)*10;
  },
  recoverAlt(m,t) {
    const a=1-span(t,.1,.78), shake=Math.sin(t*TAU*1.8)*a;
    set(m,{bob:-3*a,pitch:.15*a,whip:.6*a,whipPhase:2*t,open:.2});
    m.root.scale.set(1+.24*a,1-.3*a,1+.17*a); m.root.rotation.z=.11*shake;
    for(const {s,shoulder} of m.arms) shoulder.rotation.z+=s*.8*a;
  },
  telegraphAlt2(m,t) { scorpion(m,span(t,0,.77),0,0); },
  activeAlt2(m,t) {
    const slap=span(t,.06,.28), sink=span(t,.31,.76);
    scorpion(m,1-slap,slap*(1-sink),.8*sink);
  },
  recoverAlt2(m,t) { scorpion(m,0,0,.8*(1-span(t,0,.84))); },
};

export default {
  id: 'mudskipper',
  cell: [72, 72],
  foot: [36, 50],
  rows: Object.keys(POSES),
  build,
  pose(m, row, t) { POSES[row](m, t); },
};
