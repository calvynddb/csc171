// Shared 3D-rig-to-pixel-sprite renderer. Actors live in ./actors/<id>.js (see README.md).
import * as THREE from '/three.module.js';
import { poseIntent } from './intent.js';
export { THREE };

/** Logical game pixels per art pixel: the "pixel size". The game draws sprites scaled by this. */
export const PIXEL = 1.5;
export const FRAMES = 12;
export const DIRS = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
const ELEVATION = THREE.MathUtils.degToRad(32);
const OUTLINE = [11, 10, 18];

export const TAU = Math.PI * 2;
export const clamp01 = t => Math.min(1, Math.max(0, t));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { const c = clamp01(t); return c * c * (3 - 2 * c); };
/** Eased 0..1 progress of t inside [from, to]. */
export const span = (t, from, to) => ease((t - from) / (to - from));

const vertex = `varying vec3 vN; varying float vZ;
void main() { vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vZ = -mv.z; gl_Position = projectionMatrix * mv; }`;
const rgb = h => { const n = parseInt(h.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };
const cache = new Map();
/** Hard-banded material from 4 hex colours, dark to light. */
export function ramp(colours) {
  const key = colours.join();
  if (!cache.has(key)) cache.set(key, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ramp: { value: colours.map(rgb) } },
    vertexShader: vertex,
    fragmentShader: `uniform vec3 ramp[4]; varying vec3 vN;
void main() { vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0); float d = dot(n, normalize(vec3(-0.55, 0.65, 0.52)));
vec3 c = d < 0.0 ? ramp[0] : d < 0.45 ? ramp[1] : d < 0.82 ? ramp[2] : ramp[3]; gl_FragColor = vec4(c, 1.0); }`,
  }));
  return cache.get(key);
}
/** Unshaded colour, for glowing eyes and the like. */
export const glow = hex => ramp([hex, hex, hex, hex]);

export const PALETTE = {
  teal: ['#0d2a33', '#16505a', '#227076', '#3d9c94'],
  steel: ['#232a3a', '#414d66', '#66778f', '#a4b6cc'],
  slate: ['#1c2028', '#353c48', '#525c6a', '#7d8894'],
  leather: ['#2b1710', '#54301d', '#7c4a2c', '#aa7043'],
  brass: ['#5a3a15', '#a67228', '#e0a640', '#ffe08a'],
  cloth: ['#1d191c', '#352d30', '#4d4142', '#675856'],
  bone: ['#5c5348', '#93897a', '#c4b9a2', '#ece3c9'],
  violet: ['#1d1230', '#37215a', '#523482', '#7a55ab'],
  moss: ['#16241a', '#2c4630', '#47663f', '#6f8f55'],
  mud: ['#2a1f17', '#4c3826', '#715538', '#9a7a52'],
  wood: ['#27170e', '#46291a', '#664027', '#8c5c38'],
  rust: ['#331610', '#5e2a17', '#8a4524', '#b86a35'],
  dark: ['#05070a', '#05070a', '#0a0d12', '#10141c'],
  green: ['#8affa8', '#8affa8', '#b8ffca', '#dcffe4'],
  cyan: ['#9ff5ee', '#9ff5ee', '#c4fffa', '#e4fffd'],
};
const material = m => typeof m === 'string' ? ramp(PALETTE[m]) : Array.isArray(m) ? ramp(m) : m;

/** Models are authored in logical game pixels, facing +Z, left side +X, y up, ground at y=0. */
export const mesh = (parent, geometry, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geometry, material(mat));
  m.position.set(x, y, z);
  parent.add(m);
  return m;
};
export const group = (parent, x = 0, y = 0, z = 0) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
};
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const ball = r => new THREE.SphereGeometry(r, 14, 10);
export const tube = (top, bottom, h, sides = 10) => new THREE.CylinderGeometry(top, bottom, h, sides);
export const cone = (r, h, sides = 10) => new THREE.ConeGeometry(r, h, sides);
export const ring = (r, thickness) => new THREE.TorusGeometry(r, thickness, 6, 18);

