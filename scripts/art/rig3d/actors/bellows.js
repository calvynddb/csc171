// The Bellows: hulking toad with a leather-and-brass bellows for a back and a ringed nozzle snout.
import { THREE, TAU, ball, box, glow, group, mesh, ring, span, tube } from '../core.js';
import { ROWS, frame, timeline } from './barbel.js';

const SKIN = ['#1a2a20', '#33503a', '#517052', '#7d9a6c'];

function build() {
  const root = new THREE.Group();
  const body = group(root, 0, 11, 0);
  mesh(body, ball(13), SKIN).scale.set(1.12, 0.72, 1.12);
  const belly = mesh(body, ball(11), 'bone', 0, -2.5, 4);
  for (const [x, y, z] of [[13, 1, 4], [-13, 2, -3], [11, 2, -10], [-12, 0, 8]]) mesh(body, ball(2.4), SKIN, x, y, z);

  const sack = group(body, 0, 5, -4);
  // Accordion folds: wide leather lips over deep dark creases.
  for (let i = 0; i < 3; i++) {
    mesh(sack, tube(8.5, 8.5, 2.6, 10), 'dark', 0, 1.3 + i * 5.4, 0).scale.z = 1.2;
    mesh(sack, tube(10, 14, 1.6, 10), 'leather', 0, 5 + i * 5.4, 0).scale.z = 1.2;
    mesh(sack, tube(14, 10, 1.6, 10), 'leather', 0, 3.4 + i * 5.4, 0).scale.z = 1.2;
  }
  const cap = group(sack, 0, 17, 0);
  mesh(cap, tube(12, 12, 2.6, 10), 'wood').scale.z = 1.2;
  // Brass ribs arching over the top and down both flanks.
  for (const z of [-6.5, 6.5]) mesh(cap, new THREE.TorusGeometry(12.6, 1.4, 5, 14, Math.PI), 'brass', 0, -8, z).scale.y = 0.85;
  mesh(cap, box(3, 2, 22), 'brass', 0, 3, 0);
  const hole = mesh(cap, box(13, 2, 9), 'dark', 3, 3.4, 0);
  hole.rotation.y = 0.6;
  const tear = hole;

  const head = group(body, 0, 2, 11);
  mesh(head, ball(9.5), SKIN, 0, 0, 1).scale.set(1.4, 0.8, 0.95);
  mesh(head, ball(8), 'bone', 0, -3.6, 3).scale.set(1.35, 0.42, 0.9);
  const nozzle = group(head, 0, 0, 8);
  const pipe = (r1, r2, len, mat, z) => { mesh(nozzle, tube(r1, r2, len), mat, 0, 0, z).rotation.x = Math.PI / 2; };
  pipe(2.8, 4.4, 14, 'leather', 6);
  pipe(4.8, 4.8, 2.4, 'brass', 2.5);
  pipe(4, 4, 2.2, 'brass', 7.5);
  pipe(4.6, 3.4, 3.4, 'brass', 13.4);
  pipe(2.6, 2.6, 0.6, 'dark', 15.2);
  const puff = group(nozzle, 0, 0, 20);
  for (const [x, y, z, r] of [[0, 0, 0, 5], [3.6, 2, 2.5, 3.6], [-3.4, 1.4, 3, 3.4], [0, -2.6, 4, 3]]) mesh(puff, ball(r), ['#8d949a', '#b4babd', '#d4d9da', '#eef1f0'], x, y, z);
  const eyes = [-1, 1].map(s => {
    mesh(head, ball(4.2), SKIN, s * 8.5, 6, 3);
    return mesh(head, box(3.2, 2.8, 2), 'green', s * 8.8, 6.8, 6.8);
  });

  const front = [-1, 1].map(s => {
    const g = group(root, s * 14, 12, 8);
    mesh(g, ball(5.4), SKIN);
    mesh(g, tube(4.4, 3.4, 11), SKIN, s * 0.8, -5, 0);
    mesh(g, box(8, 3.4, 9), SKIN, s * 1.4, -10.6, 2.4);
    return g;
  });
  const back = [-1, 1].map(s => {
    const g = group(root, s * 14, 8, -8);
    mesh(g, ball(7), SKIN).scale.set(0.75, 0.95, 1.2);
    mesh(g, box(6.6, 3, 11), SKIN, s * 1.6, -6.4, 2);
    return g;
  });
  return { root, body, belly, sack, cap, tear, head, nozzle, puff, front, back, eyes };
}

const SPEC = {
  hop: 14,
  rest: { blow: 1, aim: 0, puff: 0, wob: 0, bob: 0, step: 0, phase: 0, torn: 0 },
  tele: { blow: 1.55, pitch: 0.3, aim: -0.55, z: -3, wob: -0.4 },
  smear: { blow: 0.3, pitch: -0.1, aim: 0.05, z: 6, sq: -0.12, puff: 0.6, wob: 1 },
  act: { blow: 0.35, pitch: -0.08, z: 3, sq: 0.08, puff: 1.15, wob: 0.6 },
  dead: { roll: 0.7, blow: 0.2, torn: 1, aim: 0.3 },
  idle(p, t) {
    const s = Math.sin(t * TAU);
    p.blow += s * 0.2;
    p.wob = -Math.sin(t * TAU - 1) * 0.5;
    p.aim = -s * 0.07;
  },
  walk(p, t) {
    p.step = 1;
    p.phase = t * TAU;
    p.bob = Math.abs(Math.sin(t * TAU)) * 3;
    p.blow += Math.cos(t * TAU * 2) * 0.22;
    p.wob = Math.sin(t * TAU * 2 - 1.5) * 0.8;
  },
};

