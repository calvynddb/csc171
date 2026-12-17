// Diver: drowned salvage diver, brass helmet, blue canvas suit, air hose, barbed harpoon gun.
import { THREE, TAU, ball, box, cone, ease, glow, group, mesh, ring, span, tube } from '../core.js';

const SUIT = ['#0c1b3a', '#17336a', '#254f99', '#3d74c4'];
const LENS = '#7ef0ee';

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 17, 0);
  mesh(hips, tube(7.4, 6.8, 6), SUIT);
  mesh(hips, tube(8, 8, 2.8), 'leather', 0, 2.4, 0);

  const torso = group(hips, 0, 3, 0);
  mesh(torso, tube(9.4, 7.4, 13), SUIT, 0, 6.5, 0).scale.z = 0.82;
  mesh(torso, tube(9, 11, 3.6), 'brass', 0, 13, 0).scale.z = 0.86;
  for (const a of [-1.1, -0.4, 0.4, 1.1]) mesh(torso, ball(1.4), 'brass', Math.sin(a) * 10, 12, Math.cos(a) * 9);
  mesh(torso, tube(4.2, 4.2, 13), 'rust', 0, 8, -10);
  mesh(torso, ball(4.2), 'rust', 0, 14.5, -10);

  const head = group(torso, 0, 22.5, 0.5);
  mesh(head, ball(9.6), 'brass');
  mesh(head, ring(5.2, 1.5), 'rust', 0, -0.4, 9);
  const lens = mesh(head, tube(4.4, 4.4, 1.2, 14), glow(LENS), 0, -0.4, 9.2);
  lens.rotation.x = Math.PI / 2;
  const shine = mesh(head, box(2, 2, 0.6), 'cyan', -1.6, 1.2, 10);
  for (const s of [-1, 1]) {
    mesh(head, ring(2.8, 1.1), 'rust', s * 9.2, 0, 1).rotation.y = Math.PI / 2;
    mesh(head, ball(2), 'dark', s * 8.8, 0, 1);
  }
  mesh(head, tube(2.4, 3, 3), 'rust', 0, 10, 0);

  const arm = side => {
    const shoulder = group(torso, side * 10.4, 10.5, 0);
    mesh(shoulder, ball(4.2), SUIT);
    mesh(shoulder, tube(3.6, 3.2, 8), SUIT, 0, -4, 0);
    const elbow = group(shoulder, 0, -8, 0);
    mesh(elbow, tube(3.3, 4, 7), SUIT, 0, -3.4, 0);
    mesh(elbow, tube(4.4, 4.4, 1.8), 'brass', 0, -6.6, 0);
    mesh(elbow, box(4.8, 4.4, 4.8), 'leather', 0, -9, 0.4);
    return { shoulder, elbow };
  };
  const leg = side => {
    const hip = group(hips, side * 4.6, -1, 0);
    mesh(hip, tube(4.2, 3.6, 9), SUIT, 0, -4, 0);
    const knee = group(hip, 0, -8, 0);
    mesh(knee, tube(3.6, 3.8, 6), SUIT, 0, -3, 0);
    mesh(knee, box(7.6, 5, 10), 'rust', 0, -7, 1.6);
    mesh(knee, box(8, 2, 10.6), 'brass', 0, -9, 1.6);
    return { hip, knee };
  };
  const armR = arm(-1), armL = arm(1), legR = leg(-1), legL = leg(1);

  const gun = group(torso);
  mesh(gun, box(3.6, 6, 9), 'wood', 0, -1, -6);
  mesh(gun, box(4, 4, 14), 'wood', 0, 0, 3);
  mesh(gun, tube(2, 2, 14), 'steel', 0, 1, 15).rotation.x = Math.PI / 2;
  const spear = group(gun, 0, 1, 22);
  mesh(spear, tube(1, 1, 8), 'steel').rotation.x = Math.PI / 2;
  mesh(spear, cone(3, 7, 4), 'bone', 0, 0, 6.5).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) mesh(spear, box(1.4, 1.4, 6), 'bone', s * 3, 0, 3).rotation.y = s * 0.5;

  // Hose beads from tank to helmet crown, re-placed every frame so it can sway late.
  const hose = Array.from({ length: 12 }, () => mesh(torso, ball(1.7), 'rust'));
  return { root, hips, torso, head, lens, shine, armR, armL, legR, legL, gun, spear, hose };
}

