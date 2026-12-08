// Reference actor: the player. Faces +Z, left side +X, units are logical game pixels (about 52 tall on screen).
import { THREE, TAU, ball, box, cone, ease, group, lerp, mesh, span, tube } from '../core.js';

function build() {
  const root = new THREE.Group();
  const hips = group(root, 0, 22, 0);
  mesh(hips, tube(7, 6.4, 6), 'cloth');
  mesh(hips, tube(7.8, 7.8, 3), 'leather', 0, 2.5, 0);
  mesh(hips, box(3.6, 3.4, 2), 'brass', 0, 2.5, 7.4);
  mesh(hips, box(4.6, 5.4, 4), 'leather', 7, 0, 3.5);
  mesh(hips, box(4, 4.6, 3.4), 'leather', -7, 0, 2.5);
  const flap = group(hips, 0, 1, 6.6);
  mesh(flap, box(5.8, 11, 1.2), 'teal', 0, -5.5, 0);

  const torso = group(hips, 0, 3, 0);
  mesh(torso, tube(9, 7, 15), 'steel', 0, 7.5, 0).scale.z = 0.78;
  mesh(torso, box(3.2, 18, 1.6), 'leather', 0, 8, 6.6).rotation.z = 0.7;
  mesh(torso, box(2.8, 17, 1.4), 'leather', 0, 8, 6.4).rotation.z = -0.7;
  mesh(torso, tube(6.5, 9.4, 4), 'teal', 0, 14.5, 0).scale.z = 0.85;
  const bell = group(torso, 0, 12.5, 8.4);
  mesh(bell, tube(1.8, 3.4, 4.8), 'brass', 0, -2.6, 0);
  mesh(bell, ball(1.3), 'brass', 0, -5.4, 0);

  const head = group(torso, 0, 20.5, 0.5);
  mesh(head, ball(7.8), 'teal').scale.y = 1.05;
  mesh(head, cone(5.4, 9.5), 'teal', 0, 5, -3.8).rotation.x = -0.85;
  mesh(head, ball(5.8), 'dark', 0, -1, 4.2).scale.set(1, 1.05, 0.85);
  mesh(head, box(2.6, 2.4, 1), 'cyan', -2.5, -0.4, 9.3);
  mesh(head, box(2.6, 2.4, 1), 'cyan', 2.5, -0.4, 9.3);

  const arm = side => {
    const shoulder = group(torso, side * 10.5, 12.5, 0);
    if (side < 0) {
      mesh(shoulder, ball(6.6), 'steel', side * 0.6, 1, 0).scale.set(1, 0.82, 1.05);
      mesh(shoulder, tube(5.8, 6.8, 2), 'steel', side * 0.6, -2.2, 0);
    } else mesh(shoulder, ball(3.8), 'leather');
    mesh(shoulder, tube(3, 2.7, 9), 'teal', 0, -4.5, 0);
    const elbow = group(shoulder, 0, -9, 0);
    mesh(elbow, tube(4, 3.1, 8), side < 0 ? 'steel' : 'leather', 0, -3.8, 0);
    mesh(elbow, box(5.4, 5, 5.4), side < 0 ? 'steel' : 'leather', 0, -9.6, 0.4);
    return { shoulder, elbow };
  };
  const leg = side => {
    const hip = group(hips, side * 4.6, -1, 0);
    mesh(hip, tube(4, 3.3, 11), 'cloth', 0, -5, 0);
    const knee = group(hip, 0, -10.5, 0);
    mesh(knee, tube(3.5, 3.9, 9), 'leather', 0, -4.5, 0);
    mesh(knee, tube(4.5, 4.5, 2.4), 'leather', 0, -1.2, 0);
    mesh(knee, box(6.8, 4.4, 10), 'leather', 0, -10, 1.4);
    mesh(knee, box(7, 2.6, 2.6), 'steel', 0, -10.6, 5.6);
    return { hip, knee };
  };
  const armR = arm(-1), armL = arm(1), legR = leg(-1), legL = leg(1);

  const cloak = [];
  let parent = group(torso, 0, 14.5, -6.5);
  const widths = [16, 22, 26, 28, 24];
  for (let i = 0; i < 4; i++) {
    const seg = group(parent, 0, i ? -8.4 : 0, 0);
    const g = new THREE.BufferGeometry();
    const a = widths[i] / 2, b = widths[i + 1] / 2, curve = 3, last = i === 3;
    // Torn hem on the last panel.
    const pts = [[-a, 0, curve], [0, 0, 0], [a, 0, curve], [-b, last ? -11 : -8.8, curve], [-b / 2, last ? -5 : -8.8, 1.5], [0, last ? -9.5 : -8.8, 0], [b / 2, last ? -4 : -8.8, 1.5], [b, last ? -10 : -8.8, curve]];
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3));
    g.setIndex([0, 3, 4, 0, 4, 1, 1, 4, 5, 1, 5, 6, 1, 6, 2, 2, 6, 7]);
    g.computeVertexNormals();
    mesh(seg, g, 'teal');
    cloak.push(seg);
    parent = seg;
  }
  return { root, hips, torso, head, bell, flap, armR, armL, legR, legL, cloak };
}

