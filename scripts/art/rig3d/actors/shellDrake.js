// The Shell Drake: huge old river turtle with a barnacled dome and three iron chimneys.
import { THREE, TAU, ball, box, cone, glow, group, lerp, mesh, ramp, ring, span, tube } from '../core.js';
import { ROWS, frame, timeline } from './barbel.js';

const SKIN = ['#2a2c1d', '#4b5033', '#71784c', '#9ea36e'];
const SHELL = ['#242935', '#3e4757', '#5f6b7e', '#8b99ab'];
const IRON = ['#3a2c24', '#664d3c', '#927056', '#bd9a76'];
const SMOKE = ['#33343a', '#4a4b52', '#64656c', '#83848a'];
const R = 22;

function build() {
  const root = new THREE.Group();
  const body = group(root, 0, 15, 0);
  const shell = group(body);
  mesh(shell, new THREE.SphereGeometry(R, 12, 7, 0, TAU, 0, Math.PI / 2), SHELL).scale.set(1, 0.95, 1.12);
  mesh(shell, ring(R, 2.6), 'slate').rotation.x = Math.PI / 2;
  shell.children[1].scale.set(1, 1.12, 1.4);
  mesh(body, tube(R - 3, R - 9, 7, 12), 'bone', 0, -2.5, 0);
  for (const [a, e, r] of [[0.4, 0.45, 3.2], [1.5, 0.3, 2.6], [1.9, 0.75, 2.2], [-1.2, 0.4, 3], [-2.3, 0.65, 2.4], [3, 0.3, 3.2], [-0.5, 0.8, 2.2], [2.5, 0.35, 2]]) {
    mesh(shell, cone(r, r * 1.3, 6), 'bone', Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R * 0.95, Math.cos(a) * Math.cos(e) * R * 1.12);
  }
  const chimneys = [[0, 19, 3, 15, 0], [10, 15, -9, 12, -0.4], [-10, 15, -9, 12, 0.4]].map(([x, y, z, h, lean]) => {
    const g = group(shell, x, y, z);
    g.rotation.set(-0.15, 0, lean);
    mesh(g, tube(3.6, 4.6, h, 8), IRON, 0, h / 2, 0);
    mesh(g, tube(4.6, 4.6, 2.4, 8), IRON, 0, h, 0);
    const mouth = mesh(g, tube(3.2, 3.2, 0.8, 8), 'dark', 0, h + 1.4, 0);
    const smoke = group(g, 0, h + 7, 0);
    for (const [dx, dy, r] of [[0, 0, 4.2], [3, 3, 3.2], [-2, 5.5, 2.8]]) mesh(smoke, ball(r), SMOKE, dx, dy, 0);
    return { g, mouth, smoke, home: [x, y, z, lean], h };
  });
  const cracks = group(shell);
  for (const [x, y, z, rx, rz] of [[8, 17, 12, 0.7, 0.7], [12, 17, 5, 0.2, -0.5], [-9, 17, 11, 0.6, -0.8], [-14, 14, 3, 0, 0.5]]) {
    mesh(cracks, box(2.2, 13, 3), 'dark', x, y, z).rotation.set(-rx, 0, rz);
  }

  const head = group(body, 0, -1, 20);
  const neck = mesh(head, tube(5.6, 6.6, 14), SKIN, 0, 0, 0);
  neck.rotation.x = Math.PI / 2;
  for (const z of [-2, 3]) mesh(head, ring(5.8, 1), SKIN, 0, 0, z);
  const skull = group(head, 0, 2, 9);
  mesh(skull, ball(8.4), SKIN).scale.set(1, 0.9, 1.1);
  mesh(skull, cone(5, 7, 4), 'bone', 0, -0.8, 10).rotation.x = Math.PI / 2 + 0.25;
  mesh(skull, box(7, 2.4, 7), 'bone', 0, -5, 4);
  const eyes = [-1, 1].map(s => {
    mesh(skull, box(4.4, 2, 4), SKIN, s * 5, 5.6, 5);
    return mesh(skull, box(2.6, 2.8, 2.4), 'green', s * 5.4, 2.8, 7.4);
  });

  const tail = mesh(body, cone(4, 11), SKIN, 0, -1, -26);
  tail.rotation.x = -Math.PI / 2;
  // Order FL, FR, BL, BR.
  const legs = [[1, 13], [-1, 13], [1, -13], [-1, -13]].map(([s, z]) => {
    const g = group(root, s * 18, 15, z);
    mesh(g, ball(7), SKIN);
    mesh(g, tube(5.8, 6.8, 14), SKIN, s * 0.6, -6.5, 0);
    for (const x of [-4, 0, 4]) mesh(g, box(2.8, 3, 2.8), 'bone', x + s * 0.6, -12, 6.4);
    return g;
  });
  return { root, body, shell, head, tail, chimneys, cracks, legs, eyes };
}

