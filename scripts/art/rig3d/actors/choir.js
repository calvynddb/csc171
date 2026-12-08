// Boss: the Choir. Three drowned singers hanging by the wrists from a broken brass bell-yoke on stone posts.
import { THREE, TAU, ball, box, cone, glow, group, lerp, mesh, ring, span, tube } from '../core.js';

const ROBE = ['#161d2a', '#28354a', '#3f5272', '#5f789c'];
const SKIN = ['#4a4f58', '#787e88', '#a3a8b0', '#cdd1d6'];
const STONE = ['#1e2226', '#373d44', '#555d66', '#7c858e'];
const MOUTH = '#8affa8';
const BEAM_Y = 92, POST_X = 42, BEND = 0.55;
const HALF = POST_X / Math.cos(BEND);
// [half (+1 left, -1 right), distance from its post, scale, hunch, phase delay in frames]: left tall, middle leader, right small.
const SINGERS = [[1, HALF * 0.42, 1.15, 0, 0], [1, HALF - 3, 1.05, 0, 1], [-1, HALF * 0.42, 0.86, 0.5, 2]];

function singer(parent, x, s, hunch, halo) {
  const anchor = group(parent, x, -3, 0);
  const swing = group(anchor);
  const fig = group(swing);
  fig.scale.setScalar(s);
  mesh(fig, box(9, 3, 4), 'brass', 0, 0, 0);
  for (const side of [1, -1]) {
    mesh(fig, ball(2.3), SKIN, side * 2.2, -3, 0);
    mesh(fig, tube(1.9, 2.4, 16), ROBE, side * 4.8, -11, 0).rotation.z = side * 0.36;
  }
  const chest = group(fig, 0, -19, 0);
  mesh(chest, tube(6.2, 8, 15), ROBE, 0, -7.5, 0).scale.z = 0.8;
  mesh(chest, ring(5.6, 1.6), 'bone', 0, -1, 0.3).rotation.x = Math.PI / 2 - 0.2;
  const head = group(chest, 0, 3, 1 + hunch * 3);
  mesh(head, ball(5.4), SKIN).scale.set(0.95, 1.1, 0.95);
  for (const side of [1, -1]) mesh(head, box(1.8, 1.2, 1), 'dark', side * 2, 1.4, 4.9);
  const mouth = mesh(head, ball(2.4), glow(MOUTH), 0, -2.2, 4.4);
  mesh(head, ball(2.1), 'dark', 0, -2.2, 4.1);
  mesh(head, ball(5.8), ROBE, 0, 1.4, -2.6).scale.set(1.02, 1.02, 0.9);
  if (halo) {
    // Cracked: an open arc, not a full ring.
    const h = mesh(head, new THREE.TorusGeometry(8.5, 1.1, 5, 16, TAU * 0.82), 'brass', 0, 2, -4);
    h.rotation.z = 1.9;
  }
  const skirt = group(chest, 0, -14, 0);
  mesh(skirt, tube(8, 11.5, 24), ROBE, 0, -12, 0).scale.z = 0.85;
  const hem = [];
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + 0.3;
    const g = group(skirt, Math.sin(a) * 10, -23.5, Math.cos(a) * 8.5);
    g.rotation.y = a;
    mesh(g, box(5, 7 + (i % 3) * 2.5, 1.2), ROBE, 0, -3.5, 0);
    hem.push(g);
  }
  chest.rotation.x = hunch * 0.45;
  return { anchor, swing, fig, chest, head, mouth, skirt, hem, hunch };
}

function build() {
  const root = new THREE.Group();
  const posts = [1, -1].map(side => {
    const p = group(root, side * POST_X, 0, 0);
    mesh(p, box(12, 10, 12), STONE, 0, 5, 0);
    mesh(p, box(9.5, 78, 9.5), STONE, 0, 47, 0);
    mesh(p, box(13, 5, 13), STONE, 0, 86, 0);
    return p;
  });
  const beam = group(root, 0, BEAM_Y, 0);
  const halves = [1, -1].map(side => {
    const h = group(beam, side * POST_X, 0, 0);
    mesh(h, box(HALF + 6, 6, 7.5), 'brass', -side * (HALF / 2 - 3), 0, 0);
    mesh(h, box(3, 8, 8.5), 'brass', -side * 14, 0, 0);
    // Upturned yoke scroll at the outer end; jagged break at the inner end.
    mesh(h, box(4, 10, 6.5), 'brass', side * 4, 5, 0).rotation.z = side * 0.5;
    mesh(h, box(5, 4, 7), 'brass', -side * (HALF - 1), -2.5, 0).rotation.z = side * 0.5;
    const kelp = group(h, -side * 8, -3, 2.5);
    mesh(kelp, box(1.8, 12, 1), 'moss', 0, -6, 0);
    const tip = group(kelp, 0, -12, 0);
    mesh(tip, box(1.6, 10, 1), 'moss', 0, -5, 0);
    h.userData.kelp = [kelp, tip];
    return h;
  });
  // Singers ride the half they hang from: left (+x) half carries left and middle.
  const singers = SINGERS.map(([side, d, s, hunch], i) => singer(halves[side > 0 ? 0 : 1], -side * d, s, hunch, i === 1));
  return { root, posts, beam, halves, singers };
}