function stance(m) {
  m.root.rotation.set(0, 0, 0);
  m.root.scale.set(1, 1, 1);
  m.hips.position.set(0, 22, 0);
  m.hips.rotation.set(0, 0, 0);
  m.torso.position.y = 3;
  m.torso.rotation.set(0.14, 0, 0);
  m.head.rotation.set(-0.1, 0, 0);
  m.bell.rotation.set(0, 0, 0);
  m.flap.rotation.set(0, 0, 0);
  for (const [a, s] of [[m.armR, -1], [m.armL, 1]]) {
    a.shoulder.rotation.set(-0.15, 0, s * 0.28);
    a.elbow.rotation.set(-0.75, 0, 0);
  }
  for (const [l, s] of [[m.legR, -1], [m.legL, 1]]) {
    l.hip.rotation.set(-0.28, s * 0.2, s * 0.17);
    l.knee.rotation.set(0.5, 0, 0);
  }
  m.cloak.forEach((c, i) => c.rotation.set(i ? 0.05 : 0.2, 0, 0));
  m.grounded = [m.legR.knee, m.legL.knee];
}

const arms = (m, x, z, elbow) => { for (const [a, s] of [[m.armR, -1], [m.armL, 1]]) { a.shoulder.rotation.set(x, 0, s * z); a.elbow.rotation.x = elbow; } };
const sway = (m, v) => m.cloak.forEach((c, i) => { c.rotation.x += v * (i ? 0.08 : 0.05); });
export function bracePike(m, distanceAlongShaft = 13) {
  const { shoulder, elbow } = m.armL, upper = 9, lower = 9.6;
  const glove = m.armR.elbow.localToWorld(new THREE.Vector3(0, -9.6, .4));
  const shaft = m.grip.clone().transformDirection(m.root.matrixWorld);
  const target = m.torso.worldToLocal(glove.addScaledVector(shaft, distanceAlongShaft));
  const toward = target.sub(shoulder.position);
  const distance = Math.min(upper + lower - .05, Math.max(2, toward.length()));
  toward.normalize();
  const bend = new THREE.Vector3(.8, -1, -.25);
  bend.addScaledVector(toward, -bend.dot(toward)).normalize();
  const along = (upper ** 2 - lower ** 2 + distance ** 2) / (2 * distance);
  const upperVector = toward.clone().multiplyScalar(along).addScaledVector(bend, Math.sqrt(upper ** 2 - along ** 2));
  const lowerVector = toward.clone().multiplyScalar(distance).sub(upperVector);
  const down = new THREE.Vector3(0, -1, 0);
  shoulder.quaternion.setFromUnitVectors(down, upperVector.normalize());
  elbow.quaternion.setFromUnitVectors(down, lowerVector.normalize().applyQuaternion(shoulder.quaternion.clone().invert()));
}
const WEAPONS = {
  // Echo horn: raise to the face, swell, blast and rock back.
  fire_echo(m, t) {
    const up = span(t, 0, 0.25), blast = span(t, 0.25, 0.4) * (1 - span(t, 0.5, 1));
    arms(m, lerp(-0.15, -1.2, up), lerp(0.28, -0.35, up), lerp(-0.75, -1.5, up));
    m.torso.rotation.x = 0.14 + up * 0.1 - blast * 0.45; m.head.rotation.x = -0.1 - blast * 0.3;
    m.legR.hip.rotation.x += blast * 0.35; sway(m, blast); m.bell.rotation.x = Math.sin(t * 22) * blast * 0.6;
  },
  // Blowpipe: hands at the mouth, lean in, sharp puff.
  fire_reed(m, t) {
    const puff = Math.sin(Math.PI * Math.min(1, t * 2));
    arms(m, -1.55, -0.3, -1.35); m.torso.rotation.x = 0.3 - puff * 0.12; m.head.rotation.x = -0.25 + puff * 0.2;
    m.hips.position.y = 21; sway(m, puff * 0.4);
  },
  // Fan: coil to one side, then sweep right across the body.
  fire_fan(m, t) {
    const coil = span(t, 0, 0.2) * (1 - span(t, 0.2, 0.4)), sweep = span(t, 0.2, 0.45), back = span(t, 0.65, 1);
    const twist = (-coil + sweep - back) * 0.4;
    m.torso.rotation.y = twist; m.head.rotation.y = -twist * 0.5; m.hips.rotation.y = twist * 0.35;
    m.armR.shoulder.rotation.set(-1.3, 0, -1.1 + (sweep - back) * 1.5); m.armR.elbow.rotation.x = -0.2;
    m.armL.shoulder.rotation.set(0.4, 0, 0.9); m.legL.hip.rotation.x -= sweep * (1 - back) * 0.5; sway(m, (sweep - back) * 1.4);
  },
  // Lance: draw back, lunge long, pull home.
  fire_lance(m, t) {
    const draw = span(t, 0, 0.25) * (1 - span(t, 0.25, 0.4)), lunge = span(t, 0.25, 0.42) * (1 - span(t, 0.6, 1));
    m.torso.rotation.set(0.14 - draw * 0.25 + lunge * 0.55, (lunge - draw) * 0.4, 0);
    m.armR.shoulder.rotation.set(draw * 0.9 - lunge * 1.6, 0, -0.2); m.armR.elbow.rotation.x = -1.6 * draw - 0.1;
    m.armL.shoulder.rotation.set(-0.8 * lunge + 0.5 * draw, 0, 0.6);
    m.hips.position.y = 22 - lunge * 5; m.legL.hip.rotation.x = -0.28 - lunge * 0.9; m.legL.knee.rotation.x = 0.5 + lunge * 0.5;
    m.legR.hip.rotation.x = -0.28 + lunge * 0.95; sway(m, lunge * 0.8);
  },
  // Mortar: drop to a knee, heavy kick, climb back up.
  fire_mortar(m, t) {
    const kneel = span(t, 0, 0.2) * (1 - span(t, 0.7, 1)), kick = span(t, 0.25, 0.38) * (1 - span(t, 0.38, 0.8));
    m.hips.position.y = 22 - kneel * 8;
    m.legL.hip.rotation.x = -0.28 - kneel * 1.2; m.legL.knee.rotation.x = 0.5 + kneel;
    m.legR.hip.rotation.x = -0.28 + kneel * 0.35; m.legR.knee.rotation.x = 0.5 + kneel * 1.3;
    arms(m, -0.75 - kick * 0.8, 0.05, -0.85 - kick * 0.4);
    m.torso.rotation.x = 0.14 + kneel * 0.2 - kick * 0.7; m.head.rotation.x = -0.1 - kick * 0.4; sway(m, kick * 1.2);
  },
  // Chakram: wind across the body, whip it out, follow through.
  fire_chakram(m, t) {
    const wind = span(t, 0, 0.3) * (1 - span(t, 0.3, 0.42)), whip = span(t, 0.3, 0.46), back = span(t, 0.7, 1);
    const out = whip - back;
    m.torso.rotation.set(0.14 + out * 0.25, (out - wind) * 0.4, 0); m.head.rotation.y = wind * 0.6 - out * 0.4;
    m.armR.shoulder.rotation.set(-1.1 * wind - 1.5 * out, 0, 0.9 * wind - 0.7 * out); m.armR.elbow.rotation.x = -1.7 * wind - 0.15;
    m.armL.shoulder.rotation.set(out * 0.8, 0, 0.28 + wind * 0.5); m.legL.hip.rotation.x = -0.28 - out * 0.55; sway(m, out * 1.3);
  },
};