const depthMaterial = new THREE.ShaderMaterial({
  side: THREE.DoubleSide, vertexShader: vertex,
  fragmentShader: `varying float vZ; void main() { gl_FragColor = vec4(vec3(clamp((vZ - 340.0) / 320.0, 0.0, 1.0)), 1.0); }`,
});

let renderer;
/**
 * Renders one actor. Sheet layout: for each anim row, 8 direction rows, FRAMES columns.
 * actor = { id, cell:[w,h], foot:[x,y] (art px), rows:[names], build() -> model, pose(model, row, t) }
 * actor.crease (default 9): depth step that draws an interior line; raise it for busy plated actors.
 * model.root is required. pose() must reset every transform it animates. It may set model.lift
 * (logical px above ground) and model.grounded (objects whose lowest point touches the ground).
 * t runs 0..1 over the row: loops (idle, walk) exclude 1, one-shots include it.
 */
export function renderActor(actor) {
  const [w, h] = actor.cell;
  const model = actor.build();
  const scene = new THREE.Scene();
  const turn = group(scene);
  const squash = group(turn);
  squash.add(model.root);
  const camera = new THREE.OrthographicCamera(-w / 2 * PIXEL, w / 2 * PIXEL, h / 2 * PIXEL, -h / 2 * PIXEL, 1, 1200);
  const targetY = (actor.foot[1] - h / 2) * PIXEL / Math.cos(ELEVATION);
  camera.position.set(0, targetY + Math.sin(ELEVATION) * 500, Math.cos(ELEVATION) * 500);
  camera.lookAt(0, targetY, 0);
  camera.position.x -= camera.left + actor.foot[0] * PIXEL;
  renderer ??= new THREE.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(w, h);
  const grab = () => {
    const c = new OffscreenCanvas(w, h);
    const x = c.getContext('2d');
    x.drawImage(renderer.domElement, 0, 0);
    return x.getImageData(0, 0, w, h);
  };
  const sheet = document.createElement('canvas');
  sheet.width = w * FRAMES;
  sheet.height = h * DIRS.length * actor.rows.length;
  const sx = sheet.getContext('2d');
  const bounds = new THREE.Box3();
  const clipped = [];
  const hands = {}, point = new THREE.Vector3(), tip = new THREE.Vector3(), body = new THREE.Vector3();
  actor.rows.forEach((row, r) => {
    const loop = row === 'idle' || row === 'walk' || row === 'sprint' || row === 'sprint_empty';
    for (let f = 0; f < FRAMES; f++) {
      model.lift = 0;
      model.grounded = null;
      model.root.position.set(0, 0, 0);
      // Idle holds four poses: constant sub-pixel drift makes outlines crawl.
      const t = row === 'idle' ? Math.floor(f / 3) / 4 : loop ? f / FRAMES : f / (FRAMES - 1);
      actor.pose(model, row, t);
      const [baseY, basePitch, baseRoll] = motion(row, t, actor.cell[0] >= 96 ? 0.55 : 1);
      const [shape, intentPitch, intentRoll] = poseIntent(actor.id, row, t, actor.intentStrength ?? 1);
      const sy = Math.max(.6, baseY + shape), pitch = basePitch + intentPitch, roll = baseRoll + intentRoll;
      squash.position.set(0, 0, 0);
      squash.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
      squash.rotation.set(pitch, 0, roll);
      turn.rotation.y = 0;
      turn.updateMatrixWorld(true);
      bounds.makeEmpty();
      for (const part of model.grounded ?? [model.root]) bounds.expandByObject(part, true);
      squash.position.y = model.lift - bounds.min.y;
      DIRS.forEach((dir, d) => {
        // d=0 faces screen right, then clockwise as seen on screen.
        turn.rotation.y = Math.PI / 2 - d * Math.PI / 4;
        if (actor.hand) {
          turn.updateMatrixWorld(true);
          actor.hand(model, point);
          const hasAim = actor.aim?.(model, row, point, tip);
          point.project(camera);
          const hand = [Math.round(((point.x + 1) / 2 * w - actor.foot[0]) * PIXEL), Math.round(((1 - point.y) / 2 * h - actor.foot[1]) * PIXEL)];
          if (hasAim) {
            tip.project(camera);
            model.torso.getWorldPosition(body).add(new THREE.Vector3(0, 8, 0)).project(camera);
            const angle = Math.atan2(-(tip.y - point.y) * h, (tip.x - point.x) * w);
            hand.push(Math.round(angle * 1000) / 1000, (tip.z + point.z) / 2 > body.z ? 1 : 0);
          }
          ((hands[row] ??= [])[d] ??= [])[f] = hand;
        }
        scene.overrideMaterial = null;
        renderer.render(scene, camera);
        const colour = grab();
        scene.overrideMaterial = depthMaterial;
        renderer.render(scene, camera);
        const image = outline(colour, grab(), actor.crease ?? 9);
        if (touchesEdge(image)) clipped.push(`${row}/${dir}/${f}`);
        sx.putImageData(image, f * w, (r * DIRS.length + d) * h);
      });
    }
  });
  return { id: actor.id, cell: actor.cell, foot: actor.foot, rows: actor.rows, url: sheet.toDataURL('image/png'), clipped, hands: actor.hand ? hands : undefined };
}

