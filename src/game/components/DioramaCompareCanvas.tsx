import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ReplayBundle } from '../../replay/schema';
import {
  buildLayoutDioramaScene,
  createSharedDioramaAssets,
  VERTICAL_EXAGGERATION,
  type LayoutSceneHandle,
} from '../diorama/sceneBuilder';

export type CameraPreset = 'iso' | 'top';

export interface DioramaLayerFlags {
  water: boolean;
  maxExtent: boolean;
  footprint: boolean;
  diffHighlights: boolean;
  pixelEffects: boolean;
}

interface DioramaCompareCanvasProps {
  bundle: ReplayBundle;
  frameIdx: number;
  blockIdx: number | null;
  playing: boolean;
  cameraPreset: CameraPreset;
  resetSignal: number;
  layers: DioramaLayerFlags;
  hoverCell: { row: number; col: number } | null;
  pinnedCell: { row: number; col: number } | null;
  onHoverCell: (cell: { row: number; col: number } | null) => void;
  onPinCell: (cell: { row: number; col: number } | null) => void;
  onUserOrbit?: () => void;
}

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

export function DioramaCompareCanvas({
  bundle,
  frameIdx,
  blockIdx,
  playing,
  cameraPreset,
  resetSignal,
  layers,
  hoverCell,
  pinnedCell,
  onHoverCell,
  onPinCell,
  onUserOrbit,
}: DioramaCompareCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [contextLost, setContextLost] = useState(false);

  // Mutable ref state read cleanly inside WebGL render loop without tearing down renderer
  const liveRef = useRef({
    frameIdx,
    blockIdx,
    playing,
    cameraPreset,
    layers,
    hoverCell,
    pinnedCell,
    onHoverCell,
    onPinCell,
    onUserOrbit,
  });
  liveRef.current = {
    frameIdx,
    blockIdx,
    playing,
    cameraPreset,
    layers,
    hoverCell,
    pinnedCell,
    onHoverCell,
    onPinCell,
    onUserOrbit,
  };

  const requestRenderRef = useRef<(() => void) | null>(null);
  const presetTargetRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
    zoom: number;
  }>({
    active: false,
    pos: new THREE.Vector3(-24, 34, 34),
    target: new THREE.Vector3(0, 0, 0),
    zoom: 1,
  });

  // Trigger camera transition when preset or resetSignal changes
  useEffect(() => {
    const midY = 0.6;
    if (cameraPreset === 'top') {
      presetTargetRef.current = {
        active: true,
        pos: new THREE.Vector3(0, 56, 0.08),
        target: new THREE.Vector3(0, midY, 0),
        zoom: 1.04,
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

  // Trigger redraw when props mutate while paused
  useEffect(() => {
    requestRenderRef.current?.();
  }, [frameIdx, blockIdx, playing, layers, hoverCell, pinnedCell]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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
    renderer.setScissorTest(true);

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

    // Procedural studio environment map
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    const envMap = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const sharedAssets = createSharedDioramaAssets();

    const handleA: LayoutSceneHandle = buildLayoutDioramaScene({
      bundle,
      layout: bundle.layoutA,
      side: 'A',
      envMap,
      sharedAssets,
      isSoftwareGl,
    });
    const handleB: LayoutSceneHandle = buildLayoutDioramaScene({
      bundle,
      layout: bundle.layoutB,
      side: 'B',
      envMap,
      sharedAssets,
      isSoftwareGl,
    });

    // Orthographic synced cameras (frustum sized cleanly around 40x40 diorama)
    const frustumSize = 46;
    const camA = new THREE.OrthographicCamera(-23, 23, 23, -23, 0.5, 250);
    const camB = new THREE.OrthographicCamera(-23, 23, 23, -23, 0.5, 250);
    camA.position.set(-22, 34, 34);
    camA.lookAt(0, 0.6, 0);
    camB.position.copy(camA.position);
    camB.quaternion.copy(camA.quaternion);

    const controls = new OrbitControls(camA, canvas);
    controls.target.set(0, 0.6, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.minZoom = 0.55;
    controls.maxZoom = 3.5;
    controls.minPolarAngle = 0.002;
    controls.maxPolarAngle = Math.PI * 0.44;
    controls.update();

    controls.addEventListener('start', () => {
      presetTargetRef.current.active = false;
      liveRef.current.onUserOrbit?.();
    });

    let width = Math.max(container.clientWidth, 320);
    let height = Math.max(container.clientHeight, 240);

    const updateSizes = () => {
      width = Math.max(container.clientWidth, 320);
      height = Math.max(container.clientHeight, 240);
      renderer.setSize(width, height, false);

      const halfW = Math.max(1, Math.floor(width / 2));
      const aspect = halfW / height;
      for (const cam of [camA, camB]) {
        cam.left = (-frustumSize * aspect) / 2;
        cam.right = (frustumSize * aspect) / 2;
        cam.top = frustumSize / 2;
        cam.bottom = -frustumSize / 2;
        cam.updateProjectionMatrix();
      }
    };
    updateSizes();

    if (!isSoftwareGl) {
      renderer.compile(handleA.scene, camA);
      renderer.compile(handleB.scene, camB);
    }

    const resizeObserver = new ResizeObserver(() => {
      updateSizes();
      requestRender();
    });
    resizeObserver.observe(container);

    // Raycasting helpers (zero allocation per pointermove)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const ndc = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverTs = 0;

    const pickCellFromPointer = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const localX = clientX - rect.left;
      const localY = clientY - rect.top;
      const halfW = rect.width / 2;
      const isRight = localX >= halfW;
      const vpLeft = isRight ? halfW : 0;
      const vpW = Math.max(1, halfW);

      ndc.x = ((localX - vpLeft) / vpW) * 2 - 1;
      ndc.y = -(localY / Math.max(1, rect.height)) * 2 + 1;

      const cam = isRight ? camB : camA;
      const targetHandle = isRight ? handleB : handleA;
      raycaster.layers.enable(0);
      raycaster.setFromCamera(ndc, cam);
      const hits = raycaster.intersectObjects(
        [targetHandle.terrainMesh, targetHandle.raycastProxy],
        false
      );
      if (hits.length === 0) return null;

      const hit = hits[0];
      const p = hit.point.clone();
      if (hit.face) {
        p.addScaledVector(hit.face.normal, -0.02);
      }
      const col = Math.floor(p.x + bundle.nx / 2);
      const row = Math.floor(p.z + bundle.ny / 2);
      if (row < 0 || row >= bundle.ny || col < 0 || col >= bundle.nx) return null;
      return { row, col };
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };
    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastHoverTs < 30) return;
      lastHoverTs = now;
      if (e.buttons !== 0) return;
      const cell = pickCellFromPointer(e.clientX, e.clientY);
      liveRef.current.onHoverCell(cell);
    };
    const onPointerLeave = () => {
      liveRef.current.onHoverCell(null);
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6 || e.button !== 0) return;
      const cell = pickCellFromPointer(e.clientX, e.clientY);
      if (!cell) return;
      const prev = liveRef.current.pinnedCell;
      if (prev && prev.row === cell.row && prev.col === cell.col) {
        liveRef.current.onPinCell(null);
      } else {
        liveRef.current.onPinCell(cell);
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerup', onPointerUp);

    // Synced dual-viewport render pass + software-WebGL afterDraw pacing
    let frameId = 0;
    let disposed = false;
    let renderBusy = false;
    let renderDirty = false;
    let animClock = 0;
    let lastDrawTs = performance.now();
    const yScale = VERTICAL_EXAGGERATION / bundle.metresPerTile;

    const placeCursorRing = (
      ring: THREE.Mesh,
      cell: { row: number; col: number } | null,
      bedM: Float32Array
    ) => {
      if (!cell) {
        ring.visible = false;
        return;
      }
      const idx = cell.row * bundle.nx + cell.col;
      ring.position.set(
        cell.col - bundle.nx / 2 + 0.5,
        bedM[idx] * yScale + 0.045,
        cell.row - bundle.ny / 2 + 0.5
      );
      ring.visible = true;
    };

    const drawBothViewports = (dt: number) => {
      const live = liveRef.current;

      // Damped camera preset glide (cancels on arrival)
      if (presetTargetRef.current.active) {
        const tgt = presetTargetRef.current;
        camA.position.x = THREE.MathUtils.damp(camA.position.x, tgt.pos.x, 8, dt);
        camA.position.y = THREE.MathUtils.damp(camA.position.y, tgt.pos.y, 8, dt);
        camA.position.z = THREE.MathUtils.damp(camA.position.z, tgt.pos.z, 8, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, tgt.target.x, 8, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, tgt.target.y, 8, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, tgt.target.z, 8, dt);
        camA.zoom = THREE.MathUtils.damp(camA.zoom, tgt.zoom, 8, dt);
        camA.updateProjectionMatrix();

        if (
          camA.position.distanceTo(tgt.pos) < 0.08 &&
          controls.target.distanceTo(tgt.target) < 0.03 &&
          Math.abs(camA.zoom - tgt.zoom) < 0.01
        ) {
          camA.position.copy(tgt.pos);
          controls.target.copy(tgt.target);
          camA.zoom = tgt.zoom;
          camA.updateProjectionMatrix();
          tgt.active = false;
        }
      }

      controls.update();

      // Mirror camera A strictly onto camera B
      camB.position.copy(camA.position);
      camB.quaternion.copy(camA.quaternion);
      camB.zoom = camA.zoom;
      camB.updateProjectionMatrix();

      placeCursorRing(handleA.hoverRing, live.hoverCell, bundle.layoutA.bedOffsetM);
      placeCursorRing(handleB.hoverRing, live.hoverCell, bundle.layoutB.bedOffsetM);
      placeCursorRing(handleA.pinnedRing, live.pinnedCell, bundle.layoutA.bedOffsetM);
      placeCursorRing(handleB.pinnedRing, live.pinnedCell, bundle.layoutB.bedOffsetM);

      handleA.updateDynamicFrame(live.frameIdx, animClock, live.blockIdx, live.layers);
      handleB.updateDynamicFrame(live.frameIdx, animClock, live.blockIdx, live.layers);

      const halfW = Math.floor(width / 2);
      const rightW = width - halfW;

      // Left viewport: Layout A
      renderer.setViewport(0, 0, halfW, height);
      renderer.setScissor(0, 0, halfW, height);
      renderer.render(handleA.scene, camA);

      // Right viewport: Layout B
      renderer.setViewport(halfW, 0, rightW, height);
      renderer.setScissor(halfW, 0, rightW, height);
      renderer.render(handleB.scene, camB);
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
      if (live.playing) return true;
      if (!prefersReduced && (live.layers.pixelEffects || live.layers.diffHighlights)) {
        return true;
      }
      return false;
    };

    function scheduleNextLoop() {
      if (disposed) return;
      if (!needsContinuousAnimation()) return;
      if (isSoftwareGl) {
        afterDraw(loopTick);
      } else {
        frameId = requestAnimationFrame(loopTick);
      }
    }

    function loopTick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min((now - lastDrawTs) / 1000, 0.1);
      lastDrawTs = now;
      animClock += dt;
      drawBothViewports(dt);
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
        drawBothViewports(dt);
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
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      handleA.dispose();
      handleB.dispose();
      sharedAssets.dispose();
      envTarget.dispose();
      renderer.dispose();
    };
  }, [bundle]);

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden' }}>
      <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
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
          WebGL rendering context paused. Reload or switch layouts to restore 3D viewports.
        </div>
      )}
    </div>
  );
}
