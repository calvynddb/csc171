// The Barbel: armoured catfish on four lizard legs. Also exports the timeline shared by the creature actors.
import { THREE, PALETTE, TAU, ball, box, clamp01, cone, glow, group, lerp, mesh, ramp, span, tube } from '../core.js';

export const ROWS = ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'hop', 'land'];

const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(key => [key, lerp(a[key], b[key], k)]));

/**
 * Turns a row and t into one set of pose numbers. The actor sets every transform from it, so nothing leaks between rows.
 * spec: { rest, tele, smear, act, dead (partials of rest), idle(p,t), walk(p,t), hop (leap height) }
 * Shared keys: lift, sq (+ squash, - stretch), pitch (+ nose up), z, air (leg tuck), eye (0 dark, 1, 2 flared), roll.
 */
export function timeline(spec, row, t) {
  const rest = { lift: 0, sq: 0, pitch: 0, z: 0, air: 0, eye: 1, roll: 0, ...spec.rest };
  const tele = { ...rest, eye: 2, ...spec.tele }, smear = { ...rest, eye: 2, ...spec.smear };
  const act = { ...rest, eye: 2, ...spec.act }, dead = { ...rest, eye: 0, ...spec.dead };
  let p = { ...rest };
  if (row === 'idle') spec.idle(p, t);
  else if (row === 'walk') spec.walk(p, t);
  else if (row === 'telegraph') {
    p = mix(rest, tele, span(t, 0, 0.7));
    p.z += Math.sin(t * 40) * span(t, 0.7, 0.8) * 0.6;
  } else if (row === 'active') p = t < 0.3 ? mix(tele, smear, span(t, 0, 0.2)) : mix(smear, act, span(t, 0.3, 0.7));
  else if (row === 'recover') p = mix(act, rest, span(t, 0.1, 0.95));
  else if (row === 'death') {
    p = mix(rest, dead, span(t, 0.3, 0.8));
    const stagger = Math.sin(clamp01(t / 0.35) * Math.PI);
    p.pitch += stagger * 0.25;
    p.z -= stagger * 3;
    p.lift += Math.sin(span(t, 0.35, 0.8) * Math.PI) * 5;
    p.sq += Math.sin(span(t, 0.8, 1) * Math.PI) * 0.12;
    p.eye = t < 0.6 ? 1 : 0;
  } else if (row === 'hop') {
    const crouch = span(t, 0, 0.22) * (1 - span(t, 0.22, 0.4)), up = span(t, 0.25, 0.45);
    p.sq = crouch * 0.24 - up * (1 - span(t, 0.5, 0.75)) * 0.16;
    p.lift += Math.sin(clamp01((t - 0.25) / 0.75) * Math.PI * 0.85) * spec.hop;
    p.pitch += up * 0.28 - span(t, 0.65, 1) * 0.45;
    p.air = up * (1 - span(t, 0.85, 1) * 0.6);
  } else if (row === 'land') {
    p.sq = t < 0.2 ? lerp(0, 0.1, span(t, 0, 0.2)) : t < 0.45 ? lerp(0.1, 0.3, span(t, 0.2, 0.4))
      : t < 0.72 ? lerp(0.3, -0.12, span(t, 0.45, 0.72)) : lerp(-0.12, 0, span(t, 0.72, 1));
    p.pitch += -0.18 * (1 - span(t, 0, 0.3));
  }
  return p;
}

/** Whole-body part of a pose. */
export function frame(m, p) {
  m.root.rotation.set(0, 0, p.roll);
  m.root.scale.set(1 + p.sq * 0.6, 1 - p.sq, 1 + p.sq * 0.6);
  m.root.position.z = p.z;
  m.lift = p.lift;
  for (const e of m.eyes) {
    e.material = p.eye < 0.5 ? ramp(PALETTE.dark) : p.eye > 1.5 ? glow('#f2ffc0') : ramp(PALETTE.green);
    e.scale.setScalar(p.eye > 1.5 ? 1.5 : 1);
  }
}

const SKIN = ['#142a33', '#274b57', '#3d6d78', '#62989e'];
const LIMB = ['#0e1d27', '#1b3643', '#2b505d', '#457580'];