// gx..gz/grx/gry gun in torso space; hr/kr/hl/kl legs.
const REST = {
  hy: 17, lean: 0.08, twist: 0, nod: 0, gx: -6, gy: 2, gz: 11, grx: 0.18, gry: 0.25,
  a: -0.1, az: 0.3, e: -1.15, b: -0.85, bz: -0.35, f: -0.65, hr: -0.15, kr: 0.25, hl: -0.15, kl: 0.25, eye: 1, loaded: 1, sq: 0,
};
// Right knee on the floor, left foot planted forward, gun at the shoulder.
const WARN = { ...REST, hy: 10.5, lean: 0.12, nod: 0.05, gx: -11.5, gy: 17, gz: 13, grx: -0.2, gry: 0.3, a: -1.15, az: 0.55, e: -1.4, b: -1.45, bz: -0.4, f: -0.15, hr: 0.2, kr: 1.7, hl: -1.5, kl: 1.5, eye: 1.5 };
const STRIKE = { ...WARN, lean: -0.42, nod: -0.25, gx: -9, gy: 22, gz: 13, grx: -0.7, gry: 0.95, a: -1.4, b: -2.1, f: -0.2, loaded: 0 };
const CROUCH = { ...REST, hy: 12.5, lean: 0.35, hr: -0.8, kr: 1.4, hl: -0.8, kl: 1.4, gy: 0, sq: 0.08 };
const AIR = { ...REST, lean: -0.05, gy: 7, grx: -0.2, hr: -0.6, kr: 1.1, hl: -0.2, kl: 0.5, a: -0.6, b: -1.2, sq: -0.07 };
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * k]));

function apply(m, p, sway = 0, amp = 1) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1 + p.sq * 0.6, 1 - p.sq, 1 + p.sq * 0.6);
  m.hips.position.set(0, p.hy, 0);
  m.torso.rotation.set(p.lean, p.twist, 0);
  m.head.rotation.set(p.nod, 0, 0);
  m.lens.visible = m.shine.visible = p.eye > 0.2;
  m.lens.scale.set(0.7 + p.eye * 0.3, 1, 0.7 + p.eye * 0.3);
  m.lens.material = glow(p.eye > 1.25 ? '#e8ffff' : LENS);
  m.gun.position.set(p.gx, p.gy, p.gz);
  m.gun.rotation.set(p.grx, p.gry, 0);
  m.spear.visible = p.loaded > 0.5;
  m.spear.position.set(0, 1, 22);
  m.armR.shoulder.rotation.set(p.a, 0, -p.az);
  m.armR.elbow.rotation.set(p.e, 0, 0);
  m.armL.shoulder.rotation.set(p.b, 0, p.bz);
  m.armL.elbow.rotation.set(p.f, 0, 0);
  for (const [l, h, k, s] of [[m.legR, p.hr, p.kr, -1], [m.legL, p.hl, p.kl, 1]]) {
    l.hip.rotation.set(h, s * 0.15, s * 0.1);
    l.knee.rotation.set(k, 0, 0);
  }
  const swing = Math.sin(sway) * 4 * amp;
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(3, 14, -12), new THREE.Vector3(12 + swing, 16, -19),
    new THREE.Vector3(10 + swing, 36 + Math.cos(sway) * 2 * amp, -14), new THREE.Vector3(0, 32, -3));
  m.hose.forEach((b, i) => b.position.copy(curve.getPoint(i / (m.hose.length - 1))));
  m.grounded = [m.legR.knee, m.legL.knee];
}