/** One singer's pose for this row at its own (phase-delayed) time. */
function singerPose(row, t) {
  const q = t * TAU;
  const idle = { sx: Math.sin(q) * 0.06, sz: Math.sin(q - 0.7) * 0.04, head: -0.05 + Math.sin(q - 0.8) * 0.06,
    mouth: 1 + Math.sin(q) * 0.25, chest: 1 + Math.max(0, Math.sin(q)) * 0.12, flare: 0, hem: Math.sin(q - 1.4) * 0.15, crumple: 0 };
  if (row === 'idle') return idle;
  if (row === 'walk') return { ...idle, sx: -0.12 + Math.sin(q * 2) * 0.12, sz: Math.sin(q - 0.6) * 0.16, hem: 0.3 + Math.sin(q * 2 - 1) * 0.2 };
  const rest = singerPose('idle', 0);
  const held = { ...rest, sx: 0.1, head: -0.85, mouth: 0.15, chest: 1.18, flare: -0.25, hem: -0.2 };
  const blast = { ...rest, sx: -0.28, head: 0.25, mouth: 2.4, chest: 1.12, flare: 0.35, hem: 0.9 };
  const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, lerp(a[n], b[n], k)]));
  if (row === 'telegraph') {
    const p = mix(rest, held, span(t, 0, 0.75));
    p.sx += Math.sin(span(t, 0.1, 1) * Math.PI * 2) * 0.08;
    return p;
  }
  if (row === 'active') {
    const p = mix(held, blast, span(t, 0, 0.2)), settle = span(t, 0.2, 0.55);
    p.chest += Math.sin(settle * Math.PI) * 0.1;
    p.sx -= Math.sin(settle * Math.PI) * 0.12;
    p.flare += Math.sin(t * 60) * 0.06 * span(t, 0.2, 1);
    p.mouth += Math.sin(settle * Math.PI) * 0.6;
    return p;
  }
  if (row === 'recover') {
    const p = mix(blast, rest, span(t, 0.05, 0.85)), decay = 1 - span(t, 0.3, 1);
    p.sx += Math.sin(t * TAU * 1.5) * 0.18 * decay;
    p.hem += Math.sin(t * TAU * 1.5 - 1) * 0.4 * decay;
    return p;
  }
  // death
  const jolt = span(t, 0, 0.15) * (1 - span(t, 0.15, 0.35)), fall = span(t, 0.45, 0.8);
  return { ...rest, sx: -jolt * 0.4 + Math.sin(span(t, 0.2, 0.6) * Math.PI * 2) * 0.2 * (1 - fall), head: -0.05 - jolt * 0.7 + fall * 0.7,
    mouth: (1 + jolt * 1.5) * (1 - span(t, 0.3, 0.6)), chest: 1, flare: fall * 0.15, hem: fall * 0.6, crumple: fall };
}

function rig(row, t) {
  const q = t * TAU;
  if (row === 'idle') return { by: 0, shake: 0, tilt: Math.sin(q) * 0.01, split: 0, pl: 0, pr: 0, ptilt: 0, kelp: Math.sin(q - 1.5) * 0.15 };
  if (row === 'walk') {
    // The posts are the legs: left post steps in the first half, right post in the second.
    const l = Math.max(0, Math.sin(q)), r = Math.max(0, -Math.sin(q));
    return { by: -Math.abs(Math.cos(q)) * 2, shake: 0, tilt: (l - r) * 0.06, split: 0, pl: l * 8, pr: r * 8, ptilt: 0, kelp: 0.3 + Math.sin(q * 2 - 1) * 0.2 };
  }
  if (row === 'telegraph') return { by: span(t, 0, 0.75) * 2, shake: Math.sin(t * 40) * 0.5 * span(t, 0.7, 1), tilt: 0, split: 0, pl: 0, pr: 0, ptilt: 0, kelp: -0.15 * span(t, 0, 0.75) };
  if (row === 'active') return { by: 2 - span(t, 0, 0.2) * 3, shake: Math.sin(t * 70) * 1.6 * (1 - span(t, 0.2, 1) * 0.6), tilt: Math.sin(t * 45) * 0.02, split: 0, pl: 0, pr: 0, ptilt: 0, kelp: 0.6 + Math.sin(t * 30) * 0.2 };
  if (row === 'recover') return { by: -1 + span(t, 0, 0.8), shake: Math.sin(t * 50) * 0.6 * (1 - span(t, 0, 0.4)), tilt: 0, split: 0, pl: 0, pr: 0, ptilt: 0, kelp: Math.sin(t * TAU * 1.5 - 2) * 0.5 * (1 - t) };
  const crack = span(t, 0.2, 0.45), drop = span(t, 0.45, 0.8);
  return { by: -drop * 6, shake: Math.sin(t * 60) * 1.2 * (span(t, 0.1, 0.2) - crack), tilt: 0, split: crack * 0.35 + drop * 0.6, pl: 0, pr: 0, ptilt: drop * 0.1, kelp: drop * 0.8 };
}