function build() {
  const root = new THREE.Group();
  const body = group(root, 0, 11, -9);
  mesh(body, ball(11), SKIN, 0, 2, 9).scale.set(1.1, 0.9, 1.3);
  mesh(body, ball(9.4), 'bone', 0, -2, 10).scale.set(1.05, 0.65, 1.3);
  for (let i = 0; i < 4; i++) {
    const plate = mesh(body, cone(3.8 - i * 0.25, 7, 4), 'bone', 0, 12.4 - Math.abs(i - 1.5) * 1.1, 16 - i * 6.2);
    plate.rotation.x = -0.5;
    plate.scale.x = 0.8;
  }
  const tail = group(body, 0, 2, -3);
  mesh(tail, cone(6.5, 15), SKIN, 0, 0, -7).rotation.x = -Math.PI / 2;
  mesh(tail, box(1.8, 11, 6), SKIN, 0, 1, -14).rotation.x = -0.4;

  const head = group(body, 0, 2, 19);
  mesh(head, ball(10), SKIN, 0, 1.5, 3).scale.set(1.42, 0.68, 1);
  mesh(head, ball(9.4), 'bone', 0, -0.4, 4.6).scale.set(1.4, 0.24, 1);
  const jaw = group(head, 0, -1, -1);
  mesh(jaw, ball(8.8), 'bone', 0, -2.6, 5.4).scale.set(1.36, 0.38, 0.98);
  const mouth = mesh(head, ball(7.5), 'dark', 0, -2, 5);
  const eyes = [-1, 1].map(s => {
    mesh(head, ball(3.6), SKIN, s * 7.4, 6, 6);
    return mesh(head, box(3, 2.8, 2), 'green', s * 7.8, 6.6, 9.2);
  });

  const whiskers = [];
  for (const [s, y, z, len, out] of [[-1, 1.5, 10, 7, 1], [1, 1.5, 10, 7, 1], [-1, -3, 11, 3.8, 0.4], [1, -3, 11, 3.8, 0.4]]) {
    const segs = [];
    let parent = group(head, s * (out > 0.5 ? 10 : 5), y, z);
    for (let i = 0; i < 3; i++) {
      const seg = group(parent, 0, i ? -len : 0, 0);
      mesh(seg, tube(1.5 - i * 0.3, 1.2 - i * 0.3, len, 6), 'bone', 0, -len / 2, 0);
      segs.push(seg);
      parent = seg;
    }
    whiskers.push({ segs, s, out });
  }

  const leg = (parent, x, y, z) => {
    const g = group(parent, x, y, z);
    mesh(g, ball(5.2), LIMB);
    mesh(g, tube(4.4, 3.6, 9), LIMB, 0, -4, 0);
    mesh(g, box(8, 3.4, 9.4), LIMB, 0, -8.8, 1.8);
    for (const tx of [-2.6, 0, 2.6]) mesh(g, box(1.8, 2.2, 2.6), 'bone', tx, -9.4, 6.8);
    return g;
  };
  // Order FL, FR, BL, BR.
  const legs = [leg(body, 13.5, -0.5, 16), leg(body, -13.5, -0.5, 16), leg(root, 13, 10.5, -9), leg(root, -13, 10.5, -9)];
  return { root, body, head, jaw, mouth, tail, whiskers, legs, eyes };
}

const SPEC = {
  hop: 16,
  rest: { jaw: 0.08, head: 0, flare: 0, whip: 0, sway: 0, bob: 0, step: 0, phase: 0, limp: 0 },
  tele: { pitch: 0.85, lift: 0, jaw: 0.85, flare: 1, head: -0.1, z: -3, whip: -0.2 },
  smear: { pitch: -0.12, jaw: 1.1, z: 8, sq: -0.15, whip: 1.3, flare: 0.3 },
  act: { pitch: -0.16, jaw: 0.95, z: 7, sq: 0.1, head: 0.12, whip: -0.5, flare: 0.5 },
  dead: { roll: Math.PI, jaw: 0.4, limp: 1, air: 0.7, flare: 0.8 },
  idle(p, t) {
    p.bob = Math.sin(t * TAU) * 0.7;
    p.jaw += Math.max(0, Math.sin(t * TAU)) * 0.16;
    p.sway = Math.sin(t * TAU) * 0.05;
    p.whip = Math.sin(t * TAU - 1.3) * 0.18;
  },
  walk(p, t) {
    p.step = 1;
    p.phase = t * TAU;
    p.sway = Math.sin(t * TAU) * 0.16;
    p.bob = Math.abs(Math.cos(t * TAU)) * 1.6;
    p.whip = Math.sin(t * TAU * 2 - 1.8) * 0.45;
  },
};

