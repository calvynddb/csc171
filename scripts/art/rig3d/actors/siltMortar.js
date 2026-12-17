// Silt Mortar: squat mound of silt and stones, rusty mortar tube tilted forward, root legs.
import { THREE, TAU, ball, box, glow, group, lerp, mesh, span, tube } from '../core.js';

const SILT = ['#352a22', '#5a4a38', '#867054', '#b29a76'];
const SMOKE = ['#4e463e', '#6e645a', '#948a7c', '#b8ae9c'];

function build() {
  const root = new THREE.Group();
  const roots = [0.55, -0.55, 1.6, -1.6, 2.55, -2.55].map(a => {
    const g = group(root);
    g.rotation.y = a;
    mesh(g, tube(2.4, 3.8, 14, 7), 'wood', 0, 5.5, 17).rotation.x = 1.9;
    mesh(g, tube(0.9, 2.4, 9, 6), 'wood', 0, 1.8, 26).rotation.x = 1.65;
    return g;
  });
  const mound = group(root, 0, 3, 0);
  mesh(mound, ball(17), SILT, 0, 8, 0).scale.set(1.1, 0.75, 1);
  mesh(mound, ball(12), SILT, 0, 18, -1).scale.set(1.05, 0.8, 1);
  const stones = [[-15, 6, 7, 6], [15, 7, 4, 5.5], [-12, 16, -7, 5], [11, 18, -6, 6], [0, 8, -15, 7], [-16, 4, -6, 4.5], [14, 3, -10, 5]].map(([x, y, z, r], i) => {
    const s = mesh(mound, new THREE.DodecahedronGeometry(r), i % 2 ? 'slate' : 'steel', x, y, z);
    s.rotation.set(i, i * 2, 0);
    s.userData.home = s.position.clone();
    return s;
  });
  for (const [x, y, z] of [[-9, 18, 8], [13, 12, 10], [-16, 12, 0], [8, 23, -7]]) {
    mesh(mound, ball(2.8), 'bone', x, y, z).scale.y = 0.7;
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    mesh(mound, box(1.6, 6, 1.6), 'dark', s * (18.4 - i * 0.5), 9, 3 - i * 3.4).rotation.x = 0.35;
  }
  const eyes = [-1, 1].map(s => {
    mesh(mound, ball(4), 'dark', s * 6, 11, 15.2).scale.z = 0.6;
    return mesh(mound, ball(2.4), 'green', s * 6, 11, 17.4);
  });
  const barrel = group(root, 0, 25, 0);
  mesh(barrel, tube(7.6, 6.6, 17, 12), 'rust', 0, 7, 0);
  mesh(barrel, tube(9, 9, 3.4, 12), 'rust', 0, 15, 0);
  mesh(barrel, tube(8, 8, 2.4, 12), 'slate', 0, 5, 0);
  const bore = mesh(barrel, tube(6.2, 6.2, 1, 12), 'dark', 0, 16.8, 0);
  const smoke = [[0, 0, 0, 9], [8, 3, 1, 6.5], [-8, 2, -1, 6.5], [1, 9, 2, 6]].map(([x, y, z, r]) => {
    const p = mesh(root, ball(r), SMOKE);
    p.userData.off = new THREE.Vector3(x, y, z);
    return p;
  });
  return { root, roots, mound, stones, eyes, barrel, bore, smoke };
}

