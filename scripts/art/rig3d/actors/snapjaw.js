// The Snapjaw: low river predator, long toothed snout.
import { THREE, TAU, ball, box, cone, group, mesh, lerp, span, tube } from '../core.js';
import { ROWS, frame, timeline } from './barbel.js';

const HIDE = ['#36261a', '#6b4f30', '#9d7b48', '#c8a76a'];
const BAND = ['#1f160f', '#3a2a1b', '#554029', '#73593a'];

function build() {
  const root = new THREE.Group();
  const body = group(root, 0, 10, 0);
  mesh(body, ball(9), HIDE).scale.set(1.12, 0.74, 1.75);
  mesh(body, ball(8), 'bone', 0, -2.4, 1).scale.set(1.05, 0.55, 1.75);
  for (const z of [-8, 0, 8]) mesh(body, ball(9.2), BAND, 0, 0.2, z).scale.set(1.13 - Math.abs(z) * 0.012, 0.75 - Math.abs(z) * 0.01, 0.24);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) mesh(body, cone(2.2, 4.8, 4), BAND, s * 3.4, 6.8 - Math.abs(i - 2) * 0.5, -11 + i * 5.5);

  const tail = [];
  let parent = group(body, 0, 0, -13);
  for (let i = 0; i < 4; i++) {
    const seg = group(parent, 0, 0, i ? -7.5 : 0);
    mesh(seg, tube(6 - i * 1.35, 4.8 - i * 1.35, 9), i % 2 ? BAND : HIDE, 0, 0, -3.8).rotation.x = Math.PI / 2;
    mesh(seg, cone(1.8, 4.4 - i * 0.4, 4), BAND, 0, 5.6 - i * 1.3, -3.8);
    tail.push(seg);
    parent = seg;
  }

  const head = group(body, 0, 0.5, 15);
  mesh(head, ball(7.8), HIDE, 0, 1, 0).scale.set(1.12, 0.8, 1);
  const upper = group(head, 0, 0.5, 2);
  mesh(upper, box(9.4, 3.8, 21), HIDE, 0, 1.4, 11);
  mesh(upper, tube(5, 5, 3.8), HIDE, 0, 1.4, 21.5);
  mesh(upper, box(5, 2.2, 3.4), BAND, 0, 3.8, 22);
  mesh(upper, box(9.6, 1, 3), BAND, 0, 3.4, 11);
  const lower = group(head, 0, -1.5, 2);
  mesh(lower, box(8.4, 2.8, 21), BAND, 0, -1.2, 11);
  mesh(lower, tube(4.4, 4.4, 2.8), BAND, 0, -1.2, 21.5);
  mesh(lower, box(6, 1, 19), 'bone', 0, -3, 10);
  mesh(upper, box(7.6, 1, 20), 'dark', 0, -0.8, 11);
  // Uneven teeth, upper pointing down and lower pointing up.
  [5, 10.5, 16, 22].forEach((z, i) => {
    for (const s of [-1, 1]) {
      const long = i % 2 ? 4 : 6;
      mesh(upper, cone(1.9, long, 4), 'bone', s * 5.4, -0.8 - long / 4, z).rotation.x = Math.PI;
      if (i < 3) mesh(lower, cone(1.7, 8 - long, 4), 'bone', s * 5, 1, z + 2.8);
    }
  });
  const eyes = [-1, 1].map(s => {
    mesh(head, box(5, 3.2, 6), BAND, s * 5, 7.4, 1).rotation.z = -s * 0.25;
    return mesh(head, box(3.4, 3, 2.4), 'green', s * 5.4, 5.4, 5.2);
  });

  // Order FL, FR, BL, BR.
  const legs = [[1, 9], [-1, 9], [1, -9], [-1, -9]].map(([s, z]) => {
    const g = group(body, s * 7.5, -1, z);
    mesh(g, ball(4.4), HIDE);
    mesh(g, tube(3.4, 2.9, 9), HIDE, s * 3.8, -1, 0).rotation.z = s * 1.25;
    const shin = group(g, s * 8, -2, 0);
    mesh(shin, tube(2.9, 2.5, 7), HIDE, 0, -2.6, 0);
    mesh(shin, box(6.4, 2.6, 6), BAND, s * 0.4, -6, 1.6);
    for (const x of [-2.2, 0, 2.2]) mesh(shin, box(1.6, 1.6, 2.6), 'bone', x + s * 0.4, -6.4, 5.4);
    return g;
  });
  return { root, body, head, upper, lower, tail, legs, eyes };
}

