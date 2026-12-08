// The Harrier: hovering spined pufferfish held up by four fan fins.
import { THREE, TAU, ball, box, cone, group, lerp, mesh, tube , span } from '../core.js';
import { ROWS, frame, timeline } from './barbel.js';

const SKIN = ['#211e33', '#3b3756', '#5a547a', '#8680a8'];
const FIN = ['#1b6d70', '#2a9992', '#45c2b4', '#83e6d6'];
const UP = new THREE.Vector3(0, 1, 0), BACK = new THREE.Vector3(0, -0.15, -1).normalize();
const R = 13;

function build() {
  const root = new THREE.Group();
  const body = group(root, 0, R, 0);
  const core = mesh(body, ball(R), SKIN);
  mesh(body, ball(R * 0.88), 'bone', 0, -3, 2.2).scale.set(1, 0.82, 1);
  const beak = group(body, 0, -1.6, R);
  mesh(beak, cone(3.4, 5.4, 6), 'brass', 0, 0.6, 1.4).rotation.x = Math.PI / 2;
  const chin = mesh(beak, cone(2.6, 3.6, 6), 'brass', 0, -2, 0.6);
  chin.rotation.x = Math.PI / 2;
  const eyes = [-1, 1].map(s => {
    mesh(body, box(5.6, 2, 3), 'dark', s * 4.6, 5.2, R - 1.6).rotation.z = s * 0.35;
    return mesh(body, box(3.8, 2.2, 2), 'green', s * 4.6, 2.8, R - 0.6);
  });

  const spines = [];
  // [elevation, azimuth from front] in degrees, mirrored to both sides.
  const places = [[78, 180], [48, 60], [50, 130], [14, 78], [16, 125], [14, 168], [-22, 62], [-24, 112], [-22, 158], [52, 20]];
  for (const [el, az] of places) for (const s of az === 180 ? [1] : [-1, 1]) {
    const e = THREE.MathUtils.degToRad(el), a = THREE.MathUtils.degToRad(az) * s;
    const dir = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
    const g = group(body);
    mesh(g, cone(2.3, 12, 5), 'bone', 0, 6, 0);
    // The right side (-X) sheds these when it fires.
    spines.push({ g, dir, shed: s < 0 && el < 40 && el > -30 });
  }

  const fins = [];
  for (const [y, z, size, yaw] of [[1, 3, 13, 0.1], [-4, -8, 10, 0.7]]) for (const s of [-1, 1]) {
    const hinge = group(body, s * (R - 2), y, z);
    const swing = group(hinge);
    const fan = new THREE.CircleGeometry(size, 5, -0.7, 1.4);
    const f = mesh(swing, fan, FIN);
    f.rotation.x = -Math.PI / 2;
    for (const a of [-0.65, 0, 0.65]) mesh(swing, tube(0.8, 0.8, size, 4), 'teal', Math.cos(a) * size / 2, 0.4, Math.sin(a) * size / 2).rotation.set(0, -a, -Math.PI / 2);
    hinge.rotation.y = s > 0 ? yaw : Math.PI - yaw;
    fins.push({ swing, back: z < 0 });
  }
  return { root, body, core, beak, chin, spines, fins, eyes };
}

const HOVER = 11;
const SPEC = {
  hop: 14,
  rest: { puff: 1, flat: 0.28, flap: 0, flapAmp: 0.55, shed: 0, tall: 1, lift: HOVER, droop: 0 },
  tele: { puff: 1.34, flat: 0, pitch: -0.05, lift: HOVER + 4, flap: 0.5, flapAmp: 0.2 },
  smear: { puff: 0.9, flat: 0.5, shed: 1, pitch: 0.5, z: -7, sq: -0.15, flap: -0.8 },
  act: { puff: 0.84, flat: 0.55, shed: 1, pitch: 0.38, z: -5, flap: -0.3 },
  dead: { puff: 1, tall: 0.55, flat: 1, lift: 0, droop: 1, flapAmp: 0, pitch: 0.1, roll: 0.3 },
  idle(p, t) {
    p.lift += Math.sin(t * TAU) * 2.2;
    p.puff += Math.sin(t * TAU - 0.8) * 0.05;
    p.flap = Math.sin(t * TAU * 2);
  },
  walk(p, t) {
    p.lift += Math.sin(t * TAU * 2) * 1.8;
    p.pitch = -0.2;
    p.flap = Math.sin(t * TAU * 2);
    p.flapAmp = 0.85;
    p.roll = Math.sin(t * TAU) * 0.14;
    p.flat = 0.4;
  },
};

