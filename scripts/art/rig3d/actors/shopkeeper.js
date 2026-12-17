// Shopkeeper: hunched old ferryman-merchant, patched hat, long coat, huge hung pack, amber lantern.
import { THREE, TAU, ball, box, cone, glow, group, mesh, ring, tube } from '../core.js';

const STRAW = ['#4d3a17', '#80632a', '#b89544', '#e3c46c'];
const COAT = ['#141a36', '#252f5c', '#3a4a85', '#5a6fae'];
const SKIN = ['#4a2a1c', '#7a4a30', '#a86c46', '#cf9466'];
const AMBER = '#ffd45c';

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 15, 0);
  mesh(hips, tube(7.6, 10.6, 13), COAT, 0, -4, 0);
  for (const s of [-1, 1]) mesh(root, box(6.4, 4, 9), 'leather', s * 5, 2, 3);

  const torso = group(hips, 0, 2, 0);
  mesh(torso, tube(8.4, 7.8, 13), COAT, 0, 6, 0).scale.z = 0.85;
  mesh(torso, ring(8, 1.3), 'leather', 0, 0.5, 0).rotation.x = Math.PI / 2;
  for (const y of [4, 8]) mesh(torso, ball(1.3), 'brass', 0, y, 7.4);

  const pack = group(torso, 0, 9, -11);
  mesh(pack, box(19, 20, 11), 'mud', 0, 2, 0);
  mesh(pack, tube(4.6, 4.6, 24), 'moss', 0, 15, 0).rotation.z = Math.PI / 2;
  for (const x of [-6, 6]) mesh(pack, box(2.2, 22, 12), 'leather', x, 2, 0);
  mesh(pack, tube(2.8, 3.2, 6), 'rust', -11, -3, 1);
  mesh(pack, tube(2.2, 2.2, 5), 'bone', 11, -4, -1);
  const charms = [[-12, 8, 0], [12, 9, 1], [-5, -9, -5], [6, -9, -5]].map(([x, y, z], i) => {
    const c = group(pack, x, y, z);
    mesh(c, box(0.8, 4, 0.8), 'leather', 0, -2, 0);
    if (i === 1) {
      mesh(c, box(4.4, 5, 4.4), glow(AMBER), 0, -6, 0);
      mesh(c, cone(3.8, 2.6, 4), 'brass', 0, -2.6, 0);
    } else mesh(c, tube(1.2, 3, 4.4), 'brass', 0, -5.6, 0);
    return c;
  });

  const head = group(torso, 0, 15.5, 4.5);
  mesh(head, ball(6.4), SKIN);
  mesh(head, ball(2), SKIN, 0, -0.5, 6.6);
  const eyes = [-2.6, 2.6].map(x => mesh(head, box(1.8, 1.5, 1), 'dark', x, 0.8, 6.2));
  const beard = group(head, 0, -2.6, 4.4);
  mesh(beard, cone(5.4, 11), 'bone', 0, -4.2, 0).rotation.x = Math.PI - 0.15;
  mesh(beard, box(9, 2.2, 2.4), 'bone', 0, 0.6, 1.4);
  const hat = group(head, 0, 5, -1.5);
  mesh(hat, cone(11.8, 8, 14), STRAW, 0, 3, 0);
  mesh(hat, ring(10.5, 1), 'wood', 0, -0.6, 0).rotation.x = Math.PI / 2;
  mesh(hat, box(4.4, 1.4, 4), COAT, 4.6, 3.4, 6).rotation.set(0.9, 0.5, 0);

  const arm = side => {
    const shoulder = group(torso, side * 9.6, 10, 1);
    mesh(shoulder, ball(3.8), COAT);
    mesh(shoulder, tube(3.2, 3.2, 7), COAT, 0, -3.4, 0);
    const elbow = group(shoulder, 0, -7, 0);
    mesh(elbow, tube(3, 4.2, 7), COAT, 0, -3, 0);
    mesh(elbow, ball(2.6), SKIN, 0, -8, 0);
    return { shoulder, elbow };
  };
  const armR = arm(-1), armL = arm(1);

  // The amber lantern, held out on the right; kept in root space so it hangs plumb.
  const lantern = group(root);
  mesh(lantern, ring(2, 0.7), 'brass', 0, -1.4, 0);
  mesh(lantern, cone(5, 3.4, 6), 'brass', 0, -4.4, 0);
  mesh(lantern, tube(3.4, 3.4, 6, 6), glow(AMBER), 0, -8.6, 0);
  mesh(lantern, tube(4.2, 4.2, 1.8, 6), 'brass', 0, -12.4, 0);
  return { root, hips, torso, pack, charms, head, eyes, beard, hat, armR, armL, lantern };
}