const ATTACKS = {
  attack_echo(m, t) {
    const release = 8 / 11, turn = span(t, 0, release), settle = span(t, release, 1);
    const load = Math.sin(Math.PI * turn), extension = span(t, 0, .23) * (1 - settle);
    m.root.rotation.y = TAU * turn;
    m.hips.position.y -= 3 * load;
    m.torso.rotation.set(.14 + .22 * extension, -.48 * load, -.27 * load);
    m.head.rotation.y = .42 * load;
    m.armR.shoulder.rotation.set(lerp(-.15, -1.48, extension), 0, -.28 - .95 * load);
    m.armR.elbow.rotation.x = lerp(-.75, -.16, extension);
    m.armL.shoulder.rotation.set(.48 * load, 0, .28 + .8 * load);
    // Keep the pivot boot in place while the other leg swings around it.
    const boot = m.legR.knee.localToWorld(new THREE.Vector3(0, -10, 1.4));
    m.root.position.x -= boot.x + 4.6;
    m.root.position.z -= boot.z;
    m.legL.hip.rotation.x -= .8 * load;
    m.legL.knee.rotation.x += .95 * load;
    m.cloak.forEach((panel, i) => {
      const drag = span(t, (i + 1) * .04, .38) * (1 - span(t, release + i * .045, 1));
      panel.rotation.set(.17 + .66 * drag, -.58 * drag, -.23 * drag);
    });
    m.grip.set(-.98 * load, -.10, 1 - .7 * load);
  },
  attack_reed(m, t) {
    const release = 6 / 11, up = span(t, 0, .23), puff = span(t, .4, release) * (1 - span(t, release, .78));
    arms(m, lerp(-.15, -.95, up), lerp(.28, -.48, up), lerp(-.75, -1.53, up));
    const brace = up * (1 - span(t, .72, 1));
    const plant = span(t, .34, release) * (1 - span(t, release, .88));
    m.hips.position.y -= 2.2 * brace + 1.1 * plant;
    m.legL.hip.rotation.x -= .35 * brace + .2 * plant;
    m.legL.knee.rotation.x += .31 * brace;
    m.legR.hip.rotation.x += .18 * plant;
    m.torso.position.y += 2.8 * up * (1 - puff);
    m.torso.rotation.x += .22 * puff + .12 * plant;
    m.head.rotation.x -= .12 * up - .25 * puff;
    sway(m, 1.4 * puff);
    m.grip.set(0, -.025, 1);
  },
  attack_fan(m, t) {
    const release = 6 / 11, coil = span(t, 0, .28) * (1 - span(t, .28, release));
    const rake = span(t, .29, release) * (1 - span(t, .64, 1));
    m.torso.rotation.set(.14 + .25 * rake, .72 * coil - .66 * rake, -.27 * rake);
    m.head.rotation.y = -.4 * coil + .4 * rake;
    m.armR.shoulder.rotation.set(-.15 - .35 * coil - 1.15 * rake, 0, -.28 + .85 * coil - .92 * rake);
    m.armR.elbow.rotation.x = -.75 - .65 * coil + .58 * rake;
    m.armL.shoulder.rotation.z += .64 * rake;
    m.legL.hip.rotation.x -= .48 * rake;
    sway(m, 2.4 * rake);
    m.grip.set(.95 * coil - 1.18 * rake, -.12, 1);
  },
  attack_lance(m, t) {
    const release = 7 / 11, draw = span(t, 0, .43) * (1 - span(t, .45, release));
    const thrust = span(t, .45, release) * (1 - span(t, .71, 1));
    m.hips.position.y -= 4 * thrust + 1.6 * draw;
    m.torso.rotation.set(.14 - .27 * draw + .53 * thrust, -.5 * draw + .36 * thrust, 0);
    m.armR.shoulder.rotation.set(-.15 + .86 * draw - 1.24 * thrust, 0, -.28);
    m.armR.elbow.rotation.x = -.75 - 1.03 * draw + .67 * thrust;
    m.legL.hip.rotation.x -= .95 * thrust;
    m.legL.knee.rotation.x += .55 * thrust;
    m.legR.hip.rotation.x += .82 * thrust;
    m.grip.set(-.23 * draw, .10 * draw - .08 * thrust, 1);
    bracePike(m);
  },
  attack_mortar(m, t) {
    const release = 7 / 11, scoop = span(t, 0, .25) * (1 - span(t, .3, .53));
    const lift = span(t, .24, .49) * (1 - span(t, .55, .86));
    const cast = span(t, .48, release) * (1 - span(t, .69, 1));
    m.hips.position.y += -7 * scoop + 1.6 * lift - 3 * cast;
    m.torso.rotation.x += .55 * scoop - .33 * lift + .64 * cast;
    arms(m, -.15 - .12 * scoop - 2.05 * lift - .7 * cast, .28 - .6 * lift - .58 * scoop, -.75 - .55 * scoop - .28 * lift + .55 * cast);
    m.legL.hip.rotation.x -= .5 * scoop + .78 * cast;
    m.legL.knee.rotation.x += 1.1 * scoop + .65 * cast;
    m.legR.hip.rotation.x += .32 * cast;
    sway(m, 1.6 * cast);
    m.grip.set(0, .12, 1);
  },
  attack_chakram(m, t) {
    const release = 6 / 11, cross = span(t, 0, .26) * (1 - span(t, .27, release));
    const whip = span(t, .28, release) * (1 - span(t, .66, 1));
    m.torso.rotation.set(.14 + .28 * whip, .78 * cross - .73 * whip, -.28 * whip);
    m.head.rotation.y = -.48 * cross + .46 * whip;
    m.armR.shoulder.rotation.set(-.15 - .94 * cross - 1.4 * whip, 0, -.28 + .88 * cross - 1.0 * whip);
    m.armR.elbow.rotation.x = -.75 - .95 * cross + .7 * whip;
    m.armL.shoulder.rotation.z += .67 * whip;
    m.legL.hip.rotation.x -= .56 * whip;
    sway(m, 2 * whip);
    m.grip.set(.9 * cross - .8 * whip, .18 * cross, 1);
  },
  catch_chakram(m, t) {
    const reach = 1 - span(t, .21, 1), recoil = Math.sin(Math.PI * span(t, 0, .55));
    m.armR.shoulder.rotation.set(-.15 - 1.43 * reach + .37 * recoil, 0, -.28 - .60 * reach);
    m.armR.elbow.rotation.x = -.75 + .55 * reach - .74 * recoil;
    m.torso.rotation.y += .30 * reach + .35 * recoil;
    m.legL.hip.rotation.x -= .36 * reach;
    m.grip.set(-.7 * reach, .16 * reach, 1);
  },
};

