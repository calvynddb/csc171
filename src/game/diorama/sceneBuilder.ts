import * as THREE from 'three';
import {
  createDeltaMarkerTexture,
  createPixelCanvasTexture,
  createSteppedWaterContourTexture,
  getDrainSprite,
  getPondSprite,
  getSplashSprite,
} from '../pixelSprites';
import type { ReplayBundle, ReplayLayout, SurfaceKind } from '../../replay/schema';

export const VERTICAL_EXAGGERATION = 4;

const SURFACE_HEX: Record<SurfaceKind, number> = {
  grass: 0x5c8849,
  bare: 0x9b8260,
  road: 0x6c6f78,
  roof: 0x86594c,
  water: 0x3369a8,
};

export const WATER_CONTOUR_TIERS = [
  { min: 0.02, max: 0.15, label: '0.02 – 0.15 m', color: '#64c4ff', hex: 0x64c4ff, pattern: 'stipple' },
  { min: 0.15, max: 0.30, label: '0.15 – 0.30 m', color: '#3a98ec', hex: 0x3a98ec, pattern: 'band-1' },
  { min: 0.30, max: 0.60, label: '0.30 – 0.60 m', color: '#246ec8', hex: 0x246ec8, pattern: 'band-2' },
  { min: 0.60, max: 1.00, label: '0.60 – 1.00 m', color: '#174896', hex: 0x174896, pattern: 'band-3' },
  { min: 1.00, max: Infinity, label: '> 1.00 m', color: '#4532a8', hex: 0x4532a8, pattern: 'band-4' },
] as const;

export interface LayoutSceneHandle {
  scene: THREE.Scene;
  terrainMesh: THREE.Mesh;
  raycastProxy: THREE.Mesh;
  hoverRing: THREE.Mesh;
  pinnedRing: THREE.Mesh;
  updateDynamicFrame: (
    frameIdx: number,
    animClock: number,
    blockIdx: number | null,
    layers: {
      water: boolean;
      maxExtent: boolean;
      footprint: boolean;
      diffHighlights: boolean;
      pixelEffects: boolean;
    }
  ) => void;
  dispose: () => void;
}

export interface SharedDioramaAssets {
  waterTex: THREE.CanvasTexture;
  drainFrames: THREE.CanvasTexture[];
  pondFrames: THREE.CanvasTexture[];
  splashFrames: THREE.CanvasTexture[];
  savedTex: THREE.CanvasTexture;
  worseTex: THREE.CanvasTexture;
  diffTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createSharedDioramaAssets(): SharedDioramaAssets {
  const waterTex = createSteppedWaterContourTexture();
  const drainFrames = [0, 1, 2, 3].map((f) => createPixelCanvasTexture(getDrainSprite(true, f)));
  const pondFrames = [0, 1, 2, 3].map((f) => createPixelCanvasTexture(getPondSprite(f)));
  const splashFrames = ([0, 1, 2] as const).map((f) =>
    createPixelCanvasTexture(getSplashSprite(f))
  );
  const savedTex = createDeltaMarkerTexture('saved');
  const worseTex = createDeltaMarkerTexture('worse');
  const diffTex = createDeltaMarkerTexture('diff');

  return {
    waterTex,
    drainFrames,
    pondFrames,
    splashFrames,
    savedTex,
    worseTex,
    diffTex,
    dispose: () => {
      waterTex.dispose();
      drainFrames.forEach((t) => t.dispose());
      pondFrames.forEach((t) => t.dispose());
      splashFrames.forEach((t) => t.dispose());
      savedTex.dispose();
      worseTex.dispose();
      diffTex.dispose();
    },
  };
}

// Pre-allocated scratch math helpers outside hot loops (zero GC per frame)
const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export function waterTierForDepth(depthM: number): (typeof WATER_CONTOUR_TIERS)[number] | null {
  if (depthM < 0.02) return null;
  for (let i = WATER_CONTOUR_TIERS.length - 1; i >= 0; i--) {
    if (depthM >= WATER_CONTOUR_TIERS[i].min) return WATER_CONTOUR_TIERS[i];
  }
  return WATER_CONTOUR_TIERS[0];
}

function buildSteppedTerrainGeometry(
  bundle: ReplayBundle,
  layout: ReplayLayout,
  yScale: number
): THREE.BufferGeometry {
  const { nx, ny } = bundle;
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];

  // Base skirt elevation strictly below lowest cell
  let minBed = Infinity;
  for (let idx = 0; idx < nx * ny; idx++) {
    const b = layout.bedOffsetM[idx];
    if (b < minBed) minBed = b;
  }
  const baseWorldY = (minBed - 1.5) * yScale;

