// Swarmling: tiny fish-grub, dark green back, glowing underside and tail tip, two fins it skitters on.
import { THREE, TAU, ball, box, cone, glow, group, mesh, span } from '../core.js';

const BACK = ['#0c2416', '#18462a', '#2a6a3c', '#4c9656'];

function build() {
  const root = new THREE.Group();
  const body = group(root);
  const lights = [];
  const lit = (parent, r, x, y, z) => { const l = mesh(parent, ball(r), 'green', x, y, z); lights.push(l); return l; };
  mesh(body, ball(6.2), BACK).scale.set(1, 0.95, 1.1);
  lit(body, 5.2, 0, -2.1, 0.4).scale.set(1.3, 0.62, 1.15);
  for (const s of [-1, 1]) {
    mesh(body, ball(2.2), 'bone', s * 3.4, 2.8, 4.6);
    mesh(body, ball(1.4), 'dark', s * 3.7, 3.1, 6.2);
  }
  const jaw = group(body, 0, -1.5, 3);
  mesh(jaw, ball(3.8), BACK, 0, -1, 1.6).scale.set(1.05, 0.45, 1);
  const maw = mesh(body, ball(3.4), 'dark', 0, -0.8, 4.6);
  for (const x of [-2.2, 0, 2.2]) {
    mesh(body, cone(0.9, 2.6, 4), 'bone', x, -0.4, 7).rotation.x = Math.PI;
    mesh(jaw, cone(0.8, 2.2, 4), 'bone', x, 0.4, 4.6);
  }
  const fins = [-1, 1].map(s => {
    const g = group(body, s * 4.6, -1.5, 0);
    mesh(g, box(6.5, 1.8, 3.6), BACK, s * 2.8, -1.5, 0).rotation.z = -s * 0.5;
    mesh(g, box(2.4, 2, 5), BACK, s * 5.4, -3.2, 0.6);
    return { s, g };
  });
  const tail = [];
  let parent = group(body, 0, 0, -4);
  for (let i = 0; i < 3; i++) {
    const seg = group(parent, 0, 0, i ? -3.6 : 0);
    mesh(seg, ball(4.2 - i), BACK, 0, 0, -2);
    tail.push(seg);
    parent = seg;
  }
  const tip = lit(parent, 2.6, 0, 0.4, -4.6);
  return { root, body, jaw, maw, fins, tail, tip, lights };
}

function set(m, { wig = 0, phase = 0, curl = 0, stretch = 0, open = 0.25, bob = 0, bright = false, dead = false, step = null } = {}) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1, 1, 1);
  m.body.position.set(0, 7 + bob, stretch * 2);
  m.body.rotation.set(-curl * 0.6, Math.sin(phase * TAU) * wig * 0.35, 0);
  m.body.scale.set(1 - stretch * 0.15, 1 - stretch * 0.15, 1 + stretch * 0.35);
  m.jaw.rotation.x = open * 0.9;
  m.jaw.position.y = -1.5 - open * 1.6;
  m.maw.scale.set(1.05, 0.25 + open * 0.7, 1);
  for (const l of m.lights) l.material = glow(dead ? '#2e4a38' : bright ? '#eeffe8' : '#8affa8');
  m.tip.scale.setScalar(bright ? 1.45 : 1);
  m.tail.forEach((seg, i) => {
    seg.rotation.set((i ? 0.25 : 0.1) * (1 - stretch) + curl * 0.6, Math.sin(phase * TAU - (i + 1) * 1.2) * wig * 0.7, 0);
  });
  for (const [i, { s, g }] of m.fins.entries()) {
    const q = (step ?? 0) * TAU + i * Math.PI;
    g.rotation.set(0, step === null ? s * stretch * 1.1 : s * Math.sin(q) * 0.7, step === null ? 0 : s * Math.max(0, Math.cos(q)) * 0.6);
  }
}

// Back-burr: curl upside-down, burst into a four-point fin star, then skid rump-high.
function burr(m, roll, star, skid) {
  set(m,{curl:.72*roll, open:.25+.8*star+.14*skid, bright:roll+star>.54});
  m.root.rotation.z=2.58*roll;
  m.body.rotation.x+=-.26*roll+.56*star+.28*skid;
  for (const {s,g} of m.fins) {
    g.rotation.z=s*(.72*roll-.92*star-.44*skid);
    g.rotation.y=s*(-.88*roll+.37*star-.24*skid);
  }
  for (const [i,seg] of m.tail.entries()) {
    seg.rotation.x+=roll*(.43+.09*i)-star*(.45-i*.07)+skid*(.35+i*.13);
    seg.rotation.y+=.28*skid;
  }
  m.lift=3*roll+4*star;
}