/** sq: squash (+) or stretch (-); tilt: barrel angle toward front; puff: smoke life 0..1. */
function set(m, { sq = 0, tilt = 0.6, lean = 0, charge = 0, recoil = 0, puff = 0, shuffle = null, flat = 0 } = {}) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1, 1, 1);
  m.mound.position.set(0, 3 - flat * 3, 0);
  m.mound.scale.set(1 + sq * 0.5 + flat * 0.2, 1 - sq - flat * 0.62, 1 + sq * 0.5 + flat * 0.2);
  m.mound.rotation.set(0, 0, lean);
  m.roots.forEach((r, i) => {
    r.position.set(0, shuffle === null ? 0 : Math.max(0, Math.sin(shuffle * TAU + i * 2.1)) * 3, 0);
    r.scale.setScalar(1 + Math.max(0, sq) * 0.2);
  });
  for (const s of m.stones) {
    s.position.copy(s.userData.home);
    s.position.x *= 1 + flat * 0.3;
    s.position.z *= 1 + flat * 0.3;
    // Keep stones as lumps while the mound flattens.
    s.scale.set(1, Math.min(1.8, 1 / m.mound.scale.y), 1);
  }
  for (const e of m.eyes) {
    e.material = glow(flat > 0.7 ? '#1c2c24' : charge > 0.5 ? '#e4ffe8' : '#8affa8');
    e.scale.setScalar(1 + charge * 0.5);
  }
  m.barrel.position.set(-lean * 22, m.mound.position.y + 22 * m.mound.scale.y - recoil * 6, flat * 10);
  m.barrel.rotation.set(tilt, 0, 0);
  m.barrel.scale.set(1,1,1);
  m.bore.material = glow(charge > 0.7 ? '#ffd870' : charge > 0.2 ? '#b08430' : '#05070a');
  m.bore.scale.setScalar(1 + charge * 0.18);
  m.root.updateMatrixWorld(true);
  const mouth = m.root.worldToLocal(m.barrel.localToWorld(new THREE.Vector3(0, 20, 0)));
  for (const p of m.smoke) {
    p.visible = puff > 0.02 && puff < 0.98;
    p.position.copy(mouth).addScaledVector(p.userData.off, 0.3 + puff * 0.8);
    p.position.y += puff * 2;
    p.scale.setScalar(Math.max(0.01, Math.sin(Math.min(1, puff * 0.8 + 0.2) * Math.PI)));
  }
  m.grounded = [...m.roots, m.mound];
  for (const r of m.roots) r.visible = flat < 0.8;
}

// Breathing chamber: grow wide above planted roots, swallow the tube, then telescope and vent.
function chamber(m, air, vent, sag) {
  set(m,{sq:.18*vent+.13*sag, tilt:.60-.45*air+.33*vent, charge:air,
    recoil:.20*sag, puff:.50*vent+.86*sag});
  m.mound.scale.x+=.32*air;
  m.mound.scale.z+=.25*air;
  m.mound.scale.y+=.10*air;
  m.barrel.position.y+=-9*air+9*vent-3*sag;
  m.barrel.scale.set(1+.16*vent,1-.17*air+.26*vent,1+.16*vent);
  m.bore.scale.setScalar(1+.27*air+.42*vent);
  // Barrel geometry moved after the rest rig; re-anchor the smoke to the extended muzzle.
  m.root.updateMatrixWorld(true);
  const mouth=m.root.worldToLocal(m.barrel.localToWorld(new THREE.Vector3(0,20,0)));
  m.smoke.forEach(p=>{ const q=.50*vent+.86*sag; p.position.copy(mouth).addScaledVector(p.userData.off,.3+.8*q); p.position.y+=2*q; });
  m.roots.forEach((r,i)=>{ r.rotation.x=(i%2?.16:-.22)*air-(i%2?.12:-.16)*vent; r.scale.x+=.17*air; });
}