function apply(m, g, ss) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.setScalar(1.08);
  m.posts.forEach((p, i) => {
    const s = i ? -1 : 1;
    p.position.set(s * POST_X, i ? g.pr : g.pl, 0);
    p.rotation.set(0, 0, -s * g.ptilt);
  });
  m.beam.position.set(g.shake, BEAM_Y + g.by + (g.pl + g.pr) * 0.5, 0);
  m.beam.rotation.set(0, 0, g.tilt);
  m.halves.forEach((h, i) => {
    const s = i ? -1 : 1;
    // The broken yoke bends forward at the break, so it has depth from the side.
    h.rotation.set(0, s * BEND, s * g.split);
    const [kelp, tip] = h.userData.kelp;
    kelp.rotation.set(g.kelp, 0, -s * g.split);
    tip.rotation.set(g.kelp * 0.6, 0, 0);
  });
  m.root.updateMatrixWorld(true);
  m.singers.forEach((sg, i) => {
    const p = ss[i], side = i === 0 ? 1 : i === 2 ? -1 : 0, half = i === 2 ? -1 : 1;
    // Hang straight down whatever the beam does, then swing; crumple folds them into the heap.
    sg.swing.rotation.set(p.sx, 0, p.sz - g.tilt - half * g.split);
    // Fallen: lying flat, slid from the wrists straight down to the floor.
    sg.fig.position.set(0, 0, 0);
    if (p.crumple > 0) {
      // Turn the body to lie back along the floor, piled toward the middle, whatever the broken beam is doing.
      const lie = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(side ? -side : 0.6, 0, side ? -0.35 : -0.7).normalize())
        .premultiply(m.root.getWorldQuaternion(new THREE.Quaternion()));
      const target = sg.swing.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(lie);
      sg.swing.quaternion.slerp(target, Math.min(1, p.crumple * 2));
      sg.swing.updateMatrixWorld(true);
      const floor = m.root.worldToLocal(sg.anchor.getWorldPosition(new THREE.Vector3()));
      floor.y = 9 + i * 3;
      sg.fig.position.copy(sg.swing.worldToLocal(m.root.localToWorld(floor)).multiplyScalar(p.crumple));
    }
    sg.chest.rotation.set(sg.hunch * 0.45 + p.crumple * 0.5, 0, 0);
    sg.chest.scale.set(p.chest, 1, p.chest);
    sg.head.rotation.set(p.head, 0, 0);
    sg.mouth.scale.set(Math.max(0.001, p.mouth * 0.9), Math.max(0.001, p.mouth), 1);
    sg.skirt.scale.set(1 + p.flare, 1 - p.crumple * 0.35, 1 + p.flare);
    sg.skirt.rotation.set(-p.sx * 0.5 + p.crumple * 0.6, 0, 0);
    sg.hem.forEach((h, j) => h.rotation.set(-0.15 - p.flare * 1.2 - p.hem * (0.6 + (j % 2) * 0.4), h.rotation.y, 0, 'YXZ'));
  });
  m.grounded = m.posts;
}