export default {
  id: 'barbel',
  cell: [72, 72],
  foot: [36, 50],
  rows: [...ROWS,'telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2'],
  build,
  pose(m, row, t) {
    const second = row.endsWith('Alt2');
    const p = timeline(SPEC, second || row.endsWith('Alt') ? 'idle' : row, second ? 0 : t);
    frame(m, p);
    m.body.position.y = 11 + p.bob;
    m.body.rotation.set(-p.pitch, p.sway * 0.7, -p.sway * 0.8);
    m.head.rotation.set(p.head, p.sway * 0.8, p.sway * 0.5);
    m.jaw.rotation.x = p.jaw * 0.75;
    m.mouth.scale.set(1.3, 0.1 + p.jaw * 0.55, 1.05);
    m.mouth.position.y = -1.5 - p.jaw * 2.5;
    m.tail.rotation.set(p.pitch * 0.5, -p.sway * 2.2, 0);
    for (const { segs, s, out } of m.whiskers) {
      segs.forEach((g, i) => g.rotation.set(
        (i ? 0.25 : -0.35) - p.whip * (0.4 + i * 0.3) - p.flare * (i ? 0.15 : 0.5),
        0,
        s * ((i ? -0.35 : 1.7) * out + p.flare * (i ? 0.15 : 0.5) - p.limp * 0.5),
      ));
    }
    m.legs.forEach((g, i) => {
      const front = i < 2, s = i % 2 ? -1 : 1, q = p.phase + (i === 0 || i === 3 ? 0 : Math.PI);
      g.rotation.set(-Math.sin(q) * 0.6 * p.step + (front ? p.pitch * 0.2 - p.air * 0.8 : p.air * 0.9), 0, s * (0.12 + p.air * 0.3));
      g.position.y = (front ? -0.5 : 10.5) + Math.max(0, Math.cos(q)) * 3.5 * p.step;
    });
    if (row !== 'death') m.grounded = [m.legs[2], m.legs[3]];
    // Whisker snap: tuck the chin and gather the roots; the tips crack outward last.
    if (second) {
      const gather = row === 'telegraphAlt2' ? span(t, 0, .74) : row === 'activeAlt2' ? 1 - span(t, 0, .24) : 0;
      const strike = row === 'activeAlt2' ? span(t, .03, .29) * (1 - .32 * span(t, .43, 1))
        : row === 'recoverAlt2' ? .68 * (1 - span(t, .07, .84)) : 0;
      const lash = row === 'activeAlt2' ? span(t, .12, .30) * (1 - .26 * span(t, .48, 1))
        : row === 'recoverAlt2' ? .74 * (1 - span(t, .13, .95)) : 0;
      m.body.position.y = 11 - 3.4 * gather + .7 * strike;
      m.body.rotation.x = .23 * gather - .34 * strike;
      m.head.rotation.x = .34 * gather - .39 * strike;
      m.jaw.rotation.x = .06 + .7 * strike;
      m.mouth.scale.y = .145 + .41 * strike;
      m.tail.rotation.x = -.83 * gather + .3 * strike;
      m.legs.forEach((g, i) => {
        g.rotation.x += (i < 2 ? .41 : -.28) * gather - .18 * strike;
        g.rotation.z += (i % 2 ? -1 : 1) * (.13 * gather + .22 * strike);
      });
      for (const { segs, s, out } of m.whiskers) segs.forEach((g, i) => {
        g.rotation.x += (i ? .53 : .1) * gather - (.7 + .18 * i) * lash;
        g.rotation.z += s * out * (.32 * gather + (.23 + i * .18) * lash);
        g.rotation.y = -s * out * (.22 * gather + .34 * lash);
      });
    }
    // Tail slap: the front legs brace while the hindquarter and whiskers counterrotate.
    if(row.endsWith('Alt')) {
      const k=row==='telegraphAlt'? -span(t,0,.8) : row==='activeAlt'? -1+2.1*span(t,0,.34)-.23*span(t,.62,1) : .87*(1-span(t,0,.85));
      const brace=row==='recoverAlt'?1-span(t,0,.76):row==='telegraphAlt'?span(t,0,.8):1;
      m.body.rotation.set(.16*brace,-.51*k,-.19*k);
      m.body.position.y=11-2*brace;
      m.head.rotation.y=.28*k;
      m.tail.rotation.set(-.15*brace,1.08*k,.29*k);
      m.legs.forEach((g,i)=>{g.rotation.x=(i<2?-.22:.3)*brace;g.rotation.z=(i%2?-1:1)*(.12+.24*brace);});
      for(const {segs} of m.whiskers) segs.forEach((g,i)=>g.rotation.y=-k*(.15+i*.16));
    }
  },
};