const SPEC = {
  hop: 11,
  rest: { out: 1, bob: 0, step: 0, phase: 0, brace: 0, heat: 0, smoke: 0, drop: 0, flat: 1, broke: 0, nod: 0 },
  tele: { out: 0, brace: 1, heat: 1, drop: 1.5, pitch: 0.04 },
  smear: { out: 0, brace: 1.2, heat: 1, drop: 7, sq: 0.14, smoke: 0.7 },
  act: { out: 0.1, brace: 1, heat: 0.6, drop: 5, sq: 0.05, smoke: 1.25 },
  dead: { out: 1.15, brace: 2.4, drop: 11, flat: 0.62, broke: 1, nod: 0.4 },
  idle(p, t) {
    p.bob = Math.sin(t * TAU) * 0.9;
    p.out = 0.92 + Math.sin(t * TAU - 1) * 0.12;
    p.smoke = 0.35 + Math.sin(t * TAU) * 0.2;
  },
  walk(p, t) {
    p.step = 1;
    p.phase = t * TAU;
    p.bob = Math.abs(Math.cos(t * TAU)) * 2;
    p.out = 1 + Math.sin(t * TAU * 2) * 0.18;
    p.smoke = 0.4 + Math.cos(t * TAU * 2) * 0.2;
  },
};

export default {
  id: 'shellDrake',
  cell: [96, 96],
  foot: [48, 68],
  rows: [...ROWS,'telegraphAlt','activeAlt','recoverAlt','telegraphAlt2','activeAlt2','recoverAlt2'],
  build,
  pose(m, row, t) {
    const alt2=row.endsWith('Alt2');
    const alt=row.endsWith('Alt');
    if(alt) row=row.slice(0,-3);
    const p = timeline(SPEC, alt2 ? '' : row, t);
    frame(m, p);
    if (row === 'hop') p.out = lerp(1, 0.4, p.air);
    const roll = Math.sin(p.phase) * p.step;
    m.body.position.y = 15 + p.bob - p.drop;
    m.body.rotation.set(-p.pitch, roll * 0.06, -roll * 0.07);
    m.shell.scale.set(2 - p.flat > 1.2 ? 1.14 : 1, p.flat, 1);
    m.head.position.set(0, -1 - p.nod * 4, lerp(2, 22, p.out));
    m.head.rotation.set(p.nod, roll * 0.12, 0);
    m.head.scale.set(1,1,1);
    m.tail.position.z = lerp(-21, -27, p.out);
    for (const c of m.chimneys) {
      c.mouth.material = p.heat > 0.4 ? glow('#e0a640') : ramp(['#05070a', '#05070a', '#0a0d12', '#10141c']);
      c.mouth.scale.setScalar(1 + p.heat * 0.15);
      c.smoke.visible = p.smoke > 0.1;
      c.smoke.scale.setScalar(Math.max(0.1, p.smoke));
      c.smoke.position.y = c.h + 4 + p.smoke * 4;
      c.g.position.set(...c.home.slice(0, 3));
      c.g.rotation.set(-0.15, 0, c.home[3]);
    }
    if (p.broke > 0.5) {
      const c = m.chimneys[1];
      c.g.position.set(26, 2, -8);
      c.g.rotation.set(0.5, 0, -1.55);
    }
    m.cracks.visible = p.broke > 0.5;
    m.legs.forEach((g, i) => {
      const front = i < 2, s = i % 2 ? -1 : 1, q = p.phase + (i === 0 || i === 3 ? 0 : Math.PI);
      g.rotation.set(-Math.sin(q) * 0.4 * p.step + (front ? -p.air * 0.6 : p.air * 0.6), 0, s * (p.brace * 0.28 + p.air * 0.2));
      g.position.y = 15 - Math.min(p.drop, 7) + Math.max(0, Math.cos(q)) * 4 * p.step;
      g.position.x = s*18; g.position.z = front?13:-13;
    });
    if(alt){
      const a=span(t,0,.75),f=span(t,.04,.36),r=1-span(t,.10,.92);
      const tuck=row==='telegraph'?a:row==='active'?1-.53*f:.47*r;
      const roll=row==='telegraph'?-.25*a:row==='active'?lerp(-.25,.48,f):.48*r;
      m.head.position.z=lerp(m.head.position.z,4,tuck);m.head.rotation.x+=tuck*.45;m.tail.position.z+=9*tuck;
      m.body.rotation.z+=roll;m.body.rotation.y+=roll*.34;m.body.position.y-=tuck*3.8;m.shell.scale.x*=1+tuck*.12;
      for(const [i,leg] of m.legs.entries())leg.rotation.x+=(i<2?-1:1)*tuck*.45;
    }
    // Chimney trident: hide the extremities, tip the dome back, then thrust
    // head and both forelegs through the front together.
    if(alt2){
      const release=span(t,.03,.27), settle=span(t,.34,.86);
      const u=row==='telegraphAlt2'?span(t,0,.73):row==='activeAlt2'?1-release:0;
      const v=row==='activeAlt2'?release*(1-.42*settle):row==='recoverAlt2'?.58*(1-span(t,0,.94)):0;
      m.head.position.set(0,-1-6*u+4*v,22-22*u+11*v);
      m.head.rotation.set(.48*u-.45*v,0,0);
      m.head.scale.z=1+.28*v;
      m.tail.position.z=-27+12*u;
      m.body.rotation.x=-.31*u+.21*v;
      m.body.position.y=15-4*u+3*v;
      m.shell.scale.set(1+.10*u,1-.10*u,1);
      m.legs.forEach((leg,i)=>{
        const s=i%2?-1:1, front=i<2;
        leg.position.set(s*(18-7*u+3*v),15-4*u+(front?4*v:0),(front?13:-13)*(1-.6*u)+(front?6*v:0));
        leg.rotation.set(front?.74*u-1.04*v:-.38*u+.32*v,0,s*(.24*u+.22*v));
      });
      for (const c of m.chimneys) c.g.rotation.x+=.42*u-.34*v;
    }
    if (row !== 'death') m.grounded = m.legs;
  },
};