const POSES = {
  idle(m, t) { set(m, { sq: Math.sin(t * TAU) * 0.05, tilt: 0.6 + Math.sin(t * TAU - 1) * 0.05 }); },
  walk(m, t) {
    set(m, { sq: Math.sin(t * TAU * 2) * 0.1, lean: Math.sin(t * TAU) * 0.1, tilt: 0.6 + Math.sin(t * TAU * 2 - 1.2) * 0.12, shuffle: t });
  },
  telegraph(m, t) {
    const k = span(t, 0, 0.7);
    set(m, { sq: k * 0.3 + Math.sin(t * 45) * 0.02 * span(t, 0.6, 0.8), tilt: lerp(0.6, 0.2, k), charge: k });
  },
  active(m, t) {
    const pop = span(t, 0, 0.15), settle = span(t, 0.25, 0.8);
    set(m, {
      sq: lerp(0.3, -0.24, pop) * (1 - settle), tilt: lerp(0.2, 0.5, pop), recoil: Math.sin(span(t, 0.08, 0.5) * Math.PI),
      charge: 1 - span(t, 0.1, 0.3), puff: span(t, 0.05, 1) * 0.85,
    });
    m.lift = Math.sin(span(t, 0.05, 0.45) * Math.PI) * 3;
  },
  recover(m, t) {
    const w = Math.sin(t * TAU * 1.5) * (1 - t);
    set(m, { sq: w * 0.14, tilt: lerp(0.5, 0.6, span(t, 0, 0.6)) + w * 0.1, puff: t < 0.4 ? 0.85 + t * 0.3 : 0 });
  },
  death(m, t) {
    const jolt = Math.sin(span(t, 0, 0.3) * Math.PI), flat = span(t, 0.3, 0.85), topple = span(t, 0.4, 0.8);
    set(m, { sq: -jolt * 0.2, lean: jolt * 0.2, flat, tilt: lerp(0.6, 0.2, topple) });
    m.barrel.rotation.z = -topple * 1.57;
    m.barrel.position.x = topple * 4;
    m.barrel.position.y += topple * 6;
  },
  hop(m, t) {
    const crouch = span(t, 0, 0.25) * (1 - span(t, 0.25, 0.4)), air = span(t, 0.25, 0.45);
    set(m, { sq: crouch * 0.3 - air * 0.16, tilt: 0.6 - air * 0.2 });
    m.lift = Math.sin(Math.max(0, (t - 0.25) / 0.85) * Math.PI) * 11;
  },
  land(m, t) {
    const q = span(t, 0, 0.35) * (1 - span(t, 0.35, 0.65)), r = span(t, 0.4, 0.65) * (1 - span(t, 0.65, 1));
    set(m, { sq: q * 0.35 - r * 0.14, tilt: 0.6 + q * 0.3 - r * 0.15 });
  },
  // Three alternating roots plant while the barrel shoulders a sideways recoil.
  telegraphAlt(m,t) {
    const k=span(t,0,.78);
    set(m,{sq:.19*k,charge:k,lean:-.18*k,tilt:.6-.28*k});
    m.roots.forEach((r,i)=>{r.rotation.x=(i%2?.05:-.17)*k;r.position.y=i%2?0:1.5*k;});
    m.barrel.rotation.z=.24*k;
  },
  activeAlt(m,t) {
    const release=span(t,0,.16), hit=Math.sin(span(t,.06,.76)*Math.PI);
    set(m,{sq:.2*(1-release)+.06*hit,lean:-.18+.44*release-.21*span(t,.4,1),tilt:.32+.27*release,recoil:hit,charge:1-span(t,.09,.32),puff:span(t,.09,1)*.85});
    m.roots.forEach((r,i)=>{r.rotation.x=(i%2?-.2*hit:.12*release);r.position.y=i%2?2.5*hit:0;});
    m.barrel.rotation.z=.24-.48*release+.19*span(t,.43,1);
  },
  recoverAlt(m,t) {
    const a=1-span(t,0,.9), rock=Math.sin(t*TAU*1.25)*a;
    set(m,{sq:.11*rock,lean:.05*a+.12*rock,tilt:.6-.01*a,puff:t<.35?.85+t*.35:0});
    m.roots.forEach((r,i)=>{r.rotation.x=(i%2?-.08:.12)*a;r.position.y=i%2?1.6*Math.max(0,rock):0;});
    m.barrel.rotation.z=-.05*a-.12*rock;
  },
  telegraphAlt2(m,t) { chamber(m,span(t,0,.72),0,0); },
  activeAlt2(m,t) {
    const fire=span(t,.04,.28), settle=span(t,.33,.87);
    chamber(m,1-fire,fire*(1-settle),.80*settle);
  },
  recoverAlt2(m,t) { chamber(m,0,0,.80*(1-span(t,0,.9))); },
};

export default {
  id: 'siltMortar',
  cell: [80, 80],
  foot: [40, 56],
  rows: Object.keys(POSES),
  build,
  pose(m, row, t) { POSES[row](m, t); },
};
