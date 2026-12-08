import * as THREE from 'three';

const P = 1.5;
const C = {
  dark: '#20242b', shadow: '#3b4140', wood: '#805b3d', woodLight: '#ae8050',
  leather: '#5d4337',
  bronze: '#a96e3e', brass: '#d09a50', paleGold: '#f2c77a', jade: '#64b7a5',
  sea: '#8ed8ca', shell: '#dfd5b5', shellLight: '#fff0d2', clay: '#ad6449',
  clayLight: '#d38a61', iron: '#59636a', silver: '#c7d3d0', feather: '#f2ead5',
  black: '#282829',
};
const mats = Object.fromEntries(Object.entries(C).map(([k, color]) => [k,
  new THREE.MeshStandardMaterial({ color, roughness: .78, metalness: ['brass','paleGold','iron','silver'].includes(k) ? .38 : .08 })]));

function pos(x, y, z = 0) { return new THREE.Vector3(x * P, -y * P, z * P); }
function material(color) { return mats[color] ?? new THREE.MeshStandardMaterial({ color, roughness: .8 }); }
function addMesh(group, geometry, color, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const mesh = new THREE.Mesh(geometry, material(color));
  mesh.position.copy(pos(x, y, z)); mesh.scale.set(sx, sy, sz); mesh.castShadow = false; mesh.receiveShadow = false;
  group.add(mesh); return mesh;
}
function prism(group, points, color, z = 0, depth = 2, bevel = .55) {
  const shape = new THREE.Shape();
  points.forEach(([x, y], i) => i ? shape.lineTo(x * P, -y * P) : shape.moveTo(x * P, -y * P));
  shape.closePath();
  return addMesh(group, new THREE.ExtrudeGeometry(shape, { depth: depth * P, bevelEnabled: bevel > 0,
    bevelSegments: 1, steps: 1, bevelSize: bevel * P, bevelThickness: bevel * P, curveSegments: 4 }), color, 0, 0, z);
}
function rod(group, a, b, radius, color, z = 1, round = true) {
  const va = pos(a[0], a[1], z), vb = pos(b[0], b[1], z), delta = vb.clone().sub(va);
  const geo = new THREE.CylinderGeometry(radius * P, radius * P, delta.length(), 8, 1, !round);
  const mesh = new THREE.Mesh(geo, material(color)); mesh.position.copy(va.add(vb).multiplyScalar(.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); group.add(mesh); return mesh;
}
function bead(group, x, y, rx, ry, rz, color, z = 2) {
  return addMesh(group, new THREE.SphereGeometry(1, 10, 8), color, x, y, z, rx * P, ry * P, rz * P);
}
function tube(group, points, radius, color, z = 2, closed = false) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x,y]) => pos(x,y,z)), closed, 'catmullrom', .25);
  return addMesh(group, new THREE.TubeGeometry(curve, Math.max(12, points.length * 5), radius * P, 6, closed), color);
}
function arc(group, cx, cy, r, from, to, radius, color, z = 3) {
  const pts = Array.from({length: 25}, (_, i) => {
    const a = from + (to - from) * i / 24; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
  tube(group, pts, radius, color, z);
}
function scallop(group, x, y, width, height, color, direction = 1, z = 4) {
  const p = [[x,y], [x + width*.28,y-height*.48], [x+width*.48,y-height*.62],
    [x+width*.68,y-height*.38], [x+width,y], [x+width*.66,y+height*.43], [x+width*.34,y+height*.5]];
  if (direction < 0) p.forEach(v => v[1] = 2*y-v[1]);
  prism(group,p,color,z,1.5,.35);
}
function cylinderBetween(group, a, b, radius, color, z=0) { return rod(group,a,b,radius,color,z); }

function base(weapon, g) {
  if (weapon === 'reed') {
    rod(g,[-17,0],[19,0],3.1,'woodLight',2); rod(g,[-16,-2],[-16,2],1.3,'brass',6);
    for (const x of [-8,2,12]) {
      rod(g,[x,-3],[x,3],.9,'shell',6); rod(g,[x+1,-2],[x+1,2],.35,'bronze',7);
    }
    cylinderBetween(g,[18,0],[22,0],3.2,'brass',4); bead(g,22,0,1.2,2,1.5,'dark',8);
    rod(g,[-2,3],[-2,8],.55,'wood',2); bead(g,-2,9,1.3,1.6,1,'jade',4);
  } else if (weapon === 'fan') {
    rod(g,[-12,0],[5,0],2.2,'wood',1);
    for (const [a,b] of [[-9,-15],[-3,-8],[4,0],[10,8],[15,15]]) {
      prism(g,[[2,0],[b-5,a*.35],[b,a],[b-3,a+2],[5,2]],'shell',3,2,.45);
      rod(g,[3,0],[b-2,a],.55,'brass',7);
      bead(g,b-1,a,1.1,1.1,.8,'shellLight',8);
    }
    bead(g,4,0,3.3,3.3,2,'bronze',8); bead(g,4,0,1.3,1.3,1,'paleGold',11);
  } else if (weapon === 'lance') {
    rod(g,[-24,0],[16,0],1.7,'woodLight',1); rod(g,[-23,-1],[-23,1],.65,'shell',4);
    rod(g,[12,-2],[12,2],1.4,'brass',5);
    prism(g,[[13,-2],[20,-4],[26,0],[20,4],[13,2],[16,0]],'jade',5,3,.55);
    prism(g,[[17,-2],[26,0],[17,2],[20,0]],'sea',9,1,.2);
    bead(g,17,0,1.3,1.3,1,'shellLight',10);
  } else if (weapon === 'mortar') {
    rod(g,[-13,0],[5,0],2.5,'wood',1); rod(g,[-11,-2],[-11,2],.7,'leather',4);
    prism(g,[[4,-5],[7,-9],[13,-11],[19,-9],[23,-5],[24,0],[23,5],[19,9],[13,11],[7,9],[4,5]],'clay',3,6,1.1);
    prism(g,[[7,-6],[12,-8],[18,-7],[20,-4],[21,0],[20,4],[18,7],[12,8],[7,6]],'clayLight',10,1,.6);
    prism(g,[[19,-5],[23,-4],[27,-2],[27,2],[23,4],[19,5],[22,2],[22,-2]],'shell',12,2,.35);
    prism(g,[[25,-2],[28,-1],[28,1],[25,2]],'dark',15,1,0);
    rod(g,[8,-7],[8,7],.7,'brass',11);
  } else if (weapon === 'chakram') {
    rod(g,[-10,0],[1,0],2,'wood',1); bead(g,-1,0,3,3,2,'brass',3);
    arc(g,13,0,11,-.58,5.6,2.3,'iron',3);
    arc(g,13,0,8.4,-.4,5.3,.85,'silver',7);
    prism(g,[[21,-8],[26,-11],[24,-5],[20,-2],[19,1],[22,4],[25,5],[23,9],[18,7],[15,3],[15,-2],[18,-6]],'shell',6,2,.45);
    bead(g,20,-7,1.2,1.2,1,'shellLight',10);
  }
}

function modPart(id, g) {
  switch (id) {
    case 'featherFletch': prism(g,[[1,-4],[5,-9],[11,-16],[14,-18],[13,-13],[17,-11],[12,-10],[8,-6]],'feather',9,2,.45); rod(g,[4,-7],[15,-15],.45,'shell',12); break;
    case 'splitBamboo': rod(g,[-3,-3],[12,-3],.8,'shell',8); rod(g,[-3,3],[12,3],.8,'jade',9); for(const x of [0,5,10]) bead(g,x,-3,.7,.7,.6,'paleGold',10); break;
    case 'breathNotch': scallop(g,17,-4,7,4,'shell',1,10); scallop(g,17,4,7,4,'shell',-1,10); bead(g,22,0,1.3,1.5,1,'jade',13); break;
    case 'ironDart': prism(g,[[20,-3],[25,-2],[27,0],[25,2],[20,3]],'iron',11,3,.35); prism(g,[[23,-1],[26,0],[23,1]],'silver',15,1,.1); break;
    case 'longTube': rod(g,[17,0],[28,0],3,'woodLight',9); rod(g,[18,-2.5],[18,2.5],.8,'shell',13); bead(g,28,0,1.4,2,1,'dark',14); break;
    case 'wideFan':
      rod(g,[12,-4],[20,-18],1.15,'shell',8); rod(g,[13,-2],[23,-13],1.15,'shell',8);
      rod(g,[12,4],[20,18],1.15,'shell',8); rod(g,[13,2],[23,13],1.15,'shell',8);
      scallop(g,22,0,13,19,'shellLight',1,10); scallop(g,22,0,13,19,'shellLight',-1,10);
      bead(g,32,0,1.8,1.8,1.1,'paleGold',13); break;
    case 'shellBurst':
      rod(g,[12,-3],[23,-10],1.15,'shell',8); rod(g,[12,3],[23,10],1.15,'shell',8);
      for(const y of [-10,10]) prism(g,[[19,y],[23,y-4],[28,y-5],[32,y],[27,y+4],[22,y+3]],'shellLight',10,2,.5);
      break;
    case 'razorEdge': for(const [a,b] of [[-1.1,-.76],[-.38,-.08],[.24,.56],[.72,1.1]]) arc(g,4,0,25,a,b,1,'silver',11); break;
    case 'chokeRake': for(const y of [-5,0,5]) { rod(g,[18,y],[27,y],.85,'shellLight',11); bead(g,27,y,1.2,1.3,1,'brass',13); } break;
    case 'shuckShot':
      rod(g,[12,-3],[26,-16],1.1,'shell',8); rod(g,[12,3],[26,16],1.1,'shell',8);
      for(const y of [-16,16]) { prism(g,[[23,y],[28,y-4],[33,y-3],[36,y],[31,y+4],[26,y+3]],'shellLight',10,2,.5); bead(g,33,y,1.6,1.6,1,'paleGold',13); }
      break;
    case 'trident': for(const y of [-7,0,7]) { prism(g,[[18,y-2],[24,y-2],[29,y],[24,y+2],[18,y+2]],y===0?'sea':'jade',10,2,.35); bead(g,28,y,1.4,1.4,1,'shellLight',13); } break;
    case 'channelBeam': bead(g,9,0,5,4,2,'jade',8); prism(g,[[9,-2],[17,-2],[21,0],[17,2],[9,2]],'sea',11,2,.45); bead(g,14,0,1.6,1.6,1,'shellLight',14); break;
    case 'harpoon': prism(g,[[15,-2],[21,-5],[23,-10],[26,-11],[25,-6],[22,-2],[18,0],[22,2],[25,6],[26,11],[23,10],[21,5]],'shell',10,3,.55); rod(g,[16,-2],[18,2],.75,'brass',14); break;
    case 'pikeCollar': rod(g,[5,-5],[5,5],2.6,'brass',8); rod(g,[7,-3],[7,3],.8,'paleGold',12); break;
    case 'deepSluice': tube(g,[[17,3],[20,-4],[23,-8],[26,-6],[28,0],[31,5]],1.6,'jade',10); tube(g,[[19,2],[22,-3],[24,-5]],.65,'sea',14); break;
    case 'tarPit': for(const y of [-6,5]) prism(g,[[18,y],[23,y],[22,y+4],[20,y+6],[18,y+4]],'black',13,2,.5); bead(g,20,-7,2,2,1,'black',14); break;
    case 'mineShells': for(const [x,y] of [[10,-8],[18,-4],[12,7]]) { bead(g,x,y,3,2.4,1.5,'shell',10); prism(g,[[x-2,y],[x,y-4],[x+2,y],[x,y+2]],'paleGold',13,1,.3); } break;
    case 'tidalSlam': arc(g,20,0,12,-1.05,1.05,1.45,'shellLight',13); scallop(g,24,-9,6,9,'sea',1,14); scallop(g,24,9,6,9,'sea',-1,14); break;
    case 'lowArch': arc(g,14,2,12,.05,Math.PI-.05,1.5,'woodLight',7); for(const x of [7,13,19]) rod(g,[x,7],[x,12],.8,'brass',9); break;
    case 'hardKiln': for(const [x,y] of [[10,-7],[17,-7],[11,7],[18,6]]) prism(g,[[x-3,y],[x-1,y-3],[x+3,y-2],[x+4,y+1],[x+1,y+3],[x-3,y+2]],'clayLight',12,2,.45); break;
    case 'twinRings': arc(g,15,-10,7,-.8,5.5,1.1,'silver',9); arc(g,15,-10,4.7,-.7,5.2,.55,'shellLight',12); break;
    case 'recall': arc(g,21,-8,5,0,Math.PI*3.5,1.25,'shellLight',12); bead(g,21,-8,1.5,1.5,1,'paleGold',16); break;
    case 'hookWeight': prism(g,[[17,4],[22,1],[26,4],[28,9],[26,14],[22,11],[20,7]],'dark',11,3,.5); bead(g,26,10,1.5,1.5,1,'iron',15); break;
    case 'returnWire': tube(g,[[-2,-2],[-6,-8],[1,-13],[13,-15],[24,-11],[27,-4],[24,0]],.8,'jade',-1); bead(g,-2,-2,1.5,1.5,1,'brass',4); break;
    case 'shortHook': arc(g,15,0,8,-.3,4.9,1.5,'shellLight',11); prism(g,[[18,-6],[23,-8],[25,-5],[22,-3],[19,-2]],'silver',14,2,.3); break;
  }
}

// The Bell Sling is a real 3D model (x forward, -y up, z across) baked in eight headings.
function rod3(g, a, b, radius, color) {
  const va = pos(...a), vb = pos(...b), delta = vb.clone().sub(va);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius * P, radius * P, delta.length(), 8), material(color));
  mesh.position.copy(va.add(vb).multiplyScalar(.5));
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()); g.add(mesh);
}
function bell(g, x, y, size) {
  const cup = addMesh(g, new THREE.CylinderGeometry(4.6 * size * P, 2.4 * size * P, 6 * size * P, 10), 'bronze', x, y);
  cup.rotation.z = -Math.PI / 2;
  bead(g, x - 3.4 * size, y, 1.8 * size, 1.8 * size, 1.8 * size, 'brass', 0);
  addMesh(g, new THREE.TorusGeometry(4.4 * size * P, .9 * size * P, 6, 14), 'paleGold', x + 3 * size, y).rotation.y = Math.PI / 2;
  addMesh(g, new THREE.CircleGeometry(3.6 * size * P, 12), 'dark', x + 3.2 * size, y).rotation.y = Math.PI / 2;
  bead(g, x + 3.8 * size, y, 1.3 * size, 1.3 * size, 1.3 * size, 'shellLight', 0);
}
export function slingPart(part) {
  const g = new THREE.Group();
  if (part === 'echo') {
    rod3(g, [-5, 0, 0], [5, 0, 0], 1.4, 'wood'); rod3(g, [-3, 0, 0], [1, 0, 0], 1.8, 'leather');
    bead(g, -5.5, 0, 1.8, 1.8, 1.8, 'brass', 0);
    for (const z of [-5.5, 5.5]) {
      rod3(g, [5, 0, 0], [9, -1, z], 1.15, 'woodLight'); rod3(g, [9, -1, z], [14, -2, z], 1.15, 'woodLight');
      bead(g, 14, -2, 1.5, 1.5, 1.5, 'brass', z); rod3(g, [14, -2, z], [11, 0, 0], .7, 'leather');
    }
  } else if (part === 'echo-bell') bell(g, 14, 0, 1);
  else if (part === 'ricochetStorm') for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + .5;
    bead(g, 13.5, Math.cos(a) * 5, 1.5, 1.5, 1.5, 'shellLight', Math.sin(a) * 5);
  } else if (part === 'tollWave') addMesh(g, new THREE.TorusGeometry(6.8 * P, 1.1 * P, 6, 18), 'sea', 17.5, 0).rotation.y = Math.PI / 2;
  else if (part === 'twinBells') { rod3(g, [10, -1, 0], [12, -7, 0], .9, 'shell'); bell(g, 13, -8, .75); }
  else if (part === 'heavyClapper') { rod3(g, [15, 0, 0], [16, 6, 0], .9, 'silver'); bead(g, 16, 8, 3, 3, 3, 'iron', 0); }
  else if (part === 'bankRunner') {
    const coil = new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) =>
      pos(1 + i * .22, Math.cos(i * Math.PI / 4) * 2.4, Math.sin(i * Math.PI / 4) * 2.4)));
    addMesh(g, new THREE.TubeGeometry(coil, 64, .6 * P, 5), 'jade');
    rod3(g, [-5, 0, 0], [-8, 4, 0], 1.1, 'jade');
  }
  return g;
}

export function renderWeapon(weapon, modId = null) {
  const group = new THREE.Group();
  if (modId) modPart(modId, group); else base(weapon, group);
  return group;
}

export const weapons = ['echo','reed','fan','lance','mortar','chakram'];
export const mods = ['ricochetStorm','tollWave','twinBells','heavyClapper','bankRunner','featherFletch','splitBamboo','breathNotch','ironDart','longTube','wideFan','shellBurst','razorEdge','chokeRake','shuckShot','trident','channelBeam','harpoon','pikeCollar','deepSluice','tarPit','mineShells','tidalSlam','lowArch','hardKiln','twinRings','recall','hookWeight','returnWire','shortHook'];