export default {
  id: 'bellows',
  cell: [96, 96],
  foot: [48, 68],
  rows: [...ROWS,'telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2'],
  build,
  pose(m, row, t) {
    const second = row.endsWith('Alt2');
    const alt=row.endsWith('Alt');
    if(alt) row=row.slice(0,-3);
    const p = timeline(SPEC, second ? 'idle' : row, second ? 0 : t);
    frame(m, p);
    const sway = Math.sin(p.phase) * p.step;
    m.body.position.y = 11 + p.bob + (p.blow - 1) * 1.5;
    m.body.rotation.set(-p.pitch, sway * 0.1, -sway * 0.1);
    m.belly.scale.set(1.1 + p.wob * 0.08, 0.62 - p.wob * 0.08 + (p.blow - 1) * 0.15, 1.1);
    m.sack.scale.set(1.12 - p.blow * 0.12, p.blow, 1.12 - p.blow * 0.12);
    m.cap.rotation.set(p.torn * 0.5, 0, p.torn * 0.35);
    m.tear.visible = p.torn > 0.5;
    m.head.rotation.set(p.aim * 0.4, 0, 0);
    m.nozzle.rotation.x = p.aim;
    m.puff.visible = p.puff > 0.1 && (row === 'active' || (row === 'recover' && t < 0.4));
    m.puff.scale.setScalar(Math.max(0.1, p.puff * (row === 'recover' ? 1 - t * 2 : 1)));
    [...m.front, ...m.back].forEach((g, i) => {
      const front = i < 2, s = i % 2 ? 1 : -1, q = p.phase + (i === 0 || i === 3 ? 0 : Math.PI);
      g.rotation.set(-Math.sin(q) * 0.55 * p.step + (front ? -p.air * 0.7 : p.air * 1.1), 0, s * p.air * 0.2);
      g.position.y = (front ? 12 : 8) + Math.max(0, Math.cos(q)) * 4 * p.step;
    });
    if(alt){
      const a=span(t,0,.77),f=span(t,.10,.45),r=1-span(t,.08,.91);
      const pressure=row==='telegraph'?a:row==='active'?1-f:-.3*r;
      const collapse=row==='telegraph'?0:row==='active'?f:r;
      m.sack.scale.x*=1+pressure*.48;m.sack.scale.z*=1+pressure*.39;m.sack.scale.y*=1+pressure*.30-collapse*.28;
      m.belly.scale.x*=1+pressure*.29;m.body.position.y-=collapse*5;m.body.rotation.x-=collapse*.37;
      for(const [i,leg] of [...m.front,...m.back].entries())leg.rotation.z+=(i%2?1:-1)*(Math.max(0,pressure)*.44+collapse*.22);
    }
    // Clamp burst: forelegs hook into the accordion and punch a short staccato pulse.
    if (second) {
      const fold = row === 'telegraphAlt2' ? span(t, 0, .69) : row === 'activeAlt2' ? 1 - span(t, 0, .29) : 0;
      const squeeze = row === 'activeAlt2' ? span(t, .04, .29) * (1 - .31 * span(t, .38, 1))
        : row === 'recoverAlt2' ? .69 * (1 - span(t, 0, .79)) : 0;
      const aftershock = row === 'recoverAlt2' ? Math.sin(t * TAU * 2) * .09 * (1 - t) : 0;
      m.sack.scale.set(1 + .19 * fold + .10 * squeeze, 1 + .55 * fold - .57 * squeeze + aftershock, 1 + .17 * fold);
      m.cap.rotation.x = -.35 * fold + .37 * squeeze;
      m.body.position.y += -2 * fold - 3.7 * squeeze;
      m.body.rotation.x = -.12 * fold + .21 * squeeze;
      m.nozzle.rotation.x = -.28 * fold + .10 * squeeze;
      m.front.forEach((leg, i) => {
        leg.rotation.x = -.87 * fold + .6 * squeeze;
        leg.rotation.z = (i ? 1 : -1) * (.47 * fold - .21 * squeeze);
      });
      m.back.forEach((leg, i) => { leg.rotation.x = .28 * squeeze; leg.rotation.z = (i ? 1 : -1) * .19 * squeeze; });
      const puff = row === 'activeAlt2' ? span(t, .19, .29) * (1 - span(t, .38, .73)) : 0;
      m.puff.visible = puff > .1;
      m.puff.scale.set(.88 * puff, .65 * puff, .72 * puff);
    }
    if (row !== 'death') m.grounded = m.back;
  },
};