function stance(m) {
  m.hips.position.set(0, 15, 0);
  m.torso.rotation.set(0.28, 0, 0);
  m.pack.rotation.set(-0.12, 0, 0);
  m.head.rotation.set(-0.16, 0, 0);
  m.hat.rotation.set(-0.42, 0, 0);
  m.beard.rotation.set(-0.15, 0, 0);
  m.eyes.forEach(e => e.scale.set(1, 1, 1));
  m.armR.shoulder.rotation.set(-0.55, 0, -1.15);
  m.armR.elbow.rotation.set(-0.9, 0, 0);
  m.armL.shoulder.rotation.set(-0.25, 0, 0.25);
  m.armL.elbow.rotation.set(-0.9, 0, 0);
}
/** Hangs the lantern from the right hand and lets it and the pack charms swing. */
function hang(m, swing) {
  m.root.updateMatrixWorld(true);
  m.lantern.position.copy(m.root.worldToLocal(m.armR.elbow.localToWorld(new THREE.Vector3(0, -8.5, 0))));
  m.lantern.rotation.set(Math.sin(swing) * 0.28, 0, Math.cos(swing) * 0.14);
  m.charms.forEach((c, i) => c.rotation.set(-0.15, 0, Math.sin(swing - i * 0.9) * 0.22));
}

const ROWS = {
  idle(m, w) {
    const s = Math.sin(w);
    m.hips.position.y = 15 + s * 0.8;
    m.torso.rotation.x += s * 0.03;
    m.head.rotation.x += Math.sin(w - 0.7) * 0.07;
    m.beard.rotation.x += Math.sin(w - 1.4) * 0.08;
    m.armR.elbow.rotation.x += Math.sin(w - 0.5) * 0.08;
    hang(m, w - 1.6);
  },
  talk(m, w) {
    const s = Math.sin(w);
    const offer = Math.max(0, Math.sin(w - .45));
    m.hips.position.y = 15 + 2.3 * offer;
    m.torso.rotation.set(.25 + .32 * offer, -.22 * offer + s * .14, .14 * offer);
    m.head.rotation.set(-0.15 + Math.sin(w * 3) * 0.12, -s * 0.12, s * 0.06);
    m.beard.rotation.x = -0.15 - Math.max(0, Math.sin(w * 3)) * 0.35;
    m.armL.shoulder.rotation.set(-.8 - .83 * offer + Math.sin(w * 2) * .16, 0, .43 + .58 * offer);
    m.armL.elbow.rotation.x = -0.85 + Math.sin(w * 2 - 1) * 0.45;
    hang(m, w - 1.6);
  },
  happy(m, w) {
    const hop = Math.abs(Math.sin(w));
    m.hips.position.y = 14 + hop * 1.2;
    m.torso.rotation.set(0.12 - hop * 0.08, 0, Math.sin(w) * 0.1);
    m.head.rotation.x = -0.3 - hop * 0.1;
    m.hat.rotation.z = Math.sin(w - 0.8) * 0.14;
    m.beard.rotation.x = -0.25 - hop * 0.15;
    m.eyes.forEach(e => e.scale.set(1.3, 0.5, 1));
    m.armL.shoulder.rotation.set(-2.5, 0, 0.55 + Math.sin(w * 2) * 0.2);
    m.armL.elbow.rotation.x = -0.4 - hop * 0.3;
    m.lift = hop * 3;
    hang(m, w * 2 - 1.2);
  },
};

export default {
  id: 'shopkeeper',
  cell: [64, 64],
  foot: [32, 52],
  rows: Object.keys(ROWS),
  build,
  // All rows loop in game; only idle gets t in [0,1) from the renderer.
  pose(m, row, t) {
    stance(m);
    ROWS[row](m, (row === 'idle' ? t : t * 11 / 12) * TAU);
  },
};