  const pushQuad = (
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
    dx: number,
    dy: number,
    dz: number,
    nxv: number,
    nyv: number,
    nzv: number,
    rCol: number,
    gCol: number,
    bCol: number
  ) => {
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz, ax, ay, az, cx, cy, cz, dx, dy, dz);
    for (let k = 0; k < 6; k++) {
      normals.push(nxv, nyv, nzv);
      colors.push(rCol, gCol, bCol);
    }
  };

  const cScratch = new THREE.Color();

  // Compute physical display bed height: pond cuts down (-depth), terrain base sits flat at terrainZ
  // (barrier masonry wall is built as its own distinct architectural mesh above terrainZ)
  const tileY = new Float32Array(nx * ny);
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = r * nx + c;
      const def = layout.defenceMap.get(idx);
      const pondCut = def?.kind === 'ponds' && typeof def.depth_m === 'number' ? def.depth_m : 0;
      tileY[idx] = (bundle.terrainElevationM[idx] - pondCut) * yScale;
    }
  }

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = r * nx + c;
      const yTop = tileY[idx];
      // Row 0 = North (-Z), Col 0 = West (-X)
      const x0 = c - nx / 2;
      const x1 = x0 + 1;
      const z0 = r - ny / 2;
      const z1 = z0 + 1;

      const surf = bundle.surface[idx];
      const baseHex = SURFACE_HEX[surf] ?? SURFACE_HEX.grass;
      cScratch.setHex(baseHex);
      // Slight elevation + pond tint modulation for crisp readability
      const elevMod = 0.92 + Math.min(0.18, Math.max(-0.08, (bundle.terrainElevationM[idx] - minBed) * 0.018));
      const tr = Math.min(1, cScratch.r * elevMod);
      const tg = Math.min(1, cScratch.g * elevMod);
      const tb = Math.min(1, cScratch.b * elevMod);

      // Top face (Y+)
      pushQuad(x0, yTop, z1, x1, yTop, z1, x1, yTop, z0, x0, yTop, z0, 0, 1, 0, tr, tg, tb);

      // Side walls wherever tile stands taller than neighbor or sits on outer perimeter
      const wallR = tr * 0.62;
      const wallG = tg * 0.62;
      const wallB = tb * 0.65;

      // North edge (-Z)
      const yN = r > 0 ? tileY[(r - 1) * nx + c] : baseWorldY;
      if (yTop > yN + 1e-4) {
        pushQuad(x1, yTop, z0, x0, yTop, z0, x0, yN, z0, x1, yN, z0, 0, 0, -1, wallR, wallG, wallB);
      }
      // South edge (+Z)
      const yS = r < ny - 1 ? tileY[(r + 1) * nx + c] : baseWorldY;
      if (yTop > yS + 1e-4) {
        pushQuad(x0, yTop, z1, x1, yTop, z1, x1, yS, z1, x0, yS, z1, 0, 0, 1, wallR, wallG, wallB);
      }
      // West edge (-X)
      const yW = c > 0 ? tileY[r * nx + (c - 1)] : baseWorldY;
      if (yTop > yW + 1e-4) {
        pushQuad(x0, yTop, z0, x0, yTop, z1, x0, yW, z1, x0, yW, z0, -1, 0, 0, wallR, wallG, wallB);
      }
      // East edge (+X)
      const yE = c < nx - 1 ? tileY[r * nx + (c + 1)] : baseWorldY;
      if (yTop > yE + 1e-4) {
        pushQuad(x1, yTop, z1, x1, yTop, z0, x1, yE, z0, x1, yE, z1, 1, 0, 0, wallR, wallG, wallB);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeBoundingSphere();
  return geo;
}