const POSES = {
  ...WEAPONS,
  ...ATTACKS,
  idle(m, t) {
    const s = Math.sin(t * TAU);
    m.torso.position.y = 3 + s * 0.8;
    m.torso.rotation.x += s * 0.02;
    m.head.rotation.x -= Math.sin(t * TAU - 0.6) * 0.04;
    for (const a of [m.armR, m.armL]) a.elbow.rotation.x -= Math.sin(t * TAU - 0.9) * 0.1;
    m.bell.rotation.x = Math.sin(t * TAU - 1.2) * 0.14;
    m.cloak.forEach((c, i) => { c.rotation.x += Math.sin(t * TAU - i * 0.8) * 0.08; });
  },
  walk(m, t) {
    const p = t * TAU;
    m.torso.rotation.set(0.38 + Math.cos(p * 2) * 0.04, Math.sin(p) * 0.18, 0);
    m.hips.rotation.y = -Math.sin(p) * 0.12;
    m.head.rotation.x = -0.28;
    for (const [leg, arm, phase, s] of [[m.legL, m.armL, 0, 1], [m.legR, m.armR, Math.PI, -1]]) {
      const q = p + phase;
      leg.hip.rotation.set(-0.15 - Math.sin(q) * 0.85, 0, s * 0.05);
      leg.knee.rotation.x = 0.25 + Math.max(0, Math.cos(q)) * 1.35;
      arm.shoulder.rotation.set(Math.sin(q) * 0.75, 0, s * 0.25);
      arm.elbow.rotation.x = -1.25 - Math.sin(q) * 0.25;
    }
    m.bell.rotation.x = -0.35 + Math.sin(p * 2 - 1) * 0.3;
    m.flap.rotation.x = -0.4 + Math.sin(p * 2) * 0.2;
    m.cloak.forEach((c, i) => { c.rotation.x = (i ? 0.05 : 0.3) + Math.sin(p * 2 - i * 0.6) * 0.07; });
    m.lift = Math.max(0, -Math.cos(p * 2)) * 1.8;
  },
  sprint(m, t) {
    // Contact → deep load → toe drive → heel recovery → knee lead. Each side runs half a cycle apart.
    const hip = [-1.00,-.68,-.31,.18,.72,.98,.76,.41,-.10,-.77,-1.17,-1.12];
    const knee = [.28,.62,.62,.34,.18,.30,1.29,1.92,1.82,1.48,.80,.39];
    const armSwing = [.94,.71,.39,-.18,-.70,-1.04,-1.12,-.81,-.31,.30,.72,1.01];
    const h=t*12, i=Math.floor(h)%12, j=(i+1)%12, alpha=h-Math.floor(h);
    const sample=(values,offset=0)=>lerp(values[(i+offset)%12],values[(j+offset)%12],alpha);
    const p=t*TAU, beat=(t*2)%1;
    const load=Math.sin(span(beat,.015,.48)*Math.PI);
    const drive=Math.sin(span(beat,.46,1)*Math.PI);
    m.hips.position.set(.8*Math.sin(p),22-1.7*load,2);
    m.hips.rotation.set(.12,-.20*Math.sin(p+.5),-.09*Math.sin(p));
    m.torso.rotation.set(.61+.10*load-.08*drive,.34*Math.sin(p+.5),.12*Math.sin(p));
    m.head.rotation.set(-.43-.10*load,-.15*Math.sin(p+.5),-.06*Math.sin(p));
    for (const [leg,arm,offset,s] of [[m.legL,m.armL,0,1],[m.legR,m.armR,6,-1]]) {
      leg.hip.rotation.set(sample(hip,offset),s*.03,s*.12);
      leg.knee.rotation.x=sample(knee,offset);
      const counter=sample(armSwing,offset);
      arm.shoulder.rotation.set(counter-.16,s*.1,s*.25);
      arm.elbow.rotation.x=-1.23+counter*.34;
    }
    m.bell.rotation.x=-.58+.32*Math.sin(p*2-.75);
    m.flap.rotation.x=.4+.17*Math.sin(p*2-.65);
    m.cloak.forEach((c,k)=>c.rotation.set((k ? .17 : .78)+.13*Math.sin(2*p-k*.68),.1*Math.sin(p-k*.43),.07*Math.sin(p-k*.66)));
    m.lift=3.7*drive;
  },
  dodge(m, t) {
    const tuck = t < 0.25 ? ease(t / 0.25) : t > 0.75 ? ease((1 - t) / 0.25) : 1;
    m.hips.position.y = lerp(22, 13, tuck);
    m.torso.rotation.x = lerp(0.14, 1.0, tuck);
    m.head.rotation.x = lerp(-0.1, 0.45, tuck);
    for (const a of [m.armR, m.armL]) {
      a.shoulder.rotation.x = lerp(-0.15, -1.1, tuck);
      a.elbow.rotation.x = lerp(-0.75, -1.9, tuck);
    }
    m.legL.hip.rotation.x = lerp(-0.28, -1.2, tuck); m.legL.knee.rotation.x = lerp(0.5, 1.3, tuck);
    m.legR.hip.rotation.x = lerp(-0.28, 0.8, tuck); m.legR.knee.rotation.x = lerp(0.5, 0.5, tuck);
    m.cloak.forEach((c, i) => { c.rotation.x = lerp(i ? 0.05 : 0.2, i ? -0.55 : 0.35, tuck); });
    m.lift = Math.sin(t * Math.PI) * 3;
  },
  fire(m, t) {
    const raise = span(t, 0, 0.2), kick = span(t, 0.2, 0.35) * (1 - span(t, 0.35, 0.85));
    m.torso.rotation.x = lerp(0.14, 0.26, raise) - kick * 0.3;
    m.head.rotation.x = -0.12 - kick * 0.12;
    for (const [a, s] of [[m.armR, -1], [m.armL, 1]]) {
      a.shoulder.rotation.set(lerp(-0.15, -1.45, raise) - kick * 0.3, 0, s * lerp(0.28, -0.12, raise));
      a.elbow.rotation.x = lerp(-0.75, -0.12, raise) - kick * 0.45;
    }
    m.cloak.forEach((c, i) => { c.rotation.x += kick * (i ? 0.2 : -0.1); });
    m.bell.rotation.x = kick * 0.6;
  },
  hit(m, t) {
    const back = span(t, 0, 0.2) * (1 - span(t, 0.35, 0.75)), forward = span(t, 0.5, 0.75) * (1 - span(t, 0.75, 1));
    m.torso.rotation.x = 0.14 - back * 0.55 + forward * 0.2;
    m.head.rotation.x = -0.1 - back * 0.45;
    for (const [a, s] of [[m.armR, -1], [m.armL, 1]]) a.shoulder.rotation.set(-0.15 - back * 0.6, 0, s * (0.28 + back * 0.8));
    m.legL.hip.rotation.x = -0.28 - back * 0.6;
    m.cloak.forEach((c, i) => { c.rotation.x += back * (i ? -0.2 : -0.1) + forward * 0.2; });
  },
  death(m, t) {
    const jolt = span(t, 0, 0.18) * (1 - span(t, 0.18, 0.35)), knees = span(t, 0.2, 0.55), fall = span(t, 0.55, 0.85);
    m.torso.rotation.x = 0.14 - jolt * 0.5 + knees * 0.3 + fall * 0.95;
    m.head.rotation.x = -0.1 - jolt * 0.4 + knees * 0.45 - fall * 0.2;
    m.hips.position.y = lerp(22, 12, knees) - fall * 5;
    for (const l of [m.legR, m.legL]) {
      l.hip.rotation.x = lerp(-0.28, -0.25, knees) + fall * 0.9;
      l.knee.rotation.x = lerp(0.5, 1.9, knees) - fall * 0.3;
    }
    for (const [a, s] of [[m.armR, -1], [m.armL, 1]]) {
      a.shoulder.rotation.set(-0.15 - knees * 0.3 - fall * 1.2, 0, s * (0.28 + jolt));
      a.elbow.rotation.x = -0.75 + fall * 0.4;
    }
    m.cloak.forEach((c, i) => { c.rotation.x = (i ? 0.05 : 0.2) + Math.sin(span(t, 0.4, 1) * Math.PI) * (i ? 0.15 : 0.35); });
    m.grounded = null;
  },
};

export default {
  id: 'player',
  cell: [64, 64],
  foot: [32, 52],
  rows: ['idle', 'walk', 'dodge', 'fire', ...Object.keys(WEAPONS), 'hit', 'death', ...Object.keys(ATTACKS), 'sprint'],
  build,
  // Weapon hand (right glove), so the held weapon follows the pose.
  hand(m, out) { return m.armR.elbow.localToWorld(out.set(0, -9.6, 0.4)); },
  aim(m, row, hand, out) {
    if (!(row in ATTACKS)) return;
    return out.copy(m.grip).transformDirection(m.root.matrixWorld).multiplyScalar(10).add(hand);
  },
  pose(m, row, t) {
    stance(m);
    m.grip ??= new THREE.Vector3();
    POSES[row](m, t);
  },
};