const POSES = {
  idle(m, t) { set(m, { wig: 0.45, phase: t * 2, bob: Math.sin(t * TAU * 2) * 0.7, open: t > 0.5 && t < 0.67 ? 0.6 : 0.25 }); },
  walk(m, t) { set(m, { wig: 0.8, phase: t, step: t, bob: Math.abs(Math.sin(t * TAU)) * 2 }); },
  telegraph(m, t) {
    const k = span(t, 0, 0.7);
    set(m, { curl: k, open: 0.25 + k * 0.75, bright: k > 0.5, wig: 0.2 * span(t, 0.6, 0.8), phase: t * 6 });
  },
  active(m, t) {
    const hit = span(t, 0, 0.18), smear = t > 0.05 && t < 0.15 ? 0.3 : 0;
    set(m, { curl: 1 - hit, stretch: hit + smear + Math.sin(span(t, 0.1, 0.5) * Math.PI) * 0.15, open: 1, bright: true });
    m.lift = Math.sin(t * Math.PI * 0.85) * 4;
  },
  recover(m, t) {
    const a = 1 - span(t, 0.1, 0.75);
    set(m, { stretch: a, open: 0.25 + a * 0.5, wig: 0.45 * span(t, 0.3, 1), phase: t * 2 });
  },
  death(m, t) {
    const roll = span(t, 0.25, 0.7);
    set(m, { wig: 1 - span(t, 0.3, 1), phase: t * 4, open: 0.6, dead: t > 0.7, curl: Math.sin(span(t, 0, 0.3) * Math.PI) });
    m.root.rotation.z = roll * Math.PI;
    m.lift = Math.sin(roll * Math.PI) * 6;
  },
  hop(m, t) {
    const crouch = span(t, 0, 0.25) * (1 - span(t, 0.25, 0.4)), air = span(t, 0.25, 0.45);
    set(m, { curl: crouch * 0.6, stretch: air * 0.5, wig: air * 0.5, phase: t * 3 });
    m.lift = Math.sin(Math.max(0, (t - 0.25) / 0.85) * Math.PI) * 8;
  },
  land(m, t) {
    const q = span(t, 0, 0.35) * (1 - span(t, 0.35, 0.65)), r = span(t, 0.4, 0.65) * (1 - span(t, 0.65, 1));
    set(m, { bob: r * 3, wig: r * 0.8, phase: t * 2 });
    m.root.scale.set(1 + q * 0.3, 1 - q * 0.4 + r * 0.15, 1 + q * 0.2);
  },
  // Pinball kick: wind the tail under, unroll into a side kick, bounce back to all fins.
  telegraphAlt(m,t) {
    const k=span(t,0,.73);
    set(m,{curl:1.25*k,bob:-1.5*k,open:.25,bright:k>.6});
    m.body.rotation.z=-.55*k;
    for(const {s,g} of m.fins) g.rotation.z=s*.55*k;
  },
  activeAlt(m,t) {
    const k=span(t,0,.25), bounce=span(t,.48,.85);
    set(m,{curl:1.25*(1-k),stretch:.72*k*(1-bounce),open:.3,bright:true});
    m.body.rotation.z=-.55+1.45*k-1.18*bounce; m.body.rotation.y=-.2+.7*k;
    m.tail.forEach((s,i)=>s.rotation.y=(.66+.16*i)*k*(1-bounce));
    for(const {s,g} of m.fins) g.rotation.z=s*(s>0?.88:.22)*k;
    m.lift=Math.sin(span(t,0,.76)*Math.PI)*5;
  },
  recoverAlt(m,t) {
    const a=1-span(t,.08,.78);
    set(m,{bob:Math.sin(t*TAU)*a,wig:.8*a,phase:t*2});
    m.body.rotation.z=(-.28+.27*Math.sin(t*TAU*1.5))*a;
    for(const {s,g} of m.fins) g.rotation.z=s*.56*a;
  },
  telegraphAlt2(m,t) { burr(m,span(t,0,.76),0,0); },
  activeAlt2(m,t) {
    const burst=span(t,.02,.27), skid=span(t,.30,.79);
    burr(m,1-burst,burst*(1-skid),.7*skid);
  },
  recoverAlt2(m,t) { burr(m,0,0,.7*(1-span(t,0,.79))); },
};

export default {
  id: 'swarmling',
  cell: [40, 40],
  foot: [20, 28],
  rows: Object.keys(POSES),
  build,
  pose(m, row, t) { POSES[row](m, t); },
};
