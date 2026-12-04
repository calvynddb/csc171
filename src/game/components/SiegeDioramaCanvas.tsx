import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { DefenceKind, World } from '../../engine/world';
import type { SearchProgress } from '../../search/pso';
import type { SerializedEvaluation } from '../../worker/client';
import { P } from '../../engine/params';
import {
  createSharedDioramaAssets,
  VERTICAL_EXAGGERATION,
  waterTierForDepth,
} from '../diorama/sceneBuilder';
import { getEffectiveSpec, type SiegeModifiers, type SuggestedPlacement } from '../siege/siegeEngine';
import type { CameraPreset } from './DioramaCompareCanvas';

export type SiegeTool = DefenceKind | 'erase' | 'orbit';

export interface SiegeDioramaCanvasProps {
  baseWorld: World;
  defences: Record<string, DefenceKind>;
  modifiers: SiegeModifiers;
  landmarkIndices: number[];
  phase: 'BUILD' | 'RECON' | 'IMPACT' | 'DRAFT' | 'VICTORY' | 'DEFEAT';
  activeTool: SiegeTool;
  funds: number;
  toolCosts: Record<DefenceKind, number>;
  cameraPreset: CameraPreset;
  resetSignal: number;
  swarmProgress: SearchProgress | null;
  evalResult: SerializedEvaluation | null;
  frameIdx: number;
  blockIdx: number | null;
  playing: boolean;
  showWater: boolean;
  showMaxExtent: boolean;
  riskGrid: Float32Array | null;
  showRiskOverlay: boolean;
  suggestedPlans: SuggestedPlacement[];
  showBlueprints: boolean;
  breachCell: { row: number; col: number } | null;
  hoverCell: { row: number; col: number } | null;
  onHoverCell: (cell: { row: number; col: number } | null) => void;
  onApplyToolAtCell: (row: number, col: number, tool: SiegeTool) => void;
  onEraseAtCell: (row: number, col: number) => void;
  onUserOrbit?: () => void;
}

const SURFACE_HEX: Record<string, number> = {
  grass: 0x5c8849,
  bare: 0x9b8260,
  road: 0x6c6f78,
  roof: 0x86594c,
  water: 0x3369a8,
};