export default {
  id: 'choir',
  cell: [160, 160],
  foot: [80, 128],
  rows: ['idle', 'walk', 'telegraph', 'active', 'recover', 'death', 'telegraphAlt', 'activeAlt', 'recoverAlt', 'telegraphAlt2','activeAlt2','recoverAlt2','burstBrace','burstBreak','burstSettle'],
  build,
  pose(m, row, t) {
    if(row.startsWith('burst')) {
      // Unlike the call-response spell, all three sing together after the posts lock.
      const time=(row==='burstBrace'?0:row==='burstBreak'?1:2)+t;
      const brace=span(time,.04,.65)*(1-span(time,1,1.19));
      const blow=span(time,1,1.19)*(1-span(time,1.24,1.79));
      const spent=span(time,1.24,1.80)*(1-span(time,2.18,2.96));
      const singers=SINGERS.map((_,i)=>{
        const p=singerPose('idle',0), side=i-1;
        p.sx+=.52*brace-.71*blow+.42*spent;
        p.sz+=side*(-.54*brace+.51*blow+.18*spent);
        p.head+=(side?.44:-.41)*brace-.68*blow+.15*spent;
        p.mouth=Math.max(.07,1-.89*brace+1.6*blow-.74*spent);
        p.chest+=-.14*brace+.27*blow-.12*spent;
        p.flare+=.37*blow;
        p.hem+=.50*blow;
        if(row==='burstSettle') p.sz+=side*.16*Math.sin(t*Math.PI)*Math.sin(t*8+i);
        return p;
      });
      apply(m,{...rig('idle',0),by:-5*brace+4*blow-4*spent,kelp:-.38*brace+.65*blow,ptilt:.06*brace},singers);
      return;
    }
    if(row.endsWith('Alt2')) {
      // The beam takes the strain: tuck into a single stack, fan into a three-pronged chord.
      const time = (row === 'telegraphAlt2' ? 0 : row === 'activeAlt2' ? 1 : 2) + t;
      const fold = span(time,.06,.77) * (1 - span(time,1.02,1.26));
      const split = span(time,1.02,1.28) * (1 - span(time,1.66,2.87));
      const tilt = .08 * fold - .12 * split;
      const singers = SINGERS.map((_,i) => {
        const side = i - 1;
        const open = span(time,1.05+i*.10,1.19+i*.10) * (1-span(time,1.73+i*.10,2.46+i*.10));
        const p = singerPose('idle',0);
        p.sx += (i === 1 ? .74 : .33) * fold - (i === 1 ? .81 : .44)*split;
        p.sz += -side*.68*fold + side*.59*split;
        p.head += .53*fold - .57*open;
        p.mouth = Math.max(.03,1-.94*fold+1.55*open);
        p.chest += -.19*fold + .22*open;
        p.flare += -.12*fold + .29*split;
        return p;
      });
      apply(m,{...rig('idle',0), by:-4*fold+7*split, tilt, ptilt:.08*fold-.10*split, kelp:-.25*fold+.61*split},singers);
      return;
    }
    if(row.endsWith('Alt')) {
      // A visual call-and-response across the three figures, with the gateposts firmly grounded.
      const phase = row === 'telegraphAlt' ? 0 : row === 'activeAlt' ? 1 : 2;
      const time = phase + t;
      const charge = span(time,.04,.86) * (1 - span(time,1.05,1.84));
      const release = span(time,1,1.17) * (1 - span(time,1.72,2.85));
      const singers = SINGERS.map((_, i) => {
        const delay = i * .21, response = span(time,1+delay,1.16+delay) * (1 - span(time,1.29+delay,2.05+delay));
        const pose = singerPose('idle',0);
        pose.sx += .35 * charge - .7 * response;
        pose.sz += (i - 1) * (.23 * charge + .4 * response);
        pose.head += .42 * charge - .83 * response;
        pose.chest += .08 * charge + .32 * response;
        pose.mouth = Math.max(.08, 1 - .76 * charge + 1.6 * response);
        pose.hem += .65 * response;
        pose.flare += .24 * response;
        return pose;
      });
      apply(m, {...rig('idle',0), by: 2.5 * charge - 2.7 * release, tilt: .09 * (release-charge), kelp: .53 * release}, singers);
      return;
    }
    const loop = row === 'idle' || row === 'walk';
    // Left leads, middle one frame later, right two frames later.
    const ss = SINGERS.map(([, , , , d]) => {
      const u = t - d / 12;
      return singerPose(row, loop ? u - Math.floor(u) : Math.max(0, u));
    });
    // The yoke stays planted while the singers swing along three distinct planes.
    // The stagger makes the note read as a wave even when the beam is seen edge-on.
    if (row === 'telegraph' || row === 'active' || row === 'recover') {
      const breath = row === 'telegraph' ? span(t, .05, .75) : row === 'active' ? 1 - 1.8 * span(t, 0, .25) : -.8 * (1 - span(t, 0, .82));
      ss.forEach((p, i) => {
        p.sx += (i - 1) * .32 * breath;
        p.sz += (i - 1) * .24 * breath;
        p.flare += Math.abs(breath) * (i===1 ? .03 : .12);
      });
    }
    apply(m, rig(row, t), ss);
  },
};