const SPEC = {
  hop: 15,
  rest: { jaw: 0.26, head: 0, tail: 0, bob: 0, step: 0, phase: 0, long: 1, coil: 0 },
  tele: { jaw: 1, pitch: 0.14, z: -6, bob: -2, coil: 1, head: -0.15, long: 0.9, tail: 0.5 },
  smear: { jaw: 0.7, z: 7, long: 1.22, sq: 0.08, coil: -0.8 },
  act: { jaw: 0, z: 6, long: 1.14, head: 0.08, coil: -0.6, tail: -0.4 },
  dead: { roll: Math.PI, jaw: 0.85, air: 0.8, tail: 0.7 },
  idle(p, t) {
    // Dead still but for a slow breath and the tail tip.
    p.bob = Math.sin(t * TAU) * 0.45;
    p.tail = Math.sin(t * TAU) * 0.22;
    p.jaw += Math.max(0, Math.sin(t * TAU - 1)) * 0.1;
  },
  walk(p, t) {
    p.step = 1;
    p.phase = t * TAU;
    p.bob = Math.abs(Math.cos(t * TAU)) * 1.2;
    p.tail = Math.sin(t * TAU) * 0.55;
  },
};

export default {
  id: 'snapjaw',
  cell: [112, 112],
  foot: [56, 72],
  rows: [...ROWS,'telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2'],
  build,
  pose(m, row, t) {
    const alt2=row.endsWith('Alt2');
    const alt=row.endsWith('Alt');
    if(alt) row=row.slice(0,-3);
    const p = timeline(SPEC, alt2 ? '' : row, t);
    frame(m, p);
    m.root.scale.multiplyScalar(1.25);
    m.root.position.z *= 0.8;
    m.lift *= 1.1;
    const wag = p.step * Math.sin(p.phase);
    m.body.position.y = 10 + p.bob;
    m.body.rotation.set(-p.pitch, wag * 0.14, 0);
    m.body.scale.set(1, 1, p.long);
    m.head.rotation.set(p.head, -wag * 0.24, 0);
    m.upper.rotation.x = -p.jaw * 0.62;
    m.lower.rotation.x = p.jaw * 0.36;
    m.tail.forEach((g, i) => g.rotation.set(i ? 0 : -0.1 + p.pitch, Math.sin(p.phase - i * 0.9) * p.step * 0.28 + p.tail * (0.15 + i * 0.15), 0));
    m.legs.forEach((g, i) => {
      const front = i < 2, s = i % 2 ? -1 : 1, q = p.phase + (i === 0 || i === 3 ? 0 : Math.PI);
      g.rotation.set(
        (front ? -p.air * 0.5 : p.air * 0.5 - p.coil * 0.4),
        -s * Math.sin(q) * 0.45 * p.step + (front ? 0 : s * p.coil * 0.4),
        s * (p.air * 0.5 + Math.max(0, Math.cos(q)) * 0.3 * p.step),
      );
      g.position.y = -1 + (front ? 0 : Math.max(0, p.coil) * 2);
    });
    if(alt){
      const a=span(t,0,.75),f=span(t,.04,.34);
      const side=row==='telegraph'?-.62*a:row==='active'?lerp(-.62,.70,f):.70*(1-span(t,.12,.92));
      m.head.rotation.y=side;m.body.rotation.y=side*.31;m.body.rotation.z=side*.23;
      m.tail.forEach((g,i)=>g.rotation.y-=side*(.27+i*.10));
      const gape=row==='telegraph'?a:row==='active'?1-f:0;
      m.upper.rotation.x-=gape*.43;m.lower.rotation.x+=gape*.25;
    }
    // Lid-trap: raise the upper snout and forefeet together, then clap down
    // onto the lower jaw. The head shake is a recovery, not a second strike.
    if(alt2){
      const close=span(t,.03,.27), plant=span(t,.30,.60);
      const gather=row==='telegraphAlt2'?span(t,0,.74):row==='activeAlt2'?1-close:0;
      const hit=row==='activeAlt2'?close*(1-.55*plant):row==='recoverAlt2'?.45*(1-span(t,0,.72)):0;
      const shake=row==='recoverAlt2'?Math.sin(t*TAU*2)*(1-span(t,0,.7)):0;
      m.body.position.y+=3*gather-2*hit;
      m.body.rotation.x=-.26*gather+.17*hit;
      m.head.rotation.set(-.26*gather+.12*hit,.32*shake,.12*shake);
      m.upper.rotation.x=-.16-.96*gather+.31*hit;
      m.lower.rotation.x=.09+.36*gather-.09*hit;
      m.legs.forEach((leg,i)=>{
        if(i<2){ leg.rotation.x=-.82*gather+.42*hit; leg.position.y=-1+6*gather-2*hit; }
        else leg.rotation.x=.24*gather;
      });
      m.tail.forEach((seg,i)=>{ seg.rotation.x+=.24*gather-.12*hit; seg.rotation.y-=shake*(.2+.05*i); });
    }
    if (row !== 'death') m.grounded = m.legs;
  },
};