function detectSoftwareGl(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function buildTerrainGeo(
  world: World,
  defences: Record<string, DefenceKind>,
  pondDepthM: number,
  yScale: number
): { geo: THREE.BufferGeometry; bedM: Float32Array<ArrayBuffer> } {
  const { nx, ny } = world.grid;
  const cellCount = nx * ny;
  const tileTopY = new Float32Array(cellCount);
  const bedM = new Float32Array(cellCount);

  let minElev = Infinity;
  for (let i = 0; i < cellCount; i++) {
    if (world.terrainZ[i] < minElev) minElev = world.terrainZ[i];
  }
  const baseWorldY = (minElev - 1.5) * yScale;

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = r * nx + c;
      const key = `${r},${c}`;
      const def = defences[key];
      const cut = def === 'pond' ? pondDepthM : 0;
      const z = world.terrainZ[idx];
      tileTopY[idx] = (z - cut) * yScale;
      bedM[idx] = z - cut;
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const cScratch = new THREE.Color();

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

  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = r * nx + c;
      const yTop = tileTopY[idx];
      const x0 = c - nx / 2;
      const x1 = x0 + 1;
      const z0 = r - ny / 2;
      const z1 = z0 + 1;

      const surf = world.surface[idx];
      const baseHex = SURFACE_HEX[surf] ?? SURFACE_HEX.grass;
      cScratch.setHex(baseHex);
      const elevMod = 0.92 + Math.min(0.18, Math.max(-0.08, (world.terrainZ[idx] - minElev) * 0.018));
      const tr = Math.min(1, cScratch.r * elevMod);
      const tg = Math.min(1, cScratch.g * elevMod);
      const tb = Math.min(1, cScratch.b * elevMod);

      pushQuad(x0, yTop, z1, x1, yTop, z1, x1, yTop, z0, x0, yTop, z0, 0, 1, 0, tr, tg, tb);

      const wallR = tr * 0.62;
      const wallG = tg * 0.62;
      const wallB = tb * 0.65;

      const yN = r > 0 ? tileTopY[(r - 1) * nx + c] : baseWorldY;
      if (yTop > yN + 1e-4) {
        pushQuad(x1, yTop, z0, x0, yTop, z0, x0, yN, z0, x1, yN, z0, 0, 0, -1, wallR, wallG, wallB);
      }
      const yS = r < ny - 1 ? tileTopY[(r + 1) * nx + c] : baseWorldY;
      if (yTop > yS + 1e-4) {
        pushQuad(x0, yTop, z1, x1, yTop, z1, x1, yS, z1, x0, yS, z1, 0, 0, 1, wallR, wallG, wallB);
      }
      const yW = c > 0 ? tileTopY[r * nx + (c - 1)] : baseWorldY;
      if (yTop > yW + 1e-4) {
        pushQuad(x0, yTop, z0, x0, yTop, z1, x0, yW, z1, x0, yW, z0, -1, 0, 0, wallR, wallG, wallB);
      }
      const yE = c < nx - 1 ? tileTopY[r * nx + (c + 1)] : baseWorldY;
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
  return { geo, bedM };
}

function buildElevationContours(world: World, yScale: number): THREE.BufferGeometry {
  const { nx, ny } = world.grid;
  const pts: number[] = [];
  for (let r = 0; r < ny; r++) {
    for (let c = 0; c < nx; c++) {
      const idx = r * nx + c;
      const bandHere = Math.floor(world.terrainZ[idx]);
      const x0 = c - nx / 2;
      const x1 = x0 + 1;
      const z0 = r - ny / 2;
      const z1 = z0 + 1;
      const yHere = world.terrainZ[idx] * yScale + 0.012;

      if (c < nx - 1 && Math.floor(world.terrainZ[idx + 1]) !== bandHere) {
        const yMax = Math.max(yHere, world.terrainZ[idx + 1] * yScale + 0.012);
        pts.push(x1, yMax, z0, x1, yMax, z1);
      }
      if (r < ny - 1 && Math.floor(world.terrainZ[idx + nx]) !== bandHere) {
        const yMax = Math.max(yHere, world.terrainZ[idx + nx] * yScale + 0.012);
        pts.push(x0, yMax, z1, x1, yMax, z1);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  return geo;
}

const _mat4 = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

export function SiegeDioramaCanvas({
  baseWorld,
  defences,
  modifiers,
  landmarkIndices,
  phase,
  activeTool,
  funds,
  toolCosts,
  cameraPreset,
  resetSignal,
  swarmProgress,
  evalResult,
  frameIdx,
  blockIdx,
  playing,
  showWater,
  showMaxExtent,
  riskGrid,
  showRiskOverlay,
  suggestedPlans,
  showBlueprints,
  breachCell,
  hoverCell,
  onHoverCell,
  onApplyToolAtCell,
  onEraseAtCell,
  onUserOrbit,
}: SiegeDioramaCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const liveRef = useRef({
    baseWorld,
    defences,
    modifiers,
    landmarkIndices,
    phase,
    activeTool,
    funds,
    toolCosts,
    swarmProgress,
    evalResult,
    frameIdx,
    blockIdx,
    playing,
    showWater,
    showMaxExtent,
    riskGrid,
    showRiskOverlay,
    suggestedPlans,
    showBlueprints,
    breachCell,
    hoverCell,
    onHoverCell,
    onApplyToolAtCell,
    onEraseAtCell,
    onUserOrbit,
  });
  liveRef.current = {
    baseWorld,
    defences,
    modifiers,
    landmarkIndices,
    phase,
    activeTool,
    funds,
    toolCosts,
    swarmProgress,
    evalResult,
    frameIdx,
    blockIdx,
    playing,
    showWater,
    showMaxExtent,
    riskGrid,
    showRiskOverlay,
    suggestedPlans,
    showBlueprints,
    breachCell,
    hoverCell,
    onHoverCell,
    onApplyToolAtCell,
    onEraseAtCell,
    onUserOrbit,
  };

  const requestRenderRef = useRef<(() => void) | null>(null);
  const rebuildDefencesRef = useRef<(() => void) | null>(null);
  const updateControlsModeRef = useRef<(() => void) | null>(null);
  const updateRoofsRef = useRef<(() => void) | null>(null);
  const presetTargetRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    zoom: number;
  }>({
    active: false,
    pos: new THREE.Vector3(-22, 34, 34),
    target: new THREE.Vector3(0, 0.6, 0),
    zoom: 1,
  });

  useEffect(() => {
    const midY = 0.6;
    if (cameraPreset === 'top') {
      presetTargetRef.current = {
        active: true,
        pos: new THREE.Vector3(0, 56, 0.08),
        target: new THREE.Vector3(0, midY, 0),
        zoom: 1.05,
      };
    } else {
      presetTargetRef.current = {
        active: true,
        pos: new THREE.Vector3(-22, 34, 34),
        target: new THREE.Vector3(0, midY, 0),
        zoom: 1.0,
      };
    }
    requestRenderRef.current?.();
  }, [cameraPreset, resetSignal]);

  useEffect(() => {
    rebuildDefencesRef.current?.();
    requestRenderRef.current?.();
  }, [defences, modifiers]);

  useEffect(() => {
    updateControlsModeRef.current?.();
  }, [activeTool, phase]);

  useEffect(() => {
    updateRoofsRef.current?.();
    requestRenderRef.current?.();
  }, [evalResult, riskGrid, showRiskOverlay, phase]);

  useEffect(() => {
    requestRenderRef.current?.();
  }, [
    swarmProgress,
    frameIdx,
    blockIdx,
    playing,
    showWater,
    showMaxExtent,
    riskGrid,
    showRiskOverlay,
    suggestedPlans,
    showBlueprints,
    breachCell,
    hoverCell,
  ]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const { nx, ny, dx } = baseWorld.grid;
    const cellCount = nx * ny;
    const yScale = VERTICAL_EXAGGERATION / dx;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
      requestRenderRef.current?.();
    };
    canvas.addEventListener('webglcontextlost', onContextLost);
    canvas.addEventListener('webglcontextrestored', onContextRestored);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    const envMap = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const sharedAssets = createSharedDioramaAssets();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x181a20);
    scene.fog = new THREE.FogExp2(0x181a20, 0.0068);
    scene.environment = envMap;

    const baseDisposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      baseDisposables.push(item);
      return item;
    };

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

    let minElev = Infinity;
    for (let i = 0; i < cellCount; i++) {
      if (baseWorld.terrainZ[i] < minElev) minElev = baseWorld.terrainZ[i];
    }
    const apronY = (minElev - 1.55) * yScale;
    const apronGeo = track(new THREE.PlaneGeometry(220, 220));
    apronGeo.rotateX(-Math.PI / 2);
    const apronMat = track(
      new THREE.MeshStandardMaterial({ color: 0x151820, roughness: 0.94, metalness: 0.05 })
    );
    const apronMesh = new THREE.Mesh(apronGeo, apronMat);
    apronMesh.position.y = apronY;
    apronMesh.receiveShadow = true;
    scene.add(apronMesh);

    const apronGrid = new THREE.GridHelper(120, 24, 0x2a3140, 0x222733);
    apronGrid.position.y = apronY + 0.015;
    scene.add(apronGrid);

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

    // Terrain mesh (geometry swaps cleanly when ponds are added/removed)
    const terrainMat = track(
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.88,
        metalness: 0.04,
        flatShading: true,
      })
    );
    let currentBedM = new Float32Array(baseWorld.terrainZ);
    const initTerrain = buildTerrainGeo(
      baseWorld,
      liveRef.current.defences,
      getEffectiveSpec('pond', liveRef.current.modifiers),
      yScale
    );
    currentBedM = initTerrain.bedM;
    const terrainMesh = new THREE.Mesh(initTerrain.geo, terrainMat);
    terrainMesh.receiveShadow = true;
    terrainMesh.castShadow = !isSoftwareGl;
    scene.add(terrainMesh);

    const contourGeo = track(buildElevationContours(baseWorld, yScale));
    const contourMat = track(
      new THREE.LineBasicMaterial({ color: 0x101319, transparent: true, opacity: 0.45 })
    );
    scene.add(new THREE.LineSegments(contourGeo, contourMat));

    const rayGeo = track(new THREE.PlaneGeometry(nx, ny));
    rayGeo.rotateX(-Math.PI / 2);
    const rayMat = track(new THREE.MeshBasicMaterial({ visible: false }));
    const raycastProxy = new THREE.Mesh(rayGeo, rayMat);
    raycastProxy.position.y = (minElev + 0.5) * yScale;
    raycastProxy.layers.set(1);
    scene.add(raycastProxy);

    // Hover & Breach rings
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

    const breachRingMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xe65046,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -3,
        polygonOffsetUnits: -3,
      })
    );
    const breachRing = new THREE.Mesh(ringGeo, breachRingMat);
    breachRing.visible = false;
    scene.add(breachRing);

    // Houses & Civic Landmarks
    const bCount = baseWorld.buildings.length;
    const plinthGeo = track(new THREE.BoxGeometry(0.76, 0.10, 0.76).translate(0, 0.05, 0));
    const wallsGeo = track(new THREE.BoxGeometry(0.66, 0.34, 0.62).translate(0, 0.27, 0));
    const roofGeo = track(
      new THREE.ConeGeometry(0.56, 0.30, 4).rotateY(Math.PI / 4).translate(0, 0.58, 0)
    );
    const chimneyGeo = track(new THREE.BoxGeometry(0.11, 0.22, 0.11).translate(0.18, 0.62, -0.14));
    const trimGeo = track(new THREE.BoxGeometry(0.18, 0.16, 0.04).translate(0, 0.22, 0.32));

    const plinthMat = track(
      new THREE.MeshStandardMaterial({ color: 0x4f5563, roughness: 0.9, metalness: 0.05 })
    );
    const wallsMat = track(
      new THREE.MeshStandardMaterial({ color: 0xebe0c8, roughness: 0.82, metalness: 0.02 })
    );
    const roofMat = track(
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0.08 })
    );
    const chimneyMat = track(
      new THREE.MeshStandardMaterial({ color: 0x6b645e, roughness: 0.92, metalness: 0.04 })
    );
    const trimMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf0c458,
        emissive: 0x6b4f12,
        roughness: 0.25,
        metalness: 0.1,
      })
    );

    const landmarkSet = new Set(liveRef.current.landmarkIndices);
    const landmarkBeacons: THREE.Mesh[] = [];
    let roofInstRef: THREE.InstancedMesh | null = null;

    if (bCount > 0) {
      const plinthInst = new THREE.InstancedMesh(plinthGeo, plinthMat, bCount);
      const wallsInst = new THREE.InstancedMesh(wallsGeo, wallsMat, bCount);
      const roofInst = new THREE.InstancedMesh(roofGeo, roofMat, bCount);
      const chimneyInst = new THREE.InstancedMesh(chimneyGeo, chimneyMat, bCount);
      const trimInst = new THREE.InstancedMesh(trimGeo, trimMat, bCount);
      roofInstRef = roofInst;

      plinthInst.castShadow = !isSoftwareGl;
      wallsInst.castShadow = !isSoftwareGl;
      roofInst.castShadow = !isSoftwareGl;
      plinthInst.receiveShadow = true;
      wallsInst.receiveShadow = true;

      const crownGeo = track(new THREE.OctahedronGeometry(0.19, 0));
      const crownMat = track(
        new THREE.MeshStandardMaterial({
          color: 0xf5ca62,
          emissive: 0x705010,
          roughness: 0.25,
          metalness: 0.4,
        })
      );
      const lmRingGeo = track(new THREE.RingGeometry(0.42, 0.51, 16).rotateX(-Math.PI / 2));
      const lmRingMat = track(
        new THREE.MeshBasicMaterial({ color: 0xf5ca62, side: THREE.DoubleSide })
      );

      baseWorld.buildings.forEach((b, i) => {
        const cellIdx = b.row * nx + b.col;
        const gx = b.col - nx / 2 + 0.5;
        const gz = b.row - ny / 2 + 0.5;
        const gy = baseWorld.terrainZ[cellIdx] * yScale;
        const isLandmark = landmarkSet.has(i);
        const s = isLandmark ? 1.15 : 1.0;

        _pos.set(gx, gy, gz);
        _quat.identity();
        _scale.set(s, s, s);
        _mat4.compose(_pos, _quat, _scale);

        plinthInst.setMatrixAt(i, _mat4);
        wallsInst.setMatrixAt(i, _mat4);
        roofInst.setMatrixAt(i, _mat4);
        chimneyInst.setMatrixAt(i, _mat4);
        trimInst.setMatrixAt(i, _mat4);

        _color.setHex(isLandmark ? 0xe6b447 : 0xb35c44);
        roofInst.setColorAt(i, _color);

        if (isLandmark) {
          const lmRing = new THREE.Mesh(lmRingGeo, lmRingMat);
          lmRing.position.set(gx, gy + 0.03, gz);
          scene.add(lmRing);

          const crown = new THREE.Mesh(crownGeo, crownMat);
          crown.position.set(gx, gy + 1.08, gz);
          crown.userData.baseY = gy + 1.08;
          scene.add(crown);
          landmarkBeacons.push(crown);
        }
      });

      for (const inst of [plinthInst, wallsInst, roofInst, chimneyInst, trimInst]) {
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingSphere();
        scene.add(inst);
      }
    }

    const updateRoofs = () => {
      if (!roofInstRef) return;
      const live = liveRef.current;
      const ev = live.evalResult;
      const showDamage =
        live.phase === 'IMPACT' ||
        live.phase === 'DRAFT' ||
        live.phase === 'VICTORY' ||
        live.phase === 'DEFEAT';
      baseWorld.buildings.forEach((b, i) => {
        const isLandmark = landmarkSet.has(i);
        if (live.phase === 'BUILD' && live.showRiskOverlay && live.riskGrid) {
          const d = live.riskGrid[b.row * nx + b.col];
          if (d >= 0.2) _color.setHex(0xd94336);
          else if (d >= 0.05) _color.setHex(0xe59235);
          else _color.setHex(isLandmark ? 0xe6b447 : 0xb35c44);
        } else if (!showDamage || !ev) {
          _color.setHex(isLandmark ? 0xe6b447 : 0xb35c44);
        } else {
          const loss = ev.perBuilding[i] ?? 0;
          const ratio = b.value > 0 ? Math.min(1, loss / b.value) : 0;
          if (ratio <= 0.04) _color.setHex(isLandmark ? 0xe6b447 : 0xb35c44);
          else if (ratio <= 0.28) _color.setHex(0xd99238);
          else _color.setHex(0xd94336);
        }
        roofInstRef?.setColorAt(i, _color);
      });
      if (roofInstRef.instanceColor) roofInstRef.instanceColor.needsUpdate = true;
    };
    updateRoofsRef.current = updateRoofs;

    // Dynamic Defences Group (rebuilt swiftly whenever player paints/erases or drafts upgrades)
    const defencesGroup = new THREE.Group();
    scene.add(defencesGroup);
    let defenceDisposables: Array<{ dispose: () => void }> = [];
    let drainDecals: Array<{ cellIdx: number; mat: THREE.MeshBasicMaterial }> = [];
    let pondDecals: Array<{ mat: THREE.MeshBasicMaterial }> = [];

    const rebuildDefences = () => {
      for (const d of defenceDisposables) d.dispose();
      defenceDisposables = [];
      defencesGroup.clear();
      drainDecals = [];
      pondDecals = [];

      const curDef = liveRef.current.defences;
      const mods = liveRef.current.modifiers;
      const wallHeightM = getEffectiveSpec('barrier', mods);
      const pondDepthM = getEffectiveSpec('pond', mods);

      // Update terrain geometry for pond cuts cleanly
      const prevGeo = terrainMesh.geometry;
      const built = buildTerrainGeo(baseWorld, curDef, pondDepthM, yScale);
      terrainMesh.geometry = built.geo;
      currentBedM = built.bedM;
      prevGeo.dispose();

      const trackDef = <T extends { dispose: () => void }>(item: T): T => {
        defenceDisposables.push(item);
        return item;
      };

      const barrierCells: Array<{ row: number; col: number }> = [];
      const drainCells: Array<{ row: number; col: number }> = [];
      const pondCells: Array<{ row: number; col: number }> = [];
      for (const [key, kind] of Object.entries(curDef)) {
        const [rStr, cStr] = key.split(',');
        const row = Number(rStr);
        const col = Number(cStr);
        if (kind === 'barrier') barrierCells.push({ row, col });
        else if (kind === 'drain') drainCells.push({ row, col });
        else pondCells.push({ row, col });
      }

      if (barrierCells.length > 0) {
        const wallBodyGeo = trackDef(new THREE.BoxGeometry(0.60, 1, 0.60).translate(0, 0.5, 0));
        const wallCapGeo = trackDef(new THREE.BoxGeometry(0.68, 0.06, 0.68).translate(0, 0.03, 0));
        const wallBodyMat = trackDef(
          new THREE.MeshStandardMaterial({ color: 0x8f8678, roughness: 0.88, metalness: 0.05 })
        );
        const wallCapMat = trackDef(
          new THREE.MeshStandardMaterial({ color: 0xe6d4b2, roughness: 0.55, metalness: 0.08 })
        );
        const wallBodyInst = new THREE.InstancedMesh(wallBodyGeo, wallBodyMat, barrierCells.length);
        const wallCapInst = new THREE.InstancedMesh(wallCapGeo, wallCapMat, barrierCells.length);
        wallBodyInst.castShadow = !isSoftwareGl;
        wallBodyInst.receiveShadow = true;

        const spanGeo = trackDef(new THREE.BoxGeometry(0.46, 1, 0.34).translate(0, 0.5, 0));
        const spanMatrices: THREE.Matrix4[] = [];
        const visH = Math.max(wallHeightM * yScale, 0.24);

        barrierCells.forEach((d, i) => {
          const idx = d.row * nx + d.col;
          const baseY = baseWorld.terrainZ[idx] * yScale;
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

          if (d.col + 1 < nx && curDef[`${d.row},${d.col + 1}`] === 'barrier') {
            const nBase = baseWorld.terrainZ[d.row * nx + d.col + 1] * yScale;
            const m = new THREE.Matrix4();
            m.compose(
              new THREE.Vector3(gx + 0.5, Math.min(baseY, nBase), gz),
              new THREE.Quaternion(),
              new THREE.Vector3(1, visH * 0.92, 1)
            );
            spanMatrices.push(m);
          }
          if (d.row + 1 < ny && curDef[`${d.row + 1},${d.col}`] === 'barrier') {
            const nBase = baseWorld.terrainZ[(d.row + 1) * nx + d.col] * yScale;
            const q = new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(0, 1, 0),
              Math.PI / 2
            );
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
        defencesGroup.add(wallBodyInst, wallCapInst);

        if (spanMatrices.length > 0) {
          const spanInst = new THREE.InstancedMesh(spanGeo, wallBodyMat, spanMatrices.length);
          spanMatrices.forEach((m, k) => spanInst.setMatrixAt(k, m));
          spanInst.instanceMatrix.needsUpdate = true;
          spanInst.computeBoundingSphere();
          defencesGroup.add(spanInst);
        }
      }

      if (drainCells.length > 0) {
        const collarGeo = trackDef(
          new THREE.CylinderGeometry(0.40, 0.44, 0.08, 8).translate(0, 0.04, 0)
        );
        const grateGeo = trackDef(
          new THREE.CylinderGeometry(0.28, 0.28, 0.09, 8).translate(0, 0.045, 0)
        );
        const collarMat = trackDef(
          new THREE.MeshStandardMaterial({ color: 0x8e96a4, roughness: 0.72, metalness: 0.28 })
        );
        const grateMat = trackDef(
          new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.45, metalness: 0.65 })
        );
        const collarInst = new THREE.InstancedMesh(collarGeo, collarMat, drainCells.length);
        const grateInst = new THREE.InstancedMesh(grateGeo, grateMat, drainCells.length);
        const decalGeo = trackDef(new THREE.PlaneGeometry(0.76, 0.76).rotateX(-Math.PI / 2));

        drainCells.forEach((d, i) => {
          const cellIdx = d.row * nx + d.col;
          const gy = baseWorld.terrainZ[cellIdx] * yScale;
          const gx = d.col - nx / 2 + 0.5;
          const gz = d.row - ny / 2 + 0.5;

          _pos.set(gx, gy, gz);
          _quat.identity();
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          collarInst.setMatrixAt(i, _mat4);
          grateInst.setMatrixAt(i, _mat4);

          const dMat = trackDef(
            new THREE.MeshBasicMaterial({
              map: sharedAssets.drainFrames[0],
              transparent: true,
              polygonOffset: true,
              polygonOffsetFactor: -2,
              polygonOffsetUnits: -2,
            })
          );
          const decal = new THREE.Mesh(decalGeo, dMat);
          decal.position.set(gx, gy + 0.1, gz);
          defencesGroup.add(decal);
          drainDecals.push({ cellIdx, mat: dMat });
        });

        collarInst.instanceMatrix.needsUpdate = true;
        grateInst.instanceMatrix.needsUpdate = true;
        collarInst.computeBoundingSphere();
        grateInst.computeBoundingSphere();
        defencesGroup.add(collarInst, grateInst);
      }

      if (pondCells.length > 0) {
        const rimGeo = trackDef(new THREE.BoxGeometry(0.92, 0.05, 0.92).translate(0, 0.025, 0));
        const rimMat = trackDef(
          new THREE.MeshStandardMaterial({ color: 0x6f7f8c, roughness: 0.85, metalness: 0.08 })
        );
        const rimInst = new THREE.InstancedMesh(rimGeo, rimMat, pondCells.length);
        const pDecalGeo = trackDef(new THREE.PlaneGeometry(0.84, 0.84).rotateX(-Math.PI / 2));

        pondCells.forEach((d, i) => {
          const cellIdx = d.row * nx + d.col;
          const floorY = (baseWorld.terrainZ[cellIdx] - pondDepthM) * yScale;
          const rimY = baseWorld.terrainZ[cellIdx] * yScale;
          const gx = d.col - nx / 2 + 0.5;
          const gz = d.row - ny / 2 + 0.5;

          _pos.set(gx, rimY - 0.015, gz);
          _quat.identity();
          _scale.set(1, 1, 1);
          _mat4.compose(_pos, _quat, _scale);
          rimInst.setMatrixAt(i, _mat4);

          const pMat = trackDef(
            new THREE.MeshBasicMaterial({
              map: sharedAssets.pondFrames[0],
              transparent: true,
              opacity: 0.92,
              polygonOffset: true,
              polygonOffsetFactor: -1,
              polygonOffsetUnits: -1,
            })
          );
          const decal = new THREE.Mesh(pDecalGeo, pMat);
          decal.position.set(gx, floorY + 0.02, gz);
          defencesGroup.add(decal);
          pondDecals.push({ mat: pMat });
        });
        rimInst.instanceMatrix.needsUpdate = true;
        rimInst.computeBoundingSphere();
        defencesGroup.add(rimInst);
      }
    };
    rebuildDefencesRef.current = rebuildDefences;
    rebuildDefences();

    // -----------------------------------------------------------------------
    // Live PSO Swarm Recon Probes & Global Best Target Beacon
    // -----------------------------------------------------------------------
    const PROBE_POOL = 28;
    const probeGeo = track(new THREE.BoxGeometry(0.86, 0.42, 0.86));
    const probeMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x201822,
        roughness: 0.35,
        metalness: 0.15,
        transparent: true,
        opacity: 0.9,
      })
    );
    const probeInst = new THREE.InstancedMesh(probeGeo, probeMat, PROBE_POOL);
    probeInst.frustumCulled = false;
    probeInst.visible = false;
    scene.add(probeInst);

    const beamPositions = new Float32Array(PROBE_POOL * 6);
    const beamGeo = track(new THREE.BufferGeometry());
    beamGeo.setAttribute('position', new THREE.BufferAttribute(beamPositions, 3));
    const beamMat = track(
      new THREE.LineBasicMaterial({ color: 0xf0be5a, transparent: true, opacity: 0.58 })
    );
    const beamLines = new THREE.LineSegments(beamGeo, beamMat);
    beamLines.frustumCulled = false;
    beamLines.visible = false;
    scene.add(beamLines);

    // Global Best Breach Lock Marker
    const gbestRingGeo = track(new THREE.RingGeometry(1.15, 1.48, 24).rotateX(-Math.PI / 2));
    const gbestRingMat = track(
      new THREE.MeshBasicMaterial({ color: 0xeb4628, side: THREE.DoubleSide })
    );
    const gbestRing = new THREE.Mesh(gbestRingGeo, gbestRingMat);
    gbestRing.visible = false;
    scene.add(gbestRing);

    const gbestPillarGeo = track(new THREE.CylinderGeometry(0.14, 0.45, 7.5, 8));
    const gbestPillarMat = track(
      new THREE.MeshBasicMaterial({ color: 0xeb4628, transparent: true, opacity: 0.42 })
    );
    const gbestPillar = new THREE.Mesh(gbestPillarGeo, gbestPillarMat);
    gbestPillar.visible = false;
    scene.add(gbestPillar);

    // -----------------------------------------------------------------------
    // Non-interpolated Stepped Water Cells + Rain Streaks + Pixel Splashes
    // -----------------------------------------------------------------------
    const waterGeo = track(new THREE.BoxGeometry(0.98, 1, 0.98).translate(0, 0.5, 0));
    const waterMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: sharedAssets.waterTex,
        roughness: 0.18,
        metalness: 0.1,
        transparent: true,
        opacity: 0.88,
      })
    );
    const waterInst = new THREE.InstancedMesh(waterGeo, waterMat, cellCount);
    waterInst.frustumCulled = false;
    waterInst.visible = false;

    const tierRimGeo = track(new THREE.BoxGeometry(0.99, 0.022, 0.99).translate(0, 0.011, 0));
    const tierRimMat = track(
      new THREE.MeshBasicMaterial({ color: 0xdff5ff, transparent: true, opacity: 0.82 })
    );
    const tierRimInst = new THREE.InstancedMesh(tierRimGeo, tierRimMat, cellCount);
    tierRimInst.frustumCulled = false;
    tierRimInst.visible = false;

    const maxExtMat = track(
      new THREE.MeshBasicMaterial({ color: 0xf0a830, transparent: true, opacity: 0.48 })
    );
    const maxExtInst = new THREE.InstancedMesh(tierRimGeo, maxExtMat, cellCount);
    maxExtInst.frustumCulled = false;
    maxExtInst.visible = false;

    scene.add(waterInst, tierRimInst, maxExtInst);

    // Flood Risk Forecast Overlay + Blueprint Ghost Guides (shown in BUILD phase)
    const riskGeo = track(new THREE.PlaneGeometry(0.92, 0.92).rotateX(-Math.PI / 2));
    const riskMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.44,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const riskInst = new THREE.InstancedMesh(riskGeo, riskMat, cellCount);
    riskInst.frustumCulled = false;
    riskInst.visible = false;
    scene.add(riskInst);

    const GHOST_POOL = 28;
    const ghostGeo = track(new THREE.BoxGeometry(0.68, 0.34, 0.68).translate(0, 0.17, 0));
    const ghostMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.56,
        wireframe: false,
      })
    );
    const ghostInst = new THREE.InstancedMesh(ghostGeo, ghostMat, GHOST_POOL);
    ghostInst.frustumCulled = false;
    ghostInst.visible = false;
    scene.add(ghostInst);

    let lastRiskRef: Float32Array | null = null;
    let lastGhostKey = '';

    const RAIN_DROP_COUNT = 160;
    const rainPositions = new Float32Array(RAIN_DROP_COUNT * 6);
    const rainSeeds: Array<{ cellIdx: number; phase: number; ox: number; oz: number }> = [];
    for (let s = 0; s < RAIN_DROP_COUNT; s++) {
      rainSeeds.push({
        cellIdx: (s * 263 + 17) % cellCount,
        phase: (s * 0.19) % 1,
        ox: ((s * 37) % 100) / 100 - 0.5,
        oz: ((s * 73) % 100) / 100 - 0.5,
      });
    }
    const rainGeo = track(new THREE.BufferGeometry());
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = track(
      new THREE.LineBasicMaterial({ color: 0xbcd8ff, transparent: true, opacity: 0.52 })
    );
    const rainLines = new THREE.LineSegments(rainGeo, rainMat);
    rainLines.frustumCulled = false;
    rainLines.visible = false;
    scene.add(rainLines);

    const SPLASH_POOL = 24;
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
      sp.scale.set(0.6, 0.6, 1);
      sp.visible = false;
      sp.renderOrder = 6;
      scene.add(sp);
      splashSprites.push(sp);
    }

    // -----------------------------------------------------------------------
    // Orthographic Camera & Smart Orbit/Paint Controls
    // -----------------------------------------------------------------------
    const frustumSize = 46;
    const cam = new THREE.OrthographicCamera(-23, 23, 23, -23, 0.5, 250);
    cam.position.set(-22, 34, 34);
    cam.lookAt(0, 0.6, 0);

    const controls = new OrbitControls(cam, canvas);
    controls.target.set(0, 0.6, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minZoom = 0.58;
    controls.maxZoom = 3.6;
    controls.minPolarAngle = 0.002;
    controls.maxPolarAngle = Math.PI * 0.44;

    const updateControlsMode = () => {
      const live = liveRef.current;
      const paintMode = live.phase === 'BUILD' && live.activeTool !== 'orbit';
      if (paintMode) {
        controls.mouseButtons = {
          LEFT: null as unknown as THREE.MOUSE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.ROTATE,
        };
      } else {
        controls.mouseButtons = {
          LEFT: THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN,
        };
      }
    };
    updateControlsModeRef.current = updateControlsMode;
    updateControlsMode();
    controls.update();

    controls.addEventListener('start', () => {
      presetTargetRef.current.active = false;
      liveRef.current.onUserOrbit?.();
    });

    let width = Math.max(container.clientWidth, 320);
    let height = Math.max(container.clientHeight, 240);
    const updateSize = () => {
      width = Math.max(container.clientWidth, 320);
      height = Math.max(container.clientHeight, 240);
      renderer.setSize(width, height, false);
      const aspect = width / height;
      cam.left = (-frustumSize * aspect) / 2;
      cam.right = (frustumSize * aspect) / 2;
      cam.top = frustumSize / 2;
      cam.bottom = -frustumSize / 2;
      cam.updateProjectionMatrix();
    };
    updateSize();
    if (!isSoftwareGl) renderer.compile(scene, cam);

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
      requestRender();
    });
    resizeObserver.observe(container);

    // Raycast & Interactive Tile Painting
    const raycaster = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    let draggingPaint: 'paint' | null = null;
    let lastPaintedKey = '';
    let rightDownPos = { x: 0, y: 0 };

    const pickCell = (clientX: number, clientY: number): { row: number; col: number } | null => {
      const rect = canvas.getBoundingClientRect();
      ndc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      ndc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      raycaster.layers.enable(0);
      raycaster.layers.enable(1);
      raycaster.setFromCamera(ndc, cam);
      const hits = raycaster.intersectObjects([terrainMesh, raycastProxy], false);
      if (hits.length === 0) return null;
      const hit = hits[0];
      const p = hit.point.clone();
      if (hit.face) p.addScaledVector(hit.face.normal, -0.02);
      const col = Math.floor(p.x + nx / 2);
      const row = Math.floor(p.z + ny / 2);
      if (row < 0 || row >= ny || col < 0 || col >= nx) return null;
      return { row, col };
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    const onPointerDown = (e: PointerEvent) => {
      const live = liveRef.current;
      if (e.button === 2) {
        rightDownPos = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button === 0 && live.phase === 'BUILD' && live.activeTool !== 'orbit' && !e.altKey) {
        const cell = pickCell(e.clientX, e.clientY);
        draggingPaint = 'paint';
        lastPaintedKey = '';
        if (cell) {
          lastPaintedKey = `${cell.row},${cell.col}`;
          live.onApplyToolAtCell(cell.row, cell.col, live.activeTool);
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const cell = pickCell(e.clientX, e.clientY);
      liveRef.current.onHoverCell(cell);
      if (draggingPaint === 'paint' && cell && (e.buttons & 1) === 1) {
        const key = `${cell.row},${cell.col}`;
        if (key !== lastPaintedKey) {
          lastPaintedKey = key;
          liveRef.current.onApplyToolAtCell(cell.row, cell.col, liveRef.current.activeTool);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 0) {
        draggingPaint = null;
        lastPaintedKey = '';
      } else if (e.button === 2 && liveRef.current.phase === 'BUILD') {
        const dist = Math.hypot(e.clientX - rightDownPos.x, e.clientY - rightDownPos.y);
        if (dist <= 5) {
          const cell = pickCell(e.clientX, e.clientY);
          if (cell) liveRef.current.onEraseAtCell(cell.row, cell.col);
        }
      }
    };

    const onPointerLeave = () => {
      draggingPaint = null;
      lastPaintedKey = '';
      liveRef.current.onHoverCell(null);
    };

    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointerleave', onPointerLeave);

    // Frame Update & Software-WebGL Paced Render Loop
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let animClock = 0;
    let lastDrawTs = performance.now();
    let lastWaterEval: SerializedEvaluation | null = null;
    let lastWaterFrame = -1;
    let lastShowWater = true;
    let lastShowMax = false;
    let lastPhase = '';

    // Precompute smoothed cumMax buffer whenever a new evaluation arrives
    let cachedCumMax: Float32Array | null = null;
    let cachedCumEval: SerializedEvaluation | null = null;

    const canBuildOnCell = (row: number, col: number, tool: SiegeTool): boolean => {
      const live = liveRef.current;
      if (tool === 'orbit') return true;
      if (tool === 'erase') return `${row},${col}` in live.defences;
      const s = baseWorld.surface[row * nx + col];
      if (s === 'water') return false;
      if (baseWorld.buildings.some((b) => b.row === row && b.col === col)) return false;
      const key = `${row},${col}`;
      if (key in live.defences) return false;
      if (live.funds < live.toolCosts[tool]) return false;
      return true;
    };

    const drawFrame = (dt: number) => {
      const live = liveRef.current;

      if (presetTargetRef.current.active) {
        const tgt = presetTargetRef.current;
        cam.position.x = THREE.MathUtils.damp(cam.position.x, tgt.pos.x, 8, dt);
        cam.position.y = THREE.MathUtils.damp(cam.position.y, tgt.pos.y, 8, dt);
        cam.position.z = THREE.MathUtils.damp(cam.position.z, tgt.pos.z, 8, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, tgt.target.x, 8, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, tgt.target.y, 8, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, tgt.target.z, 8, dt);
        cam.zoom = THREE.MathUtils.damp(cam.zoom, tgt.zoom, 8, dt);
        cam.updateProjectionMatrix();
        if (
          cam.position.distanceTo(tgt.pos) < 0.08 &&
          controls.target.distanceTo(tgt.target) < 0.03 &&
          Math.abs(cam.zoom - tgt.zoom) < 0.01
        ) {
          cam.position.copy(tgt.pos);
          controls.target.copy(tgt.target);
          cam.zoom = tgt.zoom;
          cam.updateProjectionMatrix();
          tgt.active = false;
        }
      }

      controls.update();

      // Landmark beacon gentle float
      for (let i = 0; i < landmarkBeacons.length; i++) {
        const crown = landmarkBeacons[i];
        crown.position.y = (crown.userData.baseY as number) + Math.sin(animClock * 2.5 + i * 1.4) * 0.06;
        crown.rotation.y = animClock * 1.1;
      }

      // Hover cursor ring color & position
      if (live.hoverCell && live.phase === 'BUILD') {
        const { row, col } = live.hoverCell;
        const idx = row * nx + col;
        hoverRing.position.set(col - nx / 2 + 0.5, currentBedM[idx] * yScale + 0.05, row - ny / 2 + 0.5);
        const ok = canBuildOnCell(row, col, live.activeTool);
        hoverRingMat.color.setHex(
          live.activeTool === 'orbit' ? 0xf0be5a : ok ? 0x5adc78 : 0xe65046
        );
        hoverRing.visible = true;
      } else {
        hoverRing.visible = false;
      }

      // Flood Risk Forecast Overlay & Blueprint Ghost Guides (BUILD phase)
      const showRisk = live.phase === 'BUILD' && live.showRiskOverlay && Boolean(live.riskGrid);
      riskInst.visible = showRisk;
      if (showRisk && live.riskGrid && live.riskGrid !== lastRiskRef) {
        lastRiskRef = live.riskGrid;
        for (let r = 0; r < ny; r++) {
          for (let c = 0; c < nx; c++) {
            const idx = r * nx + c;
            const d = live.riskGrid[idx];
            const surf = baseWorld.surface[idx];
            if (d >= 0.04 && surf !== 'water') {
              _pos.set(c - nx / 2 + 0.5, currentBedM[idx] * yScale + 0.03, r - ny / 2 + 0.5);
              _quat.identity();
              _scale.set(1, 1, 1);
              _mat4.compose(_pos, _quat, _scale);
              riskInst.setMatrixAt(idx, _mat4);
              if (d >= 0.25) _color.setHex(0xeb4628);
              else if (d >= 0.12) _color.setHex(0xf08830);
              else _color.setHex(0xf0c050);
              riskInst.setColorAt(idx, _color);
            } else {
              _scale.set(0, 0, 0);
              _mat4.compose(_pos, _quat.identity(), _scale);
              riskInst.setMatrixAt(idx, _mat4);
            }
          }
        }
        riskInst.instanceMatrix.needsUpdate = true;
        if (riskInst.instanceColor) riskInst.instanceColor.needsUpdate = true;
      }

      const showGhosts =
        live.phase === 'BUILD' && live.showBlueprints && live.suggestedPlans.length > 0;
      ghostInst.visible = showGhosts;
      if (showGhosts) {
        const gKey = live.suggestedPlans
          .slice(0, GHOST_POOL)
          .map((p) => `${p.row},${p.col}:${p.kind}`)
          .join('|');
        if (gKey !== lastGhostKey) {
          lastGhostKey = gKey;
          for (let i = 0; i < GHOST_POOL; i++) {
            if (i < live.suggestedPlans.length) {
              const p = live.suggestedPlans[i];
              const idx = p.row * nx + p.col;
              const gy = currentBedM[idx] * yScale + 0.02;
              _pos.set(p.col - nx / 2 + 0.5, gy, p.row - ny / 2 + 0.5);
              _quat.identity();
              _scale.set(1, p.kind === 'barrier' ? 1.15 : 0.45, 1);
              _mat4.compose(_pos, _quat, _scale);
              ghostInst.setMatrixAt(i, _mat4);
              if (p.kind === 'barrier') _color.setHex(0xf5ca62);
              else if (p.kind === 'drain') _color.setHex(0x46d8ff);
              else _color.setHex(0x48e5a8);
              ghostInst.setColorAt(i, _color);
            } else {
              _scale.set(0, 0, 0);
              _mat4.compose(_pos, _quat.identity(), _scale);
              ghostInst.setMatrixAt(i, _mat4);
            }
          }
          ghostInst.instanceMatrix.needsUpdate = true;
          if (ghostInst.instanceColor) ghostInst.instanceColor.needsUpdate = true;
        }
      }

      // Breach ring highlight
      if (live.breachCell && (live.phase === 'IMPACT' || live.phase === 'DRAFT' || live.phase === 'VICTORY' || live.phase === 'DEFEAT')) {
        const { row, col } = live.breachCell;
        const idx = row * nx + col;
        breachRing.position.set(col - nx / 2 + 0.5, currentBedM[idx] * yScale + 0.06, row - ny / 2 + 0.5);
        breachRing.visible = true;
      } else {
        breachRing.visible = false;
      }

      // RECON Swarm Probes
      const showRecon = live.phase === 'RECON' && live.swarmProgress?.particles;
      probeInst.visible = Boolean(showRecon);
      beamLines.visible = Boolean(showRecon);
      gbestRing.visible = Boolean(showRecon && live.swarmProgress?.gbestColNorm !== undefined);
      gbestPillar.visible = gbestRing.visible;

      if (showRecon && live.swarmProgress?.particles) {
        const particles = live.swarmProgress.particles;
        const bestDmg = Math.max(1, live.swarmProgress.best);
        const count = Math.min(PROBE_POOL, particles.length);
        for (let i = 0; i < PROBE_POOL; i++) {
          const bOff = i * 6;
          if (i >= count) {
            _scale.set(0, 0, 0);
            _pos.set(0, -99, 0);
            _mat4.compose(_pos, _quat.identity(), _scale);
            probeInst.setMatrixAt(i, _mat4);
            beamPositions[bOff] = 0;
            beamPositions[bOff + 1] = -99;
            beamPositions[bOff + 2] = 0;
            beamPositions[bOff + 3] = 0;
            beamPositions[bOff + 4] = -99;
            beamPositions[bOff + 5] = 0;
            continue;
          }
          const pt = particles[i];
          const cClamped = Math.max(-0.18, Math.min(1.18, pt.colNorm));
          const rClamped = Math.max(-0.18, Math.min(1.18, pt.rowNorm));
          const wx = (cClamped - 0.5) * nx;
          const wz = (rClamped - 0.5) * ny;
          const colIdx = Math.max(0, Math.min(nx - 1, Math.floor(cClamped * nx)));
          const rowIdx = Math.max(0, Math.min(ny - 1, Math.floor(rClamped * ny)));
          const groundY = currentBedM[rowIdx * nx + colIdx] * yScale;
          const hoverY = groundY + 7.2 + Math.sin(animClock * 4.2 + i * 0.65) * 0.45;

          const sev = Math.min(1, Math.max(0, pt.damage / bestDmg));
          _pos.set(wx, hoverY, wz);
          _quat.identity();
          const pScale = 0.8 + sev * 0.55;
          _scale.set(pScale, pScale, pScale);
          _mat4.compose(_pos, _quat, _scale);
          probeInst.setMatrixAt(i, _mat4);

          if (sev > 0.78) _color.setHex(0xeb4628);
          else if (sev > 0.45) _color.setHex(0xf0be5a);
          else _color.setHex(0x64c4ff);
          probeInst.setColorAt(i, _color);

          beamPositions[bOff] = wx;
          beamPositions[bOff + 1] = hoverY - 0.25;
          beamPositions[bOff + 2] = wz;
          beamPositions[bOff + 3] = wx;
          beamPositions[bOff + 4] = groundY + 0.05;
          beamPositions[bOff + 5] = wz;
        }
        probeInst.instanceMatrix.needsUpdate = true;
        if (probeInst.instanceColor) probeInst.instanceColor.needsUpdate = true;
        beamGeo.attributes.position.needsUpdate = true;

        if (
          live.swarmProgress.gbestColNorm !== undefined &&
          live.swarmProgress.gbestRowNorm !== undefined
        ) {
          const gc = Math.max(-0.15, Math.min(1.15, live.swarmProgress.gbestColNorm));
          const gr = Math.max(-0.15, Math.min(1.15, live.swarmProgress.gbestRowNorm));
          const gx = (gc - 0.5) * nx;
          const gz = (gr - 0.5) * ny;
          const colIdx = Math.max(0, Math.min(nx - 1, Math.floor(gc * nx)));
          const rowIdx = Math.max(0, Math.min(ny - 1, Math.floor(gr * ny)));
          const gy = currentBedM[rowIdx * nx + colIdx] * yScale;
          gbestRing.position.set(gx, gy + 0.08, gz);
          gbestRing.rotation.z = animClock * 1.4;
          gbestPillar.position.set(gx, gy + 3.8, gz);
        }
      }

      // Stepped Impact Water Playback (hidden < 0.02 m)
      const showImpactWater =
        (live.phase === 'IMPACT' || live.phase === 'DRAFT' || live.phase === 'VICTORY' || live.phase === 'DEFEAT') &&
        Boolean(live.evalResult);

      waterInst.visible = showImpactWater && live.showWater;
      tierRimInst.visible = showImpactWater && live.showWater;
      maxExtInst.visible = showImpactWater && live.showMaxExtent;

      if (showImpactWater && live.evalResult) {
        const ev = live.evalResult;
        if (cachedCumEval !== ev) {
          cachedCumEval = ev;
          cachedCumMax = new Float32Array(ev.nFrames * cellCount);
          for (let i = 0; i < cellCount; i++) cachedCumMax[i] = ev.frames[i];
          for (let f = 1; f < ev.nFrames; f++) {
            const pOff = (f - 1) * cellCount;
            const cOff = f * cellCount;
            for (let i = 0; i < cellCount; i++) {
              const v = ev.frames[cOff + i];
              const pv = cachedCumMax[pOff + i];
              cachedCumMax[cOff + i] = v > pv ? v : pv;
            }
          }
        }

        const clampedF = Math.max(0, Math.min(ev.nFrames - 1, live.frameIdx));
        const fOff = clampedF * cellCount;

        if (
          ev !== lastWaterEval ||
          clampedF !== lastWaterFrame ||
          live.showWater !== lastShowWater ||
          live.showMaxExtent !== lastShowMax ||
          live.phase !== lastPhase
        ) {
          lastWaterEval = ev;
          lastWaterFrame = clampedF;
          lastShowWater = live.showWater;
          lastShowMax = live.showMaxExtent;
          lastPhase = live.phase;

          for (let r = 0; r < ny; r++) {
            for (let c = 0; c < nx; c++) {
              const idx = r * nx + c;
              const d = ev.frames[fOff + idx];
              const bedY = currentBedM[idx] * yScale;
              const gx = c - nx / 2 + 0.5;
              const gz = r - ny / 2 + 0.5;

              const tier = live.showWater ? waterTierForDepth(d) : null;
              if (tier) {
                const hVis = Math.max(d * yScale, 0.018);
                _pos.set(gx, bedY, gz);
                _quat.identity();
                _scale.set(1, hVis, 1);
                _mat4.compose(_pos, _quat, _scale);
                waterInst.setMatrixAt(idx, _mat4);
                _color.setHex(tier.hex);
                waterInst.setColorAt(idx, _color);

                if (d >= 0.3) {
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
                _scale.set(0, 0, 0);
                _mat4.compose(_pos, _quat, _scale);
                waterInst.setMatrixAt(idx, _mat4);
                tierRimInst.setMatrixAt(idx, _mat4);
              }

              if (live.showMaxExtent && cachedCumMax) {
                const cm = cachedCumMax[fOff + idx];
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
          if (live.showMaxExtent) maxExtInst.instanceMatrix.needsUpdate = true;
        }

        // Rain streaks & splashes during active storm frames
        const spriteStep = Math.floor(animClock * 6) % 4;
        for (const dd of drainDecals) {
          const wet = ev.frames[fOff + dd.cellIdx] > 0.02;
          dd.mat.map = sharedAssets.drainFrames[wet ? spriteStep : 0];
        }
        for (const pd of pondDecals) {
          pd.mat.map = sharedAssets.pondFrames[spriteStep];
        }

        const timeS = clampedF * P.frame_interval_s;
        const activeRain = live.phase === 'IMPACT' && timeS <= P.storm_duration_s && live.blockIdx !== null;
        rainLines.visible = activeRain;
        if (activeRain) {
          const activeDrops = 110;
          const fallSpeed = 2.6;
          for (let s = 0; s < RAIN_DROP_COUNT; s++) {
            const o = s * 6;
            if (s >= activeDrops) {
              rainPositions[o + 1] = -999;
              rainPositions[o + 4] = -999;
              continue;
            }
            const seed = rainSeeds[s];
            const r = Math.floor(seed.cellIdx / nx);
            const c = seed.cellIdx % nx;
            const gx = c - nx / 2 + 0.5 + seed.ox * 0.85;
            const gz = r - ny / 2 + 0.5 + seed.oz * 0.85;
            const bY = currentBedM[seed.cellIdx] * yScale;
            const prog = (animClock * fallSpeed + seed.phase) % 1;
            const topY = bY + (1 - prog) * 14.0;
            const botY = Math.max(bY, topY - 0.85);
            rainPositions[o] = gx;
            rainPositions[o + 1] = topY;
            rainPositions[o + 2] = gz;
            rainPositions[o + 3] = gx - 0.14;
            rainPositions[o + 4] = botY;
            rainPositions[o + 5] = gz + 0.1;
          }
          rainGeo.attributes.position.needsUpdate = true;
          for (let s = 0; s < SPLASH_POOL; s++) {
            const sp = splashSprites[s];
            const seed = rainSeeds[s * 5];
            const r = Math.floor(seed.cellIdx / nx);
            const c = seed.cellIdx % nx;
            const d = ev.frames[fOff + seed.cellIdx];
            const y = (currentBedM[seed.cellIdx] + Math.max(0, d)) * yScale + 0.08;
            const phaseProg = (animClock * 3.8 + seed.phase) % 1;
            const fIdx = Math.min(2, Math.floor(phaseProg * 3)) as 0 | 1 | 2;
            (sp.material as THREE.SpriteMaterial).map = sharedAssets.splashFrames[fIdx];
            sp.position.set(c - nx / 2 + 0.5 + seed.ox * 0.6, y, r - ny / 2 + 0.5 + seed.oz * 0.6);
            sp.visible = true;
          }
        } else {
          for (const sp of splashSprites) sp.visible = false;
        }
      } else {
        rainLines.visible = false;
        for (const sp of splashSprites) sp.visible = false;
        const spriteStep = Math.floor(animClock * 3) % 4;
        for (const dd of drainDecals) dd.mat.map = sharedAssets.drainFrames[0];
        for (const pd of pondDecals) pd.mat.map = sharedAssets.pondFrames[spriteStep];
      }

      renderer.render(scene, cam);
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (sync && state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const needsContinuousAnimation = () => {
      const live = liveRef.current;
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (presetTargetRef.current.active) return true;
      if (live.phase === 'RECON') return true;
      if (live.phase === 'IMPACT' && live.playing) return true;
      if (!prefersReduced && landmarkBeacons.length > 0 && live.phase === 'BUILD') return true;
      return false;
    };

    function scheduleNextLoop() {
      if (disposed || !needsContinuousAnimation()) return;
      if (isSoftwareGl) afterDraw(loopTick);
      else frameId = requestAnimationFrame(loopTick);
    }

    function loopTick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastDrawTs) / 1000, 0.1);
      lastDrawTs = now;
      animClock += dt;
      drawFrame(dt);
      if (needsContinuousAnimation()) {
        scheduleNextLoop();
      } else {
        renderBusy = false;
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min((now - lastDrawTs) / 1000, 0.1);
        lastDrawTs = now;
        animClock += dt;
        drawFrame(dt);
        const done = () => {
          renderBusy = false;
          if (disposed) return;
          if (needsContinuousAnimation()) {
            renderBusy = true;
            scheduleNextLoop();
          } else if (renderDirty) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    requestRenderRef.current = requestRender;
    controls.addEventListener('change', requestRender);
    requestRender();

    return () => {
      disposed = true;
      requestRenderRef.current = null;
      rebuildDefencesRef.current = null;
      updateControlsModeRef.current = null;
      updateRoofsRef.current = null;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      for (const d of defenceDisposables) d.dispose();
      terrainMesh.geometry.dispose();
      for (const d of baseDisposables) d.dispose();
      sharedAssets.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [baseWorld]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div
        ref={mountRef}
        style={{
          width: '100%',
          height: '100%',
          cursor:
            phase !== 'BUILD' || activeTool === 'orbit'
              ? 'grab'
              : activeTool === 'erase'
                ? 'not-allowed'
                : 'crosshair',
        }}
      />
      {contextLost && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: '#181a20',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#e1e4eb',
            padding: 24,
            textAlign: 'center',
          }}
        >
          WebGL rendering context paused. Reload or return to map select to restore the 3D diorama.
        </div>
      )}
    </div>
  );
}