/** Shared life on top of each pose: [vertical stretch, forward lean, side sway]. */
function motion(row, t, amount) {
  const p = t * TAU;
  let stretch = 0, pitch = 0, roll = 0;
  if (row === 'idle' || row === 'talk' || row === 'happy') { stretch = 0.015 * Math.sin(p); }
  else if (row === 'walk') { stretch = 0.03 * Math.cos(2 * p); roll = 0.02 * Math.sin(p); }
  else if (row === 'telegraph') { const a = span(t, 0, 0.7); stretch = -0.14 * a + 0.03 * Math.sin(p * 4) * span(t, 0.7, 1); pitch = -0.22 * a; }
  else if (row === 'active') {
    const u = Math.max(0, t - 0.25);
    stretch = t < 0.25 ? lerp(-0.14, 0.18, ease(t / 0.25)) : 0.18 * Math.exp(-5 * u) * Math.cos(12 * u);
    pitch = t < 0.25 ? lerp(-0.22, 0.3, ease(t / 0.25)) : lerp(0.3, 0.12, span(t, 0.25, 1));
  } else if (row === 'recover') { stretch = 0.08 * (1 - t) * Math.sin(10 * t); pitch = 0.12 * (1 - t) * Math.cos(7 * t); }
  else if (row === 'hit') { stretch = -0.1 * Math.sin(Math.PI * t); pitch = -0.22 * Math.sin(Math.PI * t); }
  else if (row === 'hop') stretch = t < 0.2 ? -0.18 * ease(t / 0.2) : 0.18 * (1 - t);
  else if (row === 'land') stretch = -0.25 * Math.exp(-5 * t) * Math.cos(11 * t);
  return [1 + stretch * amount, pitch * amount, roll * amount];
}

function touchesEdge({ data, width, height }) {
  for (let x = 0; x < width; x++) if (data[x * 4 + 3] || data[((height - 1) * width + x) * 4 + 3]) return true;
  for (let y = 0; y < height; y++) if (data[y * width * 4 + 3] || data[(y * width + width - 1) * 4 + 3]) return true;
  return false;
}

/** Dark silhouette outline, plus interior lines where one part overlaps another. */
function outline(colour, depth, crease) {
  const { width, height, data: src } = colour;
  const z = depth.data;
  const result = new ImageData(new Uint8ClampedArray(src), width, height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const near = [x < width - 1 && i + 4, x > 0 && i - 4, y < height - 1 && i + width * 4, y > 0 && i - width * 4]
      .filter(j => j !== false && src[j + 3] > 0);
    if (src[i + 3] === 0) {
      if (near.length) result.data.set([...OUTLINE, 255], i);
    } else if (near.some(j => z[i] - z[j] > crease)) result.data.set([src[i] * 0.4, src[i + 1] * 0.4, src[i + 2] * 0.45, 255], i);
  }
  return result;
}