// Lift the gun vertically, level it from an open stance, then take the kick diagonally.
const HOIST = { ...REST, hy: 15, lean: -.16, twist: .26, nod: -.32,
  gx: -4, gy: 20, gz: 4, grx: -.95, gry: -.1,
  a: -2.05, az: .59, e: -.69, b: -1.86, bz: -.46, f: -.24, hr: -.94, kr: .58, hl: .39, kl: .73 };
const LEVEL = { ...REST, hy: 20, twist: -.22, nod: .06,
  gx: -4, gy: 15, gz: 15, grx: -.09, gry: -.05,
  a: -1.56, az: .29, e: -.51, b: -1.62, bz: -.43, f: -.39, hr: -.39, kr: .25, hl: .18, kl: .32, eye: 1.55 };
const KICK = { ...LEVEL, hy: 16, lean: -.27, twist: -.34, nod: -.24,
  gx: -7, gy: 14, gz: 10, grx: -.35, gry: .28,
  a: -1.21, e: -.84, b: -.92, f: -.27, hr: .28, kr: .84, hl: -.96, kl: 1.01, loaded: 0 };
const ROWS = {
  idle(m, t) {
    const w = t * TAU, s = Math.sin(w);
    apply(m, { ...REST, hy: 17 + s * 0.5, lean: 0.08 + s * 0.04, nod: -Math.sin(w - 0.7) * 0.06, gy: 2 + Math.sin(w - 1) }, w - 1.6);
  },
  walk(m, t) {
    const w = t * TAU, s = Math.sin(w);
    apply(m, { ...REST, hy: 16.4 + Math.abs(s) * 1.2, lean: 0.18, twist: s * 0.12, nod: -0.1, gy: 2 + Math.abs(Math.sin(w - 0.6)) * 1.5, gx: -6 + s * 0.8 }, w - 1.8, 1.4);
    m.torso.rotation.z = Math.cos(w) * 0.09;
    for (const [l, q] of [[m.legL, w], [m.legR, w + Math.PI]]) {
      l.hip.rotation.x = -0.15 - Math.sin(q) * 0.6;
      l.knee.rotation.x = 0.15 + Math.max(0, Math.cos(q)) * 1.2;
    }
  },
  telegraph(m, t) {
    const k = ease(t / 0.75);
    apply(m, mix(REST, WARN, k), k * 4, 1 - k * 0.5);
  },
  active(m, t) {
    const k = span(t, 0.08, 0.3) * 1.2 - span(t, 0.3, 0.65) * 0.2, p = mix(WARN, STRIKE, k);
    p.loaded = t < 0.12 ? 1 : 0;
    p.eye = 1.5;
    apply(m, p, t * 9, 1.5);
    // Smear: the barbed head flies out of the muzzle for two frames.
    if (t >= 0.12 && t < 0.3) {
      m.spear.visible = true;
      m.spear.position.z = 28;
    }
  },
  recover(m, t) {
    const p = mix(STRIKE, REST, span(t, 0.15, 0.95));
    p.loaded = t > 0.6 ? 1 : 0;
    apply(m, p, t * 10, 2 - t);
  },
  death(m, t) {
    const stagger = span(t, 0, 0.2) * (1 - span(t, 0.25, 0.45)), knees = span(t, 0.2, 0.5), fall = span(t, 0.45, 0.85);
    const p = mix(mix(REST, { ...CROUCH, a: -0.4, b: -0.6 }, knees), { ...REST, lean: 0, hr: -0.35, kr: 0.5, hl: -0.1, kl: 0.2, a: -0.2, az: 1.2, e: -0.2, b: -0.3, bz: 1.2, f: -0.2 }, fall);
    p.lean -= stagger * 0.6;
    p.nod = -stagger * 0.4;
    p.eye = 1 - span(t, 0.6, 0.9);
    p.sq = 0;
    apply(m, p, t * 8, 1 - fall);
    m.root.rotation.x = -fall * 1.45;
    m.root.position.z = fall * 20;
    m.root.updateMatrixWorld(true);
    m.gun.position.lerp(m.torso.worldToLocal(new THREE.Vector3(-18, 3, 4)), fall);
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.5, 1.5));
    m.gun.quaternion.slerp(m.torso.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(flat), fall);
    m.grounded = null;
  },
  hop(m, t) {
    apply(m, mix(mix(mix(REST, CROUCH, span(t, 0, 0.3)), AIR, span(t, 0.3, 0.5)), { ...AIR, sq: 0, kl: 1.3, hl: -0.8 }, span(t, 0.55, 0.8)), t * 6, 1.6);
    m.lift = Math.sin(span(t, 0.3, 1) * Math.PI * 0.75) * 12;
  },
  land(m, t) {
    const deep = { ...CROUCH, hy: 10.5, sq: 0.18, lean: 0.55, nod: 0.2, gy: -2, kr: 1.7, kl: 1.7, hr: -1, hl: -1 };
    apply(m, mix(mix(mix(AIR, deep, span(t, 0, 0.25)), { ...REST, lean: -0.05, sq: -0.06, gy: 5, kr: 0.1, kl: 0.1 }, span(t, 0.4, 0.7)), REST, span(t, 0.7, 1)), t * 11, 2 * (1 - t) + 0.2);
  },
  // Low spear sweep transfers weight from deep rear knee to the braced forward foot.
  telegraphAlt(m,t) {
    const k=span(t,0,.8);
    apply(m,mix(REST,{...CROUCH,twist:-.51,gx:-13,gy:6,gz:6,gry:-.7,b:-1.55,f:-.3,a:-.7,e:-.7,hr:-.25,kr:1.45,hl:-1.35,kl:1.35},k),t*4);
  },
  activeAlt(m,t) {
    const k=span(t,0,.36), a=span(t,.27,.55);
    apply(m,{...CROUCH,twist:-.51+1.06*k,nod:-.15*a,gx:-13+16*k,gy:6-2*a,gz:6+4*k,gry:-.7+1.25*k,loaded:1-span(t,.12,.3),
      b:-1.55+.48*k,f:-.3-.75*k,a:-.7-.55*k,e:-.7+.32*k,hr:-.25-.85*k,kr:1.45-.25*k,hl:-1.35+.9*k,kl:1.35+.13*k},t*7,1.5);
    m.torso.rotation.z=.14-.32*k;
  },
  telegraphAlt2(m, t) {
    apply(m, mix(REST, HOIST, span(t, .01, .76)), t * 4);
  },
  activeAlt2(m, t) {
    const p = mix(mix(HOIST, LEVEL, span(t, 0, .25)), KICK, span(t, .29, .64));
    p.loaded = t < .28 ? 1 : 0;
    apply(m, p, 4 + t * 5, 1 + .2 * span(t, 0, .23));
  },
  recoverAlt2(m, t) {
    const p = mix(KICK, REST, span(t, .08, .9));
    p.loaded = t > .63 ? 1 : 0;
    apply(m, p, 9 + t * 4, 1.2 - .2 * t);
  },
  recoverAlt(m,t) {
    const k=span(t,.12,.86);
    apply(m,mix({...CROUCH,twist:.55,nod:-.15,gx:3,gy:4,gz:10,gry:.55,a:-1.25,e:-.38,b:-1.07,f:-1.05,hr:-1.1,kr:1.2,hl:-.45,kl:1.48,loaded:t>.57?1:0},REST,k),t*7,1.5-k);
    m.torso.rotation.z=-.18*(1-k);
  },
};

export default {
  id: 'diver',
  cell: [80, 80],
  foot: [40, 62],
  rows: [...Object.keys(ROWS).filter(row => !row.endsWith('Alt2')), 'telegraphAlt2', 'activeAlt2', 'recoverAlt2'],
  build,
  pose: (m, row, t) => ROWS[row](m, t),
};