function buildElevationContourLines(
  bundle: ReplayBundle,
  yScale: number
): THREE.BufferGeometry {
  const { nx, ny } = bundle;
  const pts: number[] = [];
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = r * nx + c;
      const bandHere = Math.floor(bundle.terrainElevationM[idx]);
      const x0 = c - nx / 2;
      const x1 = x0 + 1;
      const z0 = r - ny / 2;
      const z1 = z0 + 1;
      const yHere = bundle.terrainElevationM[idx] * yScale + 0.012;

      if (c < nx - 1 && Math.floor(bundle.terrainElevationM[idx + 1]) !== bandHere) {
        const yMax = Math.max(yHere, bundle.terrainElevationM[idx + 1] * yScale + 0.012);
        pts.push(x1, yMax, z0, x1, yMax, z1);
      }
      if (r < ny - 1 && Math.floor(bundle.terrainElevationM[idx + nx]) !== bandHere) {
        const yMax = Math.max(yHere, bundle.terrainElevationM[idx + nx] * yScale + 0.012);
        pts.push(x0, yMax, z1, x1, yMax, z1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

export function buildLayoutDioramaScene(opts: {
  bundle: ReplayBundle;
  layout: ReplayLayout;
  side: 'A' | 'B';
  envMap: THREE.Texture | null;
  sharedAssets: SharedDioramaAssets;
  isSoftwareGl: boolean;
  onCellClick?: (row: number, col: number) => void;
}): LayoutSceneHandle {
  const { bundle, layout, envMap, sharedAssets, isSoftwareGl } = opts;
  const { nx, ny } = bundle;
  const cellCount = nx * ny;
  const yScale = VERTICAL_EXAGGERATION / bundle.metresPerTile;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x181a20);
  scene.fog = new THREE.FogExp2(0x181a20, 0.0072);
  if (envMap) scene.environment = envMap;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  // Three-point warm/cool studio lighting rig
  const hemi = new THREE.HemisphereLight(0xc2d4f0, 0x262a34, 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
  keyLight.position.set(-28, 42, 26);
  keyLight.castShadow = !isSoftwareGl;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -26;
  keyLight.shadow.camera.right = 26;
  keyLight.shadow.camera.top = 26;
  keyLight.shadow.camera.bottom = -26;
  keyLight.shadow.camera.near = 5;
  keyLight.shadow.camera.far = 110;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7ca6e8, 0.55);
  rimLight.position.set(28, 20, -28);
  scene.add(rimLight);

  // Grounded cartographic apron plane so diorama sits in spatial context rather than floating
  let minElev = Infinity;
  for (let i = 0; i < cellCount; i++) {
    if (bundle.terrainElevationM[i] < minElev) minElev = bundle.terrainElevationM[i];
  }
  const apronY = (minElev - 1.55) * yScale;
  const apronGeo = track(new THREE.PlaneGeometry(220, 220));
  apronGeo.rotateX(-Math.PI / 2);
  const apronMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x151820,
      roughness: 0.94,
      metalness: 0.05,
    })
  );
  const apronMesh = new THREE.Mesh(apronGeo, apronMat);
  apronMesh.position.y = apronY;
  apronMesh.receiveShadow = true;
  scene.add(apronMesh);

  const apronGrid = new THREE.GridHelper(120, 24, 0x2a3140, 0x222733);
  apronGrid.position.y = apronY + 0.015;
  scene.add(apronGrid);

  // Stepped diorama terrain
  const terrainGeo = track(buildSteppedTerrainGeometry(bundle, layout, yScale));
  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = !isSoftwareGl;
  scene.add(terrainMesh);

  const contourGeo = track(buildElevationContourLines(bundle, yScale));
  const contourMat = track(
    new THREE.LineBasicMaterial({ color: 0x101319, transparent: true, opacity: 0.45 })
  );
  scene.add(new THREE.LineSegments(contourGeo, contourMat));

  // North arrow indicator along north perimeter (-Z edge) so orientation is unmistakable
  const northArrowShape = new THREE.Shape();
  northArrowShape.moveTo(0, 0.9);
  northArrowShape.lineTo(-0.55, -0.45);
  northArrowShape.lineTo(0, -0.15);
  northArrowShape.lineTo(0.55, -0.45);
  northArrowShape.closePath();
  const northGeo = track(
    new THREE.ExtrudeGeometry(northArrowShape, { depth: 0.14, bevelEnabled: false })
  );
  northGeo.rotateX(-Math.PI / 2);
  const northMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf0be5a,
      emissive: 0x402d08,
      roughness: 0.4,
      metalness: 0.25,
    })
  );
  const northMarker = new THREE.Mesh(northGeo, northMat);
  northMarker.position.set(0, apronY + 0.04, -ny / 2 - 1.7);
  scene.add(northMarker);

  // Invisible flat raycast proxy plane matching the 40x40 grid (Layer 1)
  const rayGeo = track(new THREE.PlaneGeometry(nx, ny));
  rayGeo.rotateX(-Math.PI / 2);
  const rayMat = track(new THREE.MeshBasicMaterial({ visible: false }));
  const raycastProxy = new THREE.Mesh(rayGeo, rayMat);
  raycastProxy.position.y = (minElev + 0.5) * yScale;
  raycastProxy.layers.set(1);
  scene.add(raycastProxy);

  // Synchronized hover & pinned tile cursor rings
  const ringGeo = track(new THREE.RingGeometry(0.41, 0.52, 4));
  ringGeo.rotateZ(Math.PI / 4);
  ringGeo.rotateX(-Math.PI / 2);
  const hoverRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0x5adc78,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  const hoverRing = new THREE.Mesh(ringGeo, hoverRingMat);
  hoverRing.visible = false;
  scene.add(hoverRing);

  const pinnedRingMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xf0be5a,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  const pinnedRing = new THREE.Mesh(ringGeo, pinnedRingMat);
  pinnedRing.visible = false;
  scene.add(pinnedRing);

  // -------------------------------------------------------------------------
  // Composite 3–12 Part Procedural Houses (instanced per architectural part)
  // -------------------------------------------------------------------------
  const bCount = bundle.buildings.length;
  const plinthGeo = track(new THREE.BoxGeometry(0.76, 0.10, 0.76).translate(0, 0.05, 0));
  const wallsGeo = track(new THREE.BoxGeometry(0.66, 0.34, 0.62).translate(0, 0.27, 0));
  const roofGeo = track(new THREE.ConeGeometry(0.56, 0.30, 4).rotateY(Math.PI / 4).translate(0, 0.58, 0));
  const chimneyGeo = track(new THREE.BoxGeometry(0.11, 0.22, 0.11).translate(0.18, 0.62, -0.14));
  const trimGeo = track(new THREE.BoxGeometry(0.18, 0.16, 0.04).translate(0, 0.22, 0.32));

  const plinthMat = track(new THREE.MeshStandardMaterial({ color: 0x4f5563, roughness: 0.9, metalness: 0.05 }));
  const wallsMat = track(new THREE.MeshStandardMaterial({ color: 0xebe0c8, roughness: 0.82, metalness: 0.02 }));
  const roofMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0.08 }));
  const chimneyMat = track(new THREE.MeshStandardMaterial({ color: 0x6b645e, roughness: 0.92, metalness: 0.04 }));
  const trimMat = track(new THREE.MeshStandardMaterial({ color: 0xf0c458, emissive: 0x6b4f12, roughness: 0.25, metalness: 0.1 }));

  const diffBeaconGeo = track(new THREE.BoxGeometry(0.88, 0.06, 0.88).translate(0, 0.03, 0));
  const diffBeaconMat = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));

  const diffSprites: Array<{ sprite: THREE.Sprite; baseY: number; idx: number }> = [];

  if (bCount > 0) {
    const plinthInst = new THREE.InstancedMesh(plinthGeo, plinthMat, bCount);
    const wallsInst = new THREE.InstancedMesh(wallsGeo, wallsMat, bCount);
    const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, bCount);
    const chimneyInst = new THREE.InstancedMesh(chimneyGeo, chimneyMat, bCount);
    const trimInst = new THREE.InstancedMesh(trimGeo, trimMat, bCount);
    const beaconInst = new THREE.InstancedMesh(diffBeaconGeo, diffBeaconMat, bCount);

    plinthInst.castShadow = !isSoftwareGl;
    wallsInst.castShadow = !isSoftwareGl;
    roofInst.castShadow = !isSoftwareGl;
    plinthInst.receiveShadow = true;
    wallsInst.receiveShadow = true;

    bundle.buildings.forEach((b, i) => {
      const cellIdx = b.row * nx + b.col;
      const gx = b.col - nx / 2 + 0.5;
      const gz = b.row - ny / 2 + 0.5;
      const gy = bundle.terrainElevationM[cellIdx] * yScale;

      _pos.set(gx, gy, gz);
      _quat.identity();
      // Subtle deterministic rotation jitter? Keep houses orthogonal to street grid for clean readout
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);

      plinthInst.setMatrixAt(i, _mat4);
      wallsInst.setMatrixAt(i, _mat4);
      roofInst.setMatrixAt(i, _mat4);
      chimneyInst.setMatrixAt(i, _mat4);
      trimInst.setMatrixAt(i, _mat4);

      const loss = layout.houseLoss[b.id] ?? 0;
      const ratio = b.value > 0 ? Math.min(1, loss / b.value) : 0;
      if (ratio <= 0.05) _color.setHex(0xb35c44);
      else if (ratio <= 0.30) _color.setHex(0xd99238);
      else _color.setHex(0xd94336);
      roofInst.setColorAt(i, _color);

      const diff = bundle.houseDiffs[i];
      if (diff && diff.differs) {
        beaconInst.setMatrixAt(i, _mat4);
        _color.setHex(diff.deltaBMinusA < 0 ? 0x5adc78 : 0xe65046);
        beaconInst.setColorAt(i, _color);

        const tex =
          diff.deltaBMinusA < 0 ? sharedAssets.savedTex : sharedAssets.worseTex;
        const sMat = track(
          new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })
        );
        const sp = new THREE.Sprite(sMat);
        sp.position.set(gx, gy + 1.05, gz);
        sp.scale.set(0.55, 0.55, 1);
        sp.renderOrder = 8;
        scene.add(sp);
        diffSprites.push({ sprite: sp, baseY: gy + 1.05, idx: i });
      } else {
        _scale.set(0, 0, 0);
        _mat4.compose(_pos, _quat, _scale);
        beaconInst.setMatrixAt(i, _mat4);
        _color.setHex(0xffffff);
        beaconInst.setColorAt(i, _color);
      }
    });

    for (const inst of [plinthInst, wallsInst, roofInst, chimneyInst, trimInst, beaconInst]) {
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.computeBoundingSphere();
      scene.add(inst);
    }

    const toggleDiffSprites = (show: boolean) => {
      beaconInst.visible = show;
      for (const ds of diffSprites) ds.sprite.visible = show;
    };
    scene.userData.toggleDiffSprites = toggleDiffSprites;
  }

  // -------------------------------------------------------------------------
  // Composite Defences: Visible Barriers (with 0.5 m clear readability), Drains, Ponds
  // -------------------------------------------------------------------------
  const barriers = layout.defences.filter((d) => d.kind === 'barriers');
  const drains = layout.defences.filter((d) => d.kind === 'drains');
  const ponds = layout.defences.filter((d) => d.kind === 'ponds');

  if (barriers.length > 0) {
    // Visual floor height ensures 0.5m barrier is unmistakably crisp on a 25m tile, while inspector reports exact height_m
    const wallBodyGeo = track(new THREE.BoxGeometry(0.60, 1, 0.60).translate(0, 0.5, 0));
    const wallCapGeo = track(new THREE.BoxGeometry(0.68, 0.06, 0.68).translate(0, 0.03, 0));
    const wallBodyMat = track(new THREE.MeshStandardMaterial({ color: 0x8f8678, roughness: 0.88, metalness: 0.05 }));
    const wallCapMat = track(new THREE.MeshStandardMaterial({ color: 0xe6d4b2, roughness: 0.55, metalness: 0.08 }));

    const wallBodyInst = new THREE.InstancedMesh(wallBodyGeo, wallBodyMat, barriers.length);
    const wallCapInst = new THREE.InstancedMesh(wallCapGeo, wallCapMat, barriers.length);
    wallBodyInst.castShadow = !isSoftwareGl;
    wallBodyInst.receiveShadow = true;

    const spanGeo = track(new THREE.BoxGeometry(0.46, 1, 0.34).translate(0, 0.5, 0));
    const spanMatrices: THREE.Matrix4[] = [];

    barriers.forEach((d, i) => {
      const idx = d.row * nx + d.col;
      const baseY = bundle.terrainElevationM[idx] * yScale;
      const hM = d.height_m ?? 0.5;
      const visH = Math.max(hM * yScale, 0.24);
      const gx = d.col - nx / 2 + 0.5;
      const gz = d.row - ny / 2 + 0.5;

      _pos.set(gx, baseY, gz);
      _quat.identity();
      _scale.set(1, visH, 1);
      _mat4.compose(_pos, _quat, _scale);
      wallBodyInst.setMatrixAt(i, _mat4);

      _pos.set(gx, baseY + visH, gz);
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      wallCapInst.setMatrixAt(i, _mat4);

      // Connect to East & South neighbor barriers so walls visibly interlock
      if (d.col + 1 < nx && layout.defenceMap.get(d.row * nx + d.col + 1)?.kind === 'barriers') {
        const nIdx = d.row * nx + d.col + 1;
        const nBase = bundle.terrainElevationM[nIdx] * yScale;
        const m = new THREE.Matrix4();
        m.compose(
          new THREE.Vector3(gx + 0.5, Math.min(baseY, nBase), gz),
          new THREE.Quaternion(),
          new THREE.Vector3(1, visH * 0.92, 1)
        );
        spanMatrices.push(m);
      }
      if (d.row + 1 < ny && layout.defenceMap.get((d.row + 1) * nx + d.col)?.kind === 'barriers') {
        const nIdx = (d.row + 1) * nx + d.col;
        const nBase = bundle.terrainElevationM[nIdx] * yScale;
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
        const m = new THREE.Matrix4();
        m.compose(
          new THREE.Vector3(gx, Math.min(baseY, nBase), gz + 0.5),
          q,
          new THREE.Vector3(1, visH * 0.92, 1)
        );
        spanMatrices.push(m);
      }
    });

    wallBodyInst.instanceMatrix.needsUpdate = true;
    wallCapInst.instanceMatrix.needsUpdate = true;
    wallBodyInst.computeBoundingSphere();
    wallCapInst.computeBoundingSphere();
    scene.add(wallBodyInst, wallCapInst);

    if (spanMatrices.length > 0) {
      const spanInst = new THREE.InstancedMesh(spanGeo, wallBodyMat, spanMatrices.length);
      spanMatrices.forEach((m, k) => spanInst.setMatrixAt(k, m));
      spanInst.instanceMatrix.needsUpdate = true;
      spanInst.computeBoundingSphere();
      scene.add(spanInst);
    }
  }

  const drainDecals: Array<{ mesh: THREE.Mesh; cellIdx: number; mat: THREE.MeshBasicMaterial }> = [];
  if (drains.length > 0) {
    const collarGeo = track(new THREE.CylinderGeometry(0.40, 0.44, 0.08, 8).translate(0, 0.04, 0));
    const grateGeo = track(new THREE.CylinderGeometry(0.28, 0.28, 0.09, 8).translate(0, 0.045, 0));
    const collarMat = track(new THREE.MeshStandardMaterial({ color: 0x8e96a4, roughness: 0.72, metalness: 0.28 }));
    const grateMat = track(new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.45, metalness: 0.65 }));

    const collarInst = new THREE.InstancedMesh(collarGeo, collarMat, drains.length);
    const grateInst = new THREE.InstancedMesh(grateGeo, grateMat, drains.length);
    const decalGeo = track(new THREE.PlaneGeometry(0.76, 0.76).rotateX(-Math.PI / 2));

    drains.forEach((d, i) => {
      const cellIdx = d.row * nx + d.col;
      const gy = bundle.terrainElevationM[cellIdx] * yScale;
      const gx = d.col - nx / 2 + 0.5;
      const gz = d.row - ny / 2 + 0.5;

      _pos.set(gx, gy, gz);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      collarInst.setMatrixAt(i, _mat4);
      grateInst.setMatrixAt(i, _mat4);

      const dMat = track(
        new THREE.MeshBasicMaterial({
          map: sharedAssets.drainFrames[0],
          transparent: true,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      );
      const decal = new THREE.Mesh(decalGeo, dMat);
      decal.position.set(gx, gy + 0.10, gz);
      scene.add(decal);
      drainDecals.push({ mesh: decal, cellIdx, mat: dMat });
    });

    collarInst.instanceMatrix.needsUpdate = true;
    grateInst.instanceMatrix.needsUpdate = true;
    collarInst.computeBoundingSphere();
    grateInst.computeBoundingSphere();
    scene.add(collarInst, grateInst);
  }

  const pondDecals: Array<{ mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }> = [];
  if (ponds.length > 0) {
    const rimGeo = track(new THREE.BoxGeometry(0.92, 0.05, 0.92).translate(0, 0.025, 0));
    const rimMat = track(new THREE.MeshStandardMaterial({ color: 0x6f7f8c, roughness: 0.85, metalness: 0.08 }));
    const rimInst = new THREE.InstancedMesh(rimGeo, rimMat, ponds.length);
    const pDecalGeo = track(new THREE.PlaneGeometry(0.84, 0.84).rotateX(-Math.PI / 2));

    ponds.forEach((d, i) => {
      const cellIdx = d.row * nx + d.col;
      const pondCut = d.depth_m ?? 1.0;
      const floorY = (bundle.terrainElevationM[cellIdx] - pondCut) * yScale;
      const rimY = bundle.terrainElevationM[cellIdx] * yScale;
      const gx = d.col - nx / 2 + 0.5;
      const gz = d.row - ny / 2 + 0.5;

      _pos.set(gx, rimY - 0.015, gz);
      _quat.identity();
      _scale.set(1, 1, 1);
      _mat4.compose(_pos, _quat, _scale);
      rimInst.setMatrixAt(i, _mat4);

      const pMat = track(
        new THREE.MeshBasicMaterial({
          map: sharedAssets.pondFrames[0],
          transparent: true,
          opacity: 0.9,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const decal = new THREE.Mesh(pDecalGeo, pMat);
      decal.position.set(gx, floorY + 0.02, gz);
      scene.add(decal);
      pondDecals.push({ mesh: decal, mat: pMat });
    });
    rimInst.instanceMatrix.needsUpdate = true;
    rimInst.computeBoundingSphere();
    scene.add(rimInst);
  }

  // -------------------------------------------------------------------------
  // Non-interpolated Stepped Water Cells (hidden < 0.02 m, zero bleed across barriers)
  // -------------------------------------------------------------------------
  const waterGeo = track(new THREE.BoxGeometry(0.98, 1, 0.98).translate(0, 0.5, 0));
  const waterMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: sharedAssets.waterTex,
      roughness: 0.18,
      metalness: 0.10,
      transparent: true,
      opacity: 0.88,
    })
  );
  const waterInst = new THREE.InstancedMesh(waterGeo, waterMat, cellCount);
  waterInst.frustumCulled = false;

  // Stepped contour rim caps (high-contrast crisp borders on >= 0.30 m cells so depth bands read without hue alone)
  const tierRimGeo = track(new THREE.BoxGeometry(0.99, 0.022, 0.99).translate(0, 0.011, 0));
  const tierRimMat = track(
    new THREE.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.82 })
  );
  const tierRimInst = new THREE.InstancedMesh(tierRimGeo, tierRimMat, cellCount);
  tierRimInst.frustumCulled = false;

  // Max Extent overlay (amber contour caps when M toggled)
  const maxExtMat = track(
    new THREE.MeshBasicMaterial({ color: 0xf0a830, transparent: true, opacity: 0.48 })
  );
  const maxExtInst = new THREE.InstancedMesh(tierRimGeo, maxExtMat, cellCount);
  maxExtInst.frustumCulled = false;
  maxExtInst.visible = false;

  // Rain Footprint overlay (static spatial storm heat layer when F toggled)
  const fpGeo = track(new THREE.PlaneGeometry(0.98, 0.98).rotateX(-Math.PI / 2));
  const fpMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.38,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const fpInst = new THREE.InstancedMesh(fpGeo, fpMat, cellCount);
  fpInst.visible = false;

  let maxFp = 1e-9;
  for (let i = 0; i < cellCount; i++) {
    if (bundle.storm.footprint[i] > maxFp) maxFp = bundle.storm.footprint[i];
  }
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = r * nx + c;
      const f = bundle.storm.footprint[idx] / maxFp;
      const gx = c - nx / 2 + 0.5;
      const gz = r - ny / 2 + 0.5;
      const gy = layout.bedOffsetM[idx] * yScale + 0.03;
      _pos.set(gx, gy, gz);
      _quat.identity();
      _scale.set(f > 0.05 ? 1 : 0, 1, f > 0.05 ? 1 : 0);
      _mat4.compose(_pos, _quat, _scale);
      fpInst.setMatrixAt(idx, _mat4);
      _color.setRGB(0.92, 0.28 + 0.4 * (1 - f), 0.16);
      fpInst.setColorAt(idx, _color);
    }
  }
  fpInst.instanceMatrix.needsUpdate = true;
  if (fpInst.instanceColor) fpInst.instanceColor.needsUpdate = true;
  fpInst.computeBoundingSphere();

  scene.add(waterInst, tierRimInst, maxExtInst, fpInst);

  // -------------------------------------------------------------------------
  // Animated 3D Rain Streaks & Pixel Splash Sprites
  // -------------------------------------------------------------------------
  const RAIN_DROP_COUNT = 180;
  const rainPositions = new Float32Array(RAIN_DROP_COUNT * 6);
  const rainSeeds: Array<{ cellIdx: number; phase: number; ox: number; oz: number }> = [];
  for (let s = 0; s < RAIN_DROP_COUNT; s++) {
    // Deterministic spread seeded over map
    const cellIdx = (s * 263 + 17) % cellCount;
    const ox = ((s * 37) % 100) / 100 - 0.5;
    const oz = ((s * 73) % 100) / 100 - 0.5;
    rainSeeds.push({ cellIdx, phase: (s * 0.19) % 1, ox, oz });
  }
  const rainGeo = track(new THREE.BufferGeometry());
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainMat = track(
    new THREE.LineBasicMaterial({ color: 0xbcd8ff, transparent: true, opacity: 0.52 })
  );
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  scene.add(rainLines);

  const SPLASH_POOL = 28;
  const splashSprites: THREE.Sprite[] = [];
  for (let s = 0; s < SPLASH_POOL; s++) {
    const sMat = track(
      new THREE.SpriteMaterial({
        map: sharedAssets.splashFrames[0],
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    const sp = new THREE.Sprite(sMat);
    sp.scale.set(0.62, 0.62, 1);
    sp.visible = false;
    sp.renderOrder = 6;
    scene.add(sp);
    splashSprites.push(sp);
  }

  let lastUpdatedFrame = -1;
  let lastWaterVis = true;
  let lastMaxVis = false;

  const updateDynamicFrame: LayoutSceneHandle['updateDynamicFrame'] = (
    frameIdx,
    animClock,
    blockIdx,
    layers
  ) => {
    const clampedF = Math.max(0, Math.min(layout.frames - 1, frameIdx));
    const fOff = clampedF * cellCount;

    waterInst.visible = layers.water;
    tierRimInst.visible = layers.water;
    maxExtInst.visible = layers.maxExtent;
    fpInst.visible = layers.footprint;
    const toggleDiff = scene.userData.toggleDiffSprites as ((v: boolean) => void) | undefined;
    if (toggleDiff) toggleDiff(layers.diffHighlights);

    // Recompute per-cell water matrices when frame or layer visibility changes
    if (
      clampedF !== lastUpdatedFrame ||
      layers.water !== lastWaterVis ||
      layers.maxExtent !== lastMaxVis
    ) {
      lastUpdatedFrame = clampedF;
      lastWaterVis = layers.water;
      lastMaxVis = layers.maxExtent;

      for (let r = 0; r < ny; r++) {
        for (let c = 0; c < nx; c++) {
          const idx = r * nx + c;
          const d = layout.depth[fOff + idx];
          const bedY = layout.bedOffsetM[idx] * yScale;
          const gx = c - nx / 2 + 0.5;
          const gz = r - ny / 2 + 0.5;

          const tier = layers.water ? waterTierForDepth(d) : null;
          if (tier) {
            const hVis = Math.max(d * yScale, 0.018);
            _pos.set(gx, bedY, gz);
            _quat.identity();
            _scale.set(1, hVis, 1);
            _mat4.compose(_pos, _quat, _scale);
            waterInst.setMatrixAt(idx, _mat4);
            _color.setHex(tier.hex);
            waterInst.setColorAt(idx, _color);

            if (d >= 0.30) {
              _pos.set(gx, bedY + hVis + 0.004, gz);
              _scale.set(1, 1, 1);
              _mat4.compose(_pos, _quat, _scale);
              tierRimInst.setMatrixAt(idx, _mat4);
            } else {
              _scale.set(0, 0, 0);
              _mat4.compose(_pos, _quat, _scale);
              tierRimInst.setMatrixAt(idx, _mat4);
            }
          } else {
            _pos.set(gx, bedY, gz);
            _quat.identity();
            _scale.set(0, 0, 0);
            _mat4.compose(_pos, _quat, _scale);
            waterInst.setMatrixAt(idx, _mat4);
            tierRimInst.setMatrixAt(idx, _mat4);
          }

          if (layers.maxExtent) {
            const cm = layout.cumMax[fOff + idx];
            if (cm >= 0.02) {
              _pos.set(gx, bedY + cm * yScale + 0.015, gz);
              _scale.set(1, 1, 1);
              _mat4.compose(_pos, _quat, _scale);
              maxExtInst.setMatrixAt(idx, _mat4);
            } else {
              _scale.set(0, 0, 0);
              _mat4.compose(_pos, _quat, _scale);
              maxExtInst.setMatrixAt(idx, _mat4);
            }
          }
        }
      }

      waterInst.instanceMatrix.needsUpdate = true;
      if (waterInst.instanceColor) waterInst.instanceColor.needsUpdate = true;
      tierRimInst.instanceMatrix.needsUpdate = true;
      if (layers.maxExtent) maxExtInst.instanceMatrix.needsUpdate = true;
    }

    // Animated pixel drain vortex decals + pond shimmer frames
    const spriteStep = Math.floor(animClock * 6) % 4;
    for (const dd of drainDecals) {
      const wet = layout.depth[fOff + dd.cellIdx] > 0.02;
      dd.mat.map = sharedAssets.drainFrames[wet ? spriteStep : 0];
      dd.mat.needsUpdate = false;
    }
    for (const pd of pondDecals) {
      pd.mat.map = sharedAssets.pondFrames[spriteStep];
    }

    // Gentle bob on A/B differing house pixel badges
    if (layers.diffHighlights) {
      for (const ds of diffSprites) {
        ds.sprite.position.y = ds.baseY + Math.sin(animClock * 3.2 + ds.idx * 0.7) * 0.06;
      }
    }

    // Animated 3D rain streaks & pixel splash sprites
    const mmh = blockIdx !== null ? bundle.storm.blockMeanMmh[blockIdx] ?? 0 : 0;
    const activeRain = layers.pixelEffects && mmh > 2;
    rainLines.visible = activeRain;
    if (activeRain) {
      const activeDrops = Math.min(RAIN_DROP_COUNT, Math.max(24, Math.floor(mmh * 1.4)));
      const fallSpeed = 2.6;
      for (let s = 0; s < RAIN_DROP_COUNT; s++) {
        const o = s * 6;
        if (s >= activeDrops) {
          rainPositions[o] = 0;
          rainPositions[o + 1] = -999;
          rainPositions[o + 2] = 0;
          rainPositions[o + 3] = 0;
          rainPositions[o + 4] = -999;
          rainPositions[o + 5] = 0;
          continue;
        }
        const seed = rainSeeds[s];
        const r = Math.floor(seed.cellIdx / nx);
        const c = seed.cellIdx % nx;
        const gx = c - nx / 2 + 0.5 + seed.ox * 0.85;
        const gz = r - ny / 2 + 0.5 + seed.oz * 0.85;
        const baseY = layout.bedOffsetM[seed.cellIdx] * yScale;
        const prog = (animClock * fallSpeed + seed.phase) % 1;
        const topY = baseY + (1 - prog) * 14.0;
        const botY = Math.max(baseY, topY - 0.85);
        rainPositions[o] = gx;
        rainPositions[o + 1] = topY;
        rainPositions[o + 2] = gz;
        rainPositions[o + 3] = gx - 0.14;
        rainPositions[o + 4] = botY;
        rainPositions[o + 5] = gz + 0.10;
      }
      rainGeo.attributes.position.needsUpdate = true;

      for (let s = 0; s < SPLASH_POOL; s++) {
        const sp = splashSprites[s];
        const seed = rainSeeds[s * 5];
        const r = Math.floor(seed.cellIdx / nx);
        const c = seed.cellIdx % nx;
        const d = layout.depth[fOff + seed.cellIdx];
        const y = (layout.bedOffsetM[seed.cellIdx] + Math.max(0, d)) * yScale + 0.08;
        const phase = (animClock * 3.8 + seed.phase) % 1;
        const fIdx = Math.min(2, Math.floor(phase * 3)) as 0 | 1 | 2;
        (sp.material as THREE.SpriteMaterial).map = sharedAssets.splashFrames[fIdx];
        sp.position.set(c - nx / 2 + 0.5 + seed.ox * 0.6, y, r - ny / 2 + 0.5 + seed.oz * 0.6);
        sp.visible = true;
      }
    } else {
      for (const sp of splashSprites) sp.visible = false;
    }
  };

  return {
    scene,
    terrainMesh,
    raycastProxy,
    hoverRing,
    pinnedRing,
    updateDynamicFrame,
    dispose: () => {
      for (const item of disposables) item.dispose();
    },
  };
}
