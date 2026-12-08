// Warden: drowned gaoler, barnacled slate plate, door tower shield, iron club.
import { THREE, TAU, ball, box, ease, group, mesh, ring, span, tube } from '../core.js';

const IRON = ['#171b24', '#2a3140', '#444e60', '#69768a'];
// Barnacles sit close to the plate's value so they read as texture, not speckle noise.
const BARNACLE = ['#2f3540', '#4f5866', '#727a84', '#8f948f'];

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 24, 0);
  mesh(hips, tube(10, 11, 8), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc']);
  mesh(hips, tube(11, 11, 3), 'rust', 0, 4, 0);
  const chains = [-7, 3].map(x => {
    const c = group(hips, x, 3, 11);
    for (let i = 0; i < 4; i++) mesh(c, ring(2, 0.9), 'steel', 0, -2 - i * 3, 0).rotation.y = i % 2 ? 1.3 : 0;
    return c;
  });

  const torso = group(hips, 0, 4, 0);
  mesh(torso, tube(15, 10, 22), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc'], 0, 11, 0).scale.z = 0.76;
  mesh(torso, box(4.5, 30, 2), 'rust', 0, 11, 10.4).rotation.z = 0.7;
  for (const [x, y, z, r] of [[-9, 17, 8, 2.4], [-6, 20, 8, 1.7], [8, 6, 8, 2], [4, 18, -10, 3], [-7, 9, -9, 2.2]]) mesh(torso, ball(r), BARNACLE, x, y, z);

  const head = group(torso, 0, 25, 2);
  mesh(head, tube(8.6, 9.4, 9), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc']);
  mesh(head, ball(8.6), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc'], 0, 4.5, 0).scale.y = 0.85;
  mesh(head, box(2, 4, 19), IRON, 0, 10.5, 0);
  mesh(head, box(15, 5.6, 3), 'dark', 0, 1.5, 8);
  const visor = mesh(head, box(12, 2.6, 1), 'green', 0, 1.5, 9.8);
  mesh(head, ball(2.2), BARNACLE, 6, 8, 4);

  const arm = side => {
    const shoulder = group(torso, side * 16, 18, 0);
    mesh(shoulder, ball(8.4), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc'], side, 1, 0).scale.set(1, 0.85, 1.1);
    mesh(shoulder, tube(8, 9, 2.4), IRON, side, -2.6, 0);
    mesh(shoulder, ball(2), BARNACLE, side * 4, 6, 3);
    mesh(shoulder, tube(4, 3.6, 12), IRON, 0, -6, 0);
    const elbow = group(shoulder, 0, -11, 0);
    mesh(elbow, tube(5.6, 4.4, 10), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc'], 0, -4.5, 0);
    mesh(elbow, box(7, 6.4, 7), IRON, 0, -11, 0.5);
    return { shoulder, elbow };
  };
  const armR = arm(-1), armL = arm(1);
  const club = group(armR.elbow, 0, -11, 2);
  mesh(club, tube(1.6, 1.6, 12), 'rust', 0, 0, 4).rotation.x = Math.PI / 2;
  mesh(club, tube(4.2, 3, 11), IRON, 0, 0, 14).rotation.x = Math.PI / 2;
  mesh(club, tube(4.8, 4.8, 2), 'steel', 0, 0, 16).rotation.x = Math.PI / 2;

  const leg = side => {
    const hip = group(hips, side * 7, -2, 0);
    mesh(hip, tube(5.4, 4.6, 12), IRON, 0, -5, 0);
    const knee = group(hip, 0, -11, 0);
    mesh(knee, ball(4.6), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc'], 0, 0, 1.5);
    mesh(knee, tube(5, 6, 10), ['#2c3444', '#505c74', '#7c8ca4', '#bccadc'], 0, -5, 0);
    mesh(knee, box(10, 5.6, 13), IRON, 0, -10.5, 1.8);
    return { hip, knee };
  };
  const legR = leg(-1), legL = leg(1);

  const shield = group(torso);
  mesh(shield, box(23, 38, 3.6), 'wood');
  for (const x of [-4, 4.5]) mesh(shield, box(0.9, 38, 0.6), 'dark', x, 0, 2);
  for (const y of [13, -13]) {
    mesh(shield, box(25, 4, 5), 'steel', 0, y, 0);
    for (const x of [-9, 0, 9]) mesh(shield, ball(1.3), 'bone', x, y, 2.8);
  }
  mesh(shield, box(1.2, 14, 0.8), 'dark', 7, 5, 2.2).rotation.z = 0.35;
  mesh(shield, ring(4.6, 1.5), 'brass', -1, -1, 3.4);
  return { root, hips, torso, head, visor, chains, armR, armL, legR, legL, club, shield };
}

// sx..sz shield position in torso space, srx/sry shield tilt, a/e right shoulder/elbow, b/f left.
const REST = {
  hy: 24, lean: 0.16, twist: 0, nod: -0.06, sx: 8, sy: 3, sz: 21, srx: 0, sry: -0.2,
  a: -0.15, az: 0.2, e: -0.5, b: -0.7, bz: 0.05, f: -0.8, hipR: -0.2, hipL: -0.2, knee: 0.35, club: 0.35, sq: 0, eye: 1,
  hz: 0, roll: 0,
};
const DROOP = { ...REST, hy: 21, lean: 0.44, twist: -0.28, roll: 0.25, nod: 0.47, sx: 17, sy: -3, sz: 17, sry: 0.18, a: 0, e: -0.25, hipR: -0.42, hipL: -0.18, knee: 0.6, club: 0.55 };
const WARN = {
  ...REST, hy: 23, lean: -0.38, nod: 0.05, sx: 0, sy: 36, sz: -2, srx: -0.75, sry: 0,
  a: -2.85, az: 0.15, e: -0.25, b: -2.85, bz: -0.15, f: -0.25, hipR: -0.45, hipL: 0.15, knee: 0.4, club: -0.6, eye: 1.9,
};
const STRIKE = {
  ...REST, hy: 18, lean: 0.62, nod: -0.4, sx: 0, sy: 1, sz: 33, srx: -0.55, sry: 0,
  a: -1.05, az: 0.1, e: -0.15, b: -1.05, bz: -0.1, f: -0.15, hipR: 0.35, hipL: -0.9, knee: 0.9, club: 0.2, sq: 0.06,
};
const CROUCH = { ...REST, hy: 18, lean: 0.4, nod: -0.2, sy: 1, hipR: -0.75, hipL: -0.75, knee: 1.35, e: -0.9, sq: 0.08 };
const AIR = { ...REST, lean: 0.05, sy: 14, a: -0.9, az: 0.7, e: -0.7, b: -1.3, hipR: -0.7, hipL: -0.2, knee: 0.9, sq: -0.07 };
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(key => [key, a[key] + (b[key] - a[key]) * k]));

function apply(m, p) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1 + p.sq * 0.6, 1 - p.sq, 1 + p.sq * 0.6);
  m.hips.position.set(0, p.hy, p.hz);
  m.torso.rotation.set(p.lean, p.twist, p.roll);
  m.head.rotation.set(p.nod, 0, 0);
  m.visor.visible = p.eye > 0.1;
  m.visor.scale.set(1, Math.max(0.1, p.eye), p.eye > 1.4 ? 1.5 : 1);
  m.shield.position.set(p.sx, p.sy, p.sz);
  m.shield.rotation.set(p.srx, p.sry, 0);
  m.armR.shoulder.rotation.set(p.a, 0, -p.az);
  m.armR.elbow.rotation.set(p.e, 0, 0);
  m.armL.shoulder.rotation.set(p.b, 0, p.bz);
  m.armL.elbow.rotation.set(p.f, 0, 0);
  for (const [l, h, s] of [[m.legR, p.hipR, -1], [m.legL, p.hipL, 1]]) {
    l.hip.rotation.set(h, s * 0.15, s * 0.1);
    l.knee.rotation.set(p.knee, 0, 0);
  }
  m.club.rotation.set(p.club, 0, 0);
  m.chains.forEach(c => c.rotation.set(-p.lean, 0, 0));
  m.grounded = [m.legR.knee, m.legL.knee];
}
const swing = (m, x, z = 0) => m.chains.forEach((c, i) => { c.rotation.x += Math.sin(x - i) * 0.3; c.rotation.z = z; });


const DOOR_LOAD={...REST,hy:20,lean:-.16,twist:.46,roll:.12,nod:.07,sx:25,sy:15,sz:11,srx:-.12,sry:.64,
  a:-.55,az:.64,e:-.8,b:-1.3,bz:.72,f:-.69,hipR:.19,hipL:-.47,knee:.62,eye:1.6};
const DOOR_HIT={...REST,hy:22,lean:.32,twist:-.26,roll:-.13,nod:-.11,sx:-6,sy:10,sz:26,srx:-.22,sry:.21,
  a:-.66,az:1.06,e:-.5,b:-1.1,bz:-.36,f:-.3,hipR:-.38,hipL:.16,knee:.58,eye:1.55};
const DOOR_SPENT={...DROOP,hy:21,twist:-.45,roll:-.12,sx:-9,sy:0,sz:18,srx:.21,sry:-.75,eye:1.2};

// Vault the planted door, stomp its rim flat, then hook it back into guard.
const VAULT_SET={...REST,hy:22,lean:-.08,twist:-.36,roll:.18,nod:.08,sx:2,sy:-6,sz:22,sry:.04,a:-2.23,az:-.45,e:-.62,b:-.98,bz:-.36,f:-.74,hipR:-.95,hipL:.12,knee:.64,eye:1.8};
const VAULT_STAMP={...REST,hy:17,lean:.42,twist:.27,roll:-.22,nod:-.18,sx:4,sy:-7,sz:23,srx:1.2,sry:.08,a:-1.36,az:.36,e:-.18,b:-.66,bz:.78,f:-.40,hipR:-.38,hipL:-.23,knee:1.09,eye:2.2};
const VAULT_HOOK={...DROOP,hy:20,lean:.12,twist:.05,sx:3,sy:-5,sz:20,srx:.81,sry:.11,hipR:-.41,hipL:-.25,knee:.88};
const ROWS = {
  idle(m, t) {
    const s = Math.sin(t * TAU);
    apply(m, { ...REST, hy: 24 + s * 0.4, lean: 0.16 + s * 0.035, nod: -0.06 - Math.sin(t * TAU - 0.7) * 0.07, sy: 3 + Math.sin(t * TAU - 1) * 1.2, a: -0.15 - Math.sin(t * TAU - 0.9) * 0.08 });
    swing(m, t * TAU - 1.6);
  },
  walk(m, t) {
    const p = t * TAU, s = Math.sin(p), thud = Math.abs(Math.cos(p));
    apply(m, { ...REST, hy: 24 - thud * 1.6, lean: 0.24 + thud * 0.06, twist: s * 0.14, sx: 8 + Math.sin(p - 1) * 1.5, sy: 3 - Math.abs(Math.cos(p - 0.7)) * 2.5, a: s * 0.5, b: -0.7 - s * 0.08 });
    for (const [l, q] of [[m.legL, p], [m.legR, p + Math.PI]]) {
      l.hip.rotation.x = -0.15 - Math.sin(q) * 0.65;
      l.knee.rotation.x = 0.2 + Math.max(0, Math.cos(q)) * 1.1;
    }
    m.torso.rotation.z = Math.cos(p) * 0.09;
    swing(m, p * 2 - 2);
  },
  telegraph(m, t) {
    const k = ease(t / 0.75), p = mix(REST, WARN, k);
    const load = Math.sin(k * Math.PI);
    p.sz += load * 12;
    p.sy += load * 4 + span(t, 0.75, 1) * 1.5 * Math.sin(t * 40);
    // Legs counter-rotate so the feet stay planted while the hips sit back.
    p.hz -= load * 3;
    p.hipR -= load * 0.14;
    p.hipL -= load * 0.14;
    apply(m, p);
    swing(m, k * 3);
  },
  active(m, t) {
    const k = span(t, 0.05, 0.35) * 1.12 - span(t, 0.35, 0.7) * 0.12, p = mix(WARN, STRIKE, k);
    p.sz += Math.sin(Math.min(1, k) * Math.PI) * 10;
    // Transient impact accent: zero at both ends, so WARN and STRIKE are untouched.
    const hit = span(t, 0.05, 0.35) - span(t, 0.35, 0.7);
    p.twist -= hit * 0.22;
    p.roll -= hit * 0.10;
    p.hipL -= hit * 0.07;
    p.hipR += hit * 0.07;
    p.sx += hit * 3;
    p.sz -= hit * 6;
    p.sy += hit * 2;
    p.sry -= hit * 0.18;
    p.eye = 1.9;
    apply(m, p);
    swing(m, t * 9);
  },
  recover(m, t) {
    const p = mix(mix(STRIKE, DROOP, span(t, 0.15, 0.55)), REST, span(t, 0.65, 0.95));
    p.eye = 1.9 - span(t, 0, 0.5) * 0.9;
    apply(m, p);
    swing(m, t * 9, Math.sin(t * 12) * 0.2 * (1 - t));
  },
  death(m, t) {
    const stagger = span(t, 0, 0.2) * (1 - span(t, 0.25, 0.45)), knees = span(t, 0.25, 0.55), fall = span(t, 0.55, 0.85);
    const p = mix(REST, CROUCH, knees);
    p.lean = 0.16 - stagger * 0.5 + knees * 0.15;
    p.nod = -stagger * 0.4 + fall * 0.4;
    p.sq = 0;
    p.eye = 1 - span(t, 0.6, 0.9);
    p.a = -0.15 - stagger * 0.8 - fall;
    p.b = -0.7 - fall * 0.6;
    apply(m, p);
    // Body topples onto its side; the door slips free and lands flat beside it.
    m.root.rotation.z = fall * 1.45;
    m.root.position.x = fall * 22;
    m.root.updateMatrixWorld(true);
    m.shield.position.lerp(m.torso.worldToLocal(new THREE.Vector3(-8 * fall, 3, 24)), fall);
    const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0.5));
    m.shield.quaternion.slerp(m.torso.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(flat), fall);
    m.grounded = null;
  },
  hop(m, t) {
    const crouch = span(t, 0, 0.3), up = span(t, 0.3, 0.5), tuck = span(t, 0.55, 0.8);
    apply(m, mix(mix(mix(REST, CROUCH, crouch), AIR, up), { ...AIR, sq: 0, knee: 1.3, hipL: -0.8 }, tuck));
    m.lift = Math.sin(span(t, 0.3, 1) * Math.PI * 0.75) * 14;
    swing(m, t * 6);
  },
  land(m, t) {
    const deep = { ...CROUCH, hy: 16, sy: -4, nod: 0.25, sq: 0.18, knee: 1.5, hipR: -0.85, hipL: -0.85 };
    apply(m, mix(mix(mix(AIR, deep, span(t, 0, 0.25)), { ...REST, lean: 0, sy: 7, sq: -0.06, knee: 0.15 }, span(t, 0.4, 0.7)), REST, span(t, 0.7, 1)));
    swing(m, t * 10, Math.sin(t * 14) * 0.25 * (1 - t));
  },
  telegraphAlt(m,t) {
    const k=span(t,0,.74), p=mix(REST,DOOR_LOAD,k);
    apply(m,p); swing(m,t*6,-.1*k);
  },
  activeAlt(m,t) {
    const p=mix(mix(DOOR_LOAD,DOOR_HIT,span(t,0,.26)),DOOR_SPENT,span(t,.30,1));
    apply(m,p); swing(m,t*9,.22*Math.sin(t*Math.PI));
  },
  telegraphAlt2(m,t) { apply(m,mix(REST,VAULT_SET,span(t,.03,.76))); swing(m,t*3); },
  activeAlt2(m,t) {
    apply(m,mix(mix(VAULT_SET,VAULT_STAMP,span(t,.02,.27)),VAULT_HOOK,span(t,.35,.93)));
    swing(m,3+t*7,.17*Math.sin(t*Math.PI));
  },
  recoverAlt2(m,t) { apply(m,mix(VAULT_HOOK,REST,span(t,.08,.93))); swing(m,10+t*9); },
  recoverAlt(m,t) {
    const p=mix(DOOR_SPENT,REST,span(t,.13,.97));
    apply(m,p); swing(m,t*7,.19*(1-t));
  },
};

export default {
  id: 'warden',
  cell: [96, 96],
  foot: [48, 74],
  // Plate, barnacles and chain overlap everywhere; only big depth steps get an interior line.
  crease: 18,
  rows: [...Object.keys(ROWS).filter(row => !row.endsWith('Alt2')), 'telegraphAlt2', 'activeAlt2', 'recoverAlt2'],
  build,
  pose: (m, row, t) => ROWS[row](m, t),
};