export default {
  id: 'harrier',
  cell: [72, 72],
  foot: [36, 58],
  rows: [...ROWS,'telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2'],
  build,
  pose(m, row, t) {
    const second = row.endsWith('Alt2');
    const p = timeline(SPEC, second || row.endsWith('Alt') ? 'idle' : row, second ? 0 : t);
    // One-shot rows keep the fins beating on top of the pose.
    if (row === 'hop' || row === 'land' || row === 'recover') p.flap = Math.sin(t * TAU * 2);
    if (row === 'land') p.lift -= p.sq * 14;
    frame(m, p);
    m.body.rotation.set(-p.pitch, 0, 0);
    m.body.scale.set(p.puff, p.puff * p.tall, p.puff);
    m.beak.scale.setScalar(1 / Math.sqrt(p.puff));
    for (const { g, dir, shed } of m.spines) {
      const d = dir.clone().lerp(BACK, p.flat * 0.7).normalize();
      g.quaternion.setFromUnitVectors(UP, d);
      g.position.copy(dir).multiplyScalar(R * 0.88);
      g.scale.setScalar(lerp(1, 0.75, p.flat) * (p.puff > 1.15 ? 1.06 : 1));
      g.visible = !(shed && p.shed > 0.5);
    }
    for (const { swing, back } of m.fins) swing.rotation.set(0, 0, lerp(p.flap * (back ? -1 : 1) * p.flapAmp, -0.15, p.droop));
    m.grounded = [m.core];
    // Hood-to-star: gather the fins in front while the spines nest; expand at once.
    if (second) {
      const fold = row === 'telegraphAlt2' ? span(t, 0, .75) : row === 'activeAlt2' ? 1 - span(t, 0, .29) : 0;
      const pop = row === 'activeAlt2' ? span(t, .04, .29) * (1 - .46 * span(t, .34, 1))
        : row === 'recoverAlt2' ? .54 * (1 - span(t, .04, .9)) : 0;
      m.lift = HOVER + 4.3 * fold - 3.9 * pop;
      m.body.rotation.x = -.4 * fold + .18 * pop;
      m.body.scale.set(1 - .22 * fold + .2 * pop, 1 + .22 * fold - .075 * pop, 1 - .16 * fold + .12 * pop);
      m.fins.forEach(({ swing, back }, i) => {
        // The hinge is mirrored, so local yaw gathers both fans where the beak points.
        const side = i % 2 ? -1 : 1;
        swing.rotation.set(0, side * (.66 * fold - .34 * pop) * (back ? .7 : 1),
          -.69 * fold + (back ? -.69 : .92) * pop);
      });
      for (const { g } of m.spines) g.scale.multiplyScalar(1 - .35 * fold + .24 * pop);
    }
    // Wing shear: one flank folds while the opposite fin pair cuts down and across.
    if(row.endsWith('Alt')) {
      const k=row==='telegraphAlt'?-span(t,0,.72):row==='activeAlt'?-1+2.05*span(t,0,.32)-.27*span(t,.55,1):.78*(1-span(t,0,.88));
      const brace=row==='recoverAlt'?1-span(t,0,.9):row==='telegraphAlt'?span(t,0,.72):1;
      m.body.rotation.set(.18*brace,-.22*k,-.62*k);
      m.body.scale.set(1+.07*brace,1-.16*brace,1+.09*brace);
      m.fins.forEach(({swing,back},i)=>{
        swing.rotation.set((i%2?-1:1)*.12*k,0,(i%2?-.98:.48)*k*(back?.73:1));
      });
    }
  },
};
