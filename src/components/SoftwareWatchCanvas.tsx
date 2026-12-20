'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  STRAP_COLORS,
  StrapColorId,
} from '@/types/watch';
import type { ModelTelemetry } from '@/components/WatchCanvas';

interface SoftwareWatchCanvasProps {
  strapColor: StrapColorId;
  isXRay: boolean;
  activePreset: CameraPresetId;
  presetNonce: number;
  autoRotateUserEnabled: boolean;
  onModelLoaded?: (telemetry: ModelTelemetry) => void;
}

type MeshRole =
  | 'strap'
  | 'dial'
  | 'glass'
  | 'cyan'
  | 'polished_ti'
  | 'brushed_ti'
  | 'ceramic';

interface SampledTexture {
  width: number;
  height: number;
  data: Uint8ClampedArray;
}

interface ParsedMesh {
  name: string;
  role: MeshRole;
  isOuterShell: boolean;
  isSecondHand: boolean;
  pivot: [number, number, number];
  positions: Float32Array; // World-baked (or pivot-local for second hand) xyz
  normals: Float32Array;
  uvs: Float32Array | null;
  indices: Uint32Array;
  albedoTex: SampledTexture | null;
  emissiveTex: SampledTexture | null;
  // Per-frame scratch buffers
  projX: Float32Array;
  projY: Float32Array;
  projZ: Float32Array;
  projW: Float32Array;
  litR: Float32Array;
  litG: Float32Array;
  litB: Float32Array;
  litA: Float32Array;
}

function extractTexture(tex: THREE.Texture | null | undefined, maxDim = 1024): SampledTexture | null {
  if (!tex || !tex.image) return null;
  const img = tex.image as HTMLImageElement | ImageBitmap | HTMLCanvasElement;
  const rawW = (img as { width?: number }).width ?? 0;
  const rawH = (img as { height?: number }).height ?? 0;
  if (rawW <= 0 || rawH <= 0) return null;

  const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
  const w = Math.max(1, Math.round(rawW * scale));
  const h = Math.max(1, Math.round(rawH * scale));

  try {
    const off = document.createElement('canvas');
    off.width = w;
    off.height = h;
    const ctx = off.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    return { width: w, height: h, data: imgData.data };
  } catch {
    return null;
  }
}

function classifyMeshRole(name: string): MeshRole {
  if (name === 'Watch_Strap_Silicone') return 'strap';
  if (name === 'Watch_Dial_OLED') return 'dial';
  if (name === 'Watch_Crystal_Glass') return 'glass';
  if (
    name === 'Watch_Crown_Accent' ||
    name === 'Watch_Indices_Lume' ||
    name === 'Watch_Biometric_LEDs' ||
    name === 'Watch_Hand_Second'
  ) {
    return 'cyan';
  }
  if (
    name === 'Watch_Crown_Knurled' ||
    name === 'Watch_Side_Button' ||
    name === 'Watch_Indices_Titanium' ||
    name === 'Watch_Hand_Hour' ||
    name === 'Watch_Hand_Minute' ||
    name === 'Watch_Center_Pinion'
  ) {
    return 'polished_ti';
  }
  if (name === 'Watch_Back_Sensor_Dome' || name === 'Watch_Rehaut_Ceramic') {
    return 'ceramic';
  }
  return 'brushed_ti';
}

function hexToRgb01(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

export default function SoftwareWatchCanvas({
  strapColor,
  isXRay,
  activePreset,
  presetNonce,
  autoRotateUserEnabled,
  onModelLoaded,
}: SoftwareWatchCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loadingProgress, setLoadingProgress] = useState<number>(0);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  const meshesRef = useRef<ParsedMesh[]>([]);
  const isXRayRef = useRef<boolean>(isXRay);
  const autoRotateRef = useRef<boolean>(autoRotateUserEnabled);
  const targetStrapRgbRef = useRef<[number, number, number]>(hexToRgb01('#202530'));
  const currentStrapRgbRef = useRef<[number, number, number]>(hexToRgb01('#202530'));

  // Spherical orbit camera state
  const camStateRef = useRef({
    theta: 0.045,
    phi: 1.54,
    radius: 5.34,
    target: [0.05, -0.02, 0.22] as [number, number, number],
    desiredTheta: 0.045,
    desiredPhi: 1.54,
    desiredRadius: 5.34,
    desiredTarget: [0.05, -0.02, 0.22] as [number, number, number],
    isTransitioning: false,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    holdUntil: 0,
  });

  useEffect(() => {
    isXRayRef.current = isXRay;
  }, [isXRay]);

  useEffect(() => {
    autoRotateRef.current = autoRotateUserEnabled;
  }, [autoRotateUserEnabled]);

  useEffect(() => {
    const selected = STRAP_COLORS.find((s) => s.id === strapColor) ?? STRAP_COLORS[0];
    targetStrapRgbRef.current = hexToRgb01(selected.meshHex);
  }, [strapColor]);

  useEffect(() => {
    const preset = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];
    const dx = preset.position[0] - preset.target[0];
    const dy = preset.position[1] - preset.target[1];
    const dz = preset.position[2] - preset.target[2];
    const r = Math.hypot(dx, dy, dz);
    const phi = Math.acos(Math.min(0.98, Math.max(-0.98, dy / Math.max(0.001, r))));
    const theta = Math.atan2(dx, dz);

    const st = camStateRef.current;
    // Shortest angular delta for smooth azimuth transition
    let deltaTheta = theta - st.theta;
    while (deltaTheta > Math.PI) deltaTheta -= Math.PI * 2;
    while (deltaTheta < -Math.PI) deltaTheta += Math.PI * 2;

    st.desiredTheta = st.theta + deltaTheta;
    st.desiredPhi = phi;
    st.desiredRadius = r;
    st.desiredTarget = [...preset.target];
    st.isTransitioning = true;
    if (presetNonce > 0) {
      st.holdUntil = performance.now() + (activePreset === 'front' ? 1400 : 5500);
    }
  }, [activePreset, presetNonce]);

  // Load /models/watch.glb using pure-JS GLTFLoader (requires zero WebGL)
  useEffect(() => {
    let cancelled = false;
    const loader = new GLTFLoader();

    loader.load(
      '/models/watch.glb',
      (gltf) => {
        if (cancelled) return;
        gltf.scene.updateMatrixWorld(true);

        const parsed: ParsedMesh[] = [];
        let meshCount = 0;
        let vertCount = 0;
        let triCount = 0;

        const tmpPos = new THREE.Vector3();
        const tmpNorm = new THREE.Vector3();
        const normalMat = new THREE.Matrix3();

        gltf.scene.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const mesh = obj as THREE.Mesh;
          const geom = mesh.geometry;
          if (!geom || !geom.attributes.position) return;

          meshCount += 1;
          const posAttr = geom.attributes.position;
          const normAttr = geom.attributes.normal;
          const uvAttr = geom.attributes.uv;
          const vCount = posAttr.count;
          vertCount += vCount;

          const isSecondHand = mesh.name === 'Watch_Hand_Second';
          const worldMat = mesh.matrixWorld;
          normalMat.getNormalMatrix(worldMat);

          const pivotVec = new THREE.Vector3();
          pivotVec.setFromMatrixPosition(worldMat);

          const positions = new Float32Array(vCount * 3);
          const normals = new Float32Array(vCount * 3);
          const uvs = uvAttr ? new Float32Array(vCount * 2) : null;

          for (let i = 0; i < vCount; i++) {
            tmpPos.fromBufferAttribute(posAttr, i);
            if (!isSecondHand) {
              tmpPos.applyMatrix4(worldMat);
            }
            positions[i * 3] = tmpPos.x;
            positions[i * 3 + 1] = tmpPos.y;
            positions[i * 3 + 2] = tmpPos.z;

            if (normAttr) {
              tmpNorm.fromBufferAttribute(normAttr, i);
              if (!isSecondHand) {
                tmpNorm.applyMatrix3(normalMat).normalize();
              } else {
                tmpNorm.normalize();
              }
              normals[i * 3] = tmpNorm.x;
              normals[i * 3 + 1] = tmpNorm.y;
              normals[i * 3 + 2] = tmpNorm.z;
            } else {
              normals[i * 3 + 2] = 1;
            }

            if (uvs && uvAttr) {
              uvs[i * 2] = uvAttr.getX(i);
              uvs[i * 2 + 1] = uvAttr.getY(i);
            }
          }

          let indices: Uint32Array;
          if (geom.index) {
            const src = geom.index.array;
            indices = new Uint32Array(src.length);
            for (let i = 0; i < src.length; i++) indices[i] = src[i];
          } else {
            indices = new Uint32Array(vCount);
            for (let i = 0; i < vCount; i++) indices[i] = i;
          }
          triCount += Math.round(indices.length / 3);

          const stdMat = Array.isArray(mesh.material)
            ? (mesh.material[0] as THREE.MeshStandardMaterial)
            : (mesh.material as THREE.MeshStandardMaterial);

          const role = classifyMeshRole(mesh.name);
          const albedoTex =
            role === 'dial'
              ? extractTexture(stdMat?.map, 1024)
              : role === 'strap' || role === 'brushed_ti'
              ? extractTexture(stdMat?.map, 256)
              : null;
          const emissiveTex = role === 'dial' ? extractTexture(stdMat?.emissiveMap, 1024) : null;

          const isOuterShell =
            mesh.name === 'Watch_Case_Titanium' ||
            mesh.name === 'Watch_Bezel_Titanium' ||
            mesh.name === 'Watch_Strap_Silicone' ||
            mesh.name === 'Watch_Clasp_Titanium' ||
            mesh.name === 'Watch_Crystal_Glass';

          parsed.push({
            name: mesh.name,
            role,
            isOuterShell,
            isSecondHand,
            pivot: [pivotVec.x, pivotVec.y, pivotVec.z],
            positions,
            normals,
            uvs,
            indices,
            albedoTex,
            emissiveTex,
            projX: new Float32Array(vCount),
            projY: new Float32Array(vCount),
            projZ: new Float32Array(vCount),
            projW: new Float32Array(vCount),
            litR: new Float32Array(vCount),
            litG: new Float32Array(vCount),
            litB: new Float32Array(vCount),
            litA: new Float32Array(vCount),
          });
        });

        // Order opaque meshes first, translucent curved sapphire crystal last
        parsed.sort((a, b) => (a.role === 'glass' ? 1 : 0) - (b.role === 'glass' ? 1 : 0));

        meshesRef.current = parsed;
        setIsLoaded(true);
        if (onModelLoaded) {
          onModelLoaded({ meshes: meshCount, vertices: vertCount, triangles: triCount });
        }
      },
      (evt) => {
        if (!cancelled && evt.total > 0) {
          setLoadingProgress(Math.min(99, Math.round((evt.loaded / evt.total) * 100)));
        }
      },
      (err) => {
        console.error('SoftwareWatchCanvas GLB load error:', err);
      }
    );

    return () => {
      cancelled = true;
    };
  }, [onModelLoaded]);

  // Real-time Z-buffered 3D rasterization & interactive pointer controls
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let lastTime = performance.now();
    const startClock = lastTime;

    let bufW = 0;
    let bufH = 0;
    let imgData: ImageData | null = null;
    let pix32: Uint32Array | null = null;
    let zbuf: Float32Array | null = null;
    const offCanvas = document.createElement('canvas');
    const offCtx = offCanvas.getContext('2d');

    const ensureBuffers = () => {
      const rect = canvas.getBoundingClientRect();
      // Crisp balanced internal raster resolution (~880p max dimension for locked 60fps CPU rasterization)
      const scale = Math.min(1.0, 920 / Math.max(320, Math.max(rect.width, rect.height)));
      const targetW = Math.max(320, Math.round(rect.width * scale));
      const targetH = Math.max(240, Math.round(rect.height * scale));
      if (targetW !== bufW || targetH !== bufH) {
        bufW = targetW;
        bufH = targetH;
        canvas.width = bufW;
        canvas.height = bufH;
        offCanvas.width = bufW;
        offCanvas.height = bufH;
        imgData = ctx.createImageData(bufW, bufH);
        pix32 = new Uint32Array(imgData.data.buffer);
        zbuf = new Float32Array(bufW * bufH);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const st = camStateRef.current;
      st.isDragging = true;
      st.isTransitioning = false;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const st = camStateRef.current;
      if (!st.isDragging) return;
      const dx = e.clientX - st.lastX;
      const dy = e.clientY - st.lastY;
      st.lastX = e.clientX;
      st.lastY = e.clientY;
      st.theta -= dx * 0.0075;
      st.phi = Math.min(Math.PI * 0.88, Math.max(Math.PI * 0.12, st.phi - dy * 0.0075));
    };

    const onPointerUp = (e: PointerEvent) => {
      const st = camStateRef.current;
      if (st.isDragging) {
        st.isDragging = false;
        st.holdUntil = performance.now() + 2600;
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const st = camStateRef.current;
      st.isTransitioning = false;
      st.radius = Math.min(6.8, Math.max(2.15, st.radius + e.deltaY * 0.0028));
      st.holdUntil = performance.now() + 2200;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    // Studio directional light vectors (normalized)
    const lKey = [0.46, 0.72, 0.52]; // Overhead key softbox
    const lFill = [-0.62, 0.35, 0.70]; // Front-left crystal sweep
    const lRim = [0.82, 0.15, -0.55]; // Crown & rear rim kick
    const lCyan = [-0.58, -0.62, 0.52]; // Neon-cyan studio rim accent

    const vpMat = new THREE.Matrix4();
    const eyeVec = new THREE.Vector3();
    const targetVec = new THREE.Vector3();
    const tmpCam = new THREE.PerspectiveCamera(35, 1, 0.15, 35);

    const renderFrame = (now: number) => {
      animId = requestAnimationFrame(renderFrame);
      const delta = Math.min(0.1, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const meshes = meshesRef.current;
      if (meshes.length === 0) return;

      ensureBuffers();
      if (!imgData || !pix32 || !zbuf) return;

      const st = camStateRef.current;
      if (st.isTransitioning && !st.isDragging) {
        const a = 1 - Math.exp(-delta * 5.2);
        st.theta += (st.desiredTheta - st.theta) * a;
        st.phi += (st.desiredPhi - st.phi) * a;
        st.radius += (st.desiredRadius - st.radius) * a;
        st.target[0] += (st.desiredTarget[0] - st.target[0]) * a;
        st.target[1] += (st.desiredTarget[1] - st.target[1]) * a;
        st.target[2] += (st.desiredTarget[2] - st.target[2]) * a;

        if (
          Math.abs(st.desiredTheta - st.theta) < 0.003 &&
          Math.abs(st.desiredPhi - st.phi) < 0.003 &&
          Math.abs(st.desiredRadius - st.radius) < 0.01
        ) {
          st.theta = st.desiredTheta;
          st.phi = st.desiredPhi;
          st.radius = st.desiredRadius;
          st.target = [...st.desiredTarget];
          st.isTransitioning = false;
        }
      } else if (
        autoRotateRef.current &&
        !st.isDragging &&
        !st.isTransitioning &&
        now > st.holdUntil
      ) {
        st.theta += delta * 0.34;
      }

      // Lerp dynamic strap color smoothly
      const strapLerp = 1 - Math.exp(-delta * 8.5);
      const curS = currentStrapRgbRef.current;
      const tgtS = targetStrapRgbRef.current;
      curS[0] += (tgtS[0] - curS[0]) * strapLerp;
      curS[1] += (tgtS[1] - curS[1]) * strapLerp;
      curS[2] += (tgtS[2] - curS[2]) * strapLerp;

      // Subtle floating hover matching R3F <Float>
      const elapsedSec = (now - startClock) / 1000;
      const floatY = Math.sin(elapsedSec * 1.35) * 0.032;

      const sinPhi = Math.sin(st.phi);
      const ex = st.target[0] + st.radius * sinPhi * Math.sin(st.theta);
      const ey = st.target[1] + st.radius * Math.cos(st.phi);
      const ez = st.target[2] + st.radius * sinPhi * Math.cos(st.theta);

      eyeVec.set(ex, ey, ez);
      targetVec.set(st.target[0], st.target[1], st.target[2]);
      tmpCam.aspect = bufW / bufH;
      tmpCam.updateProjectionMatrix();
      tmpCam.position.copy(eyeVec);
      tmpCam.lookAt(targetVec);
      tmpCam.updateMatrixWorld(true);
      vpMat.multiplyMatrices(tmpCam.projectionMatrix, tmpCam.matrixWorldInverse);
      const m = vpMat.elements;

      // Sweep angle for Watch_Hand_Second
      const secAngle = -(elapsedSec * Math.PI * 2) / 60;
      const cosSec = Math.cos(secAngle);
      const sinSec = Math.sin(secAngle);

      const halfW = bufW * 0.5;
      const halfH = bufH * 0.5;
      const xrayMode = isXRayRef.current;

      // Transform & light all vertices
      for (let mi = 0; mi < meshes.length; mi++) {
        const mesh = meshes[mi];
        const pos = mesh.positions;
        const nrm = mesh.normals;
        const vCount = pos.length / 3;
        const role = mesh.role;

        for (let vi = 0; vi < vCount; vi++) {
          const i3 = vi * 3;
          let wx = pos[i3];
          let wy = pos[i3 + 1];
          let wz = pos[i3 + 2];
          let nx = nrm[i3];
          let ny = nrm[i3 + 1];
          const nz = nrm[i3 + 2];

          if (mesh.isSecondHand) {
            const rx = wx * cosSec - wy * sinSec;
            const ry = wx * sinSec + wy * cosSec;
            wx = rx + mesh.pivot[0];
            wy = ry + mesh.pivot[1];
            wz = wz + mesh.pivot[2];
            const rnx = nx * cosSec - ny * sinSec;
            const rny = nx * sinSec + ny * cosSec;
            nx = rnx;
            ny = rny;
          }
          wy += floatY;

          const cx = m[0] * wx + m[4] * wy + m[8] * wz + m[12];
          const cy = m[1] * wx + m[5] * wy + m[9] * wz + m[13];
          const cz = m[2] * wx + m[6] * wy + m[10] * wz + m[14];
          const cw = m[3] * wx + m[7] * wy + m[11] * wz + m[15];

          mesh.projW[vi] = cw;
          if (cw > 0.05) {
            const invW = 1.0 / cw;
            mesh.projX[vi] = (cx * invW + 1.0) * halfW;
            mesh.projY[vi] = (1.0 - cy * invW) * halfH;
            mesh.projZ[vi] = cz * invW;
          } else {
            mesh.projZ[vi] = 2.0;
          }

          if (xrayMode) continue;

          // View vector for studio reflections & Fresnel
          let vx = ex - wx;
          let vy = ey - wy;
          let vz = ez - wz;
          const vLen = Math.hypot(vx, vy, vz) + 1e-6;
          vx /= vLen;
          vy /= vLen;
          vz /= vLen;

          const ndotv = Math.max(0.0, nx * vx + ny * vy + nz * vz);
          const fresnel = Math.pow(1.0 - ndotv, 3.2);

          const diffKey = Math.max(0.0, nx * lKey[0] + ny * lKey[1] + nz * lKey[2]);
          const diffFill = Math.max(0.0, nx * lFill[0] + ny * lFill[1] + nz * lFill[2]);
          const diffRim = Math.max(0.0, nx * lRim[0] + ny * lRim[1] + nz * lRim[2]);
          const diffCyan = Math.max(0.0, nx * lCyan[0] + ny * lCyan[1] + nz * lCyan[2]);

          // Half-vectors for studio softbox specular highlights
          let hx1 = lKey[0] + vx, hy1 = lKey[1] + vy, hz1 = lKey[2] + vz;
          const hl1 = Math.hypot(hx1, hy1, hz1) + 1e-6;
          const nh1 = Math.max(0.0, (nx * hx1 + ny * hy1 + nz * hz1) / hl1);

          let hx2 = lFill[0] + vx, hy2 = lFill[1] + vy, hz2 = lFill[2] + vz;
          const hl2 = Math.hypot(hx2, hy2, hz2) + 1e-6;
          const nh2 = Math.max(0.0, (nx * hx2 + ny * hy2 + nz * hz2) / hl2);

          // Reflection vector Y for synthetic studio sky/horizon metal reflection
          const ry = 2.0 * ndotv * ny - vy;
          const envSky = Math.max(0.0, ry * 0.5 + 0.5);

          let r = 0, g = 0, b = 0, a = 1;

          if (role === 'brushed_ti') {
            const spec = Math.pow(nh1, 22) * 0.72 + Math.pow(nh2, 16) * 0.48;
            const env = 0.14 + 0.42 * Math.pow(envSky, 1.5) + 0.28 * diffKey + 0.18 * diffFill + 0.22 * diffRim;
            r = 0.56 * env + spec + diffCyan * 0.04;
            g = 0.60 * env + spec + diffCyan * 0.26 + fresnel * 0.12;
            b = 0.66 * env + spec * 1.05 + diffCyan * 0.32 + fresnel * 0.18;
          } else if (role === 'polished_ti') {
            const spec = Math.pow(nh1, 56) * 1.35 + Math.pow(nh2, 42) * 0.95;
            const env = 0.16 + 0.55 * Math.pow(envSky, 2.2) + 0.25 * diffKey + 0.25 * diffRim;
            r = 0.72 * env + spec;
            g = 0.76 * env + spec + diffCyan * 0.30;
            b = 0.82 * env + spec * 1.06 + diffCyan * 0.38;
          } else if (role === 'strap') {
            const spec = Math.pow(nh1, 9) * 0.11 + Math.pow(nh2, 7) * 0.07 + fresnel * 0.06;
            const diff = 0.24 + 0.62 * diffKey + 0.34 * diffFill + 0.22 * diffRim;
            r = curS[0] * diff + spec;
            g = curS[1] * diff + spec + diffCyan * 0.03;
            b = curS[2] * diff + spec + diffCyan * 0.05;
          } else if (role === 'cyan') {
            r = 0.05;
            g = 0.94;
            b = 1.0;
          } else if (role === 'ceramic') {
            const spec = Math.pow(nh1, 48) * 0.65 + Math.pow(nh2, 32) * 0.42 + fresnel * 0.16;
            const diff = 0.15 + 0.45 * diffKey + 0.25 * diffFill;
            r = 0.045 * diff + spec * 0.85;
            g = 0.055 * diff + spec * 0.95 + diffCyan * 0.08;
            b = 0.075 * diff + spec + diffCyan * 0.12;
          } else if (role === 'glass') {
            const spec = Math.pow(nh1, 90) * 1.45 + Math.pow(nh2, 64) * 1.15;
            const alpha = Math.min(0.82, 0.07 + fresnel * 0.32 + spec * 0.58);
            r = 0.78 + spec * 0.4;
            g = 0.95 + spec * 0.4;
            b = 1.0;
            a = alpha;
          } else if (role === 'dial') {
            const spec = Math.pow(nh2, 24) * 0.12;
            r = spec;
            g = spec;
            b = spec;
          }

          // Filmic soft shoulder tone-map to [0..255]
          mesh.litR[vi] = Math.min(255, Math.max(0, (r / (1 + r * 0.22)) * 255));
          mesh.litG[vi] = Math.min(255, Math.max(0, (g / (1 + g * 0.22)) * 255));
          mesh.litB[vi] = Math.min(255, Math.max(0, (b / (1 + b * 0.22)) * 255));
          mesh.litA[vi] = a;
        }
      }

      // MODE A: HOLOGRAPHIC X-RAY / WIREFRAME RENDER
      if (xrayMode) {
        ctx.clearRect(0, 0, bufW, bufH);
        ctx.lineJoin = 'round';

        const drawWirePass = (filterFn: (m: ParsedMesh) => boolean, stroke: string, width: number) => {
          ctx.strokeStyle = stroke;
          ctx.lineWidth = width;
          ctx.beginPath();
          for (let mi = 0; mi < meshes.length; mi++) {
            const mesh = meshes[mi];
            if (!filterFn(mesh)) continue;
            const idx = mesh.indices;
            const px = mesh.projX;
            const py = mesh.projY;
            const pw = mesh.projW;
            // Stride dense strap/case slightly if huge, or draw full topology
            const step = mesh.name === 'Watch_Strap_Silicone' ? 6 : 3;
            for (let ti = 0; ti < idx.length; ti += step) {
              const i0 = idx[ti];
              const i1 = idx[ti + 1];
              const i2 = idx[ti + 2];
              if (pw[i0] <= 0.05 || pw[i1] <= 0.05 || pw[i2] <= 0.05) continue;
              ctx.moveTo(px[i0], py[i0]);
              ctx.lineTo(px[i1], py[i1]);
              ctx.lineTo(px[i2], py[i2]);
              ctx.lineTo(px[i0], py[i0]);
            }
          }
          ctx.stroke();
        };

        drawWirePass((mesh) => mesh.isOuterShell, 'rgba(0, 216, 255, 0.22)', 0.75);
        drawWirePass(
          (mesh) => !mesh.isOuterShell && mesh.role !== 'cyan',
          'rgba(0, 240, 255, 0.72)',
          0.9
        );
        drawWirePass((mesh) => mesh.role === 'cyan', 'rgba(255, 107, 43, 0.95)', 1.25);
        return;
      }

      // MODE B: SOLID Z-BUFFERED PBR STUDIO RASTERIZATION
      pix32.fill(0);
      zbuf.fill(1e9);

      for (let mi = 0; mi < meshes.length; mi++) {
        const mesh = meshes[mi];
        const idx = mesh.indices;
        const px = mesh.projX;
        const py = mesh.projY;
        const pz = mesh.projZ;
        const pw = mesh.projW;
        const lr = mesh.litR;
        const lg = mesh.litG;
        const lb = mesh.litB;
        const la = mesh.litA;
        const uvs = mesh.uvs;
        const isGlass = mesh.role === 'glass';
        const isDial = mesh.role === 'dial' && mesh.albedoTex !== null && uvs !== null;
        const dialAlb = mesh.albedoTex;
        const dialEmi = mesh.emissiveTex;

        for (let ti = 0; ti < idx.length; ti += 3) {
          const i0 = idx[ti];
          const i1 = idx[ti + 1];
          const i2 = idx[ti + 2];
          if (pw[i0] <= 0.05 || pw[i1] <= 0.05 || pw[i2] <= 0.05) continue;

          const x0 = px[i0], y0 = py[i0], z0 = pz[i0];
          const x1 = px[i1], y1 = py[i1], z1 = pz[i1];
          const x2 = px[i2], y2 = py[i2], z2 = pz[i2];

          // Screen-space signed area (CCW front-facing in screen Y-down is negative cross product)
          const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
          if (area >= -0.05) continue; // Back-face cull

          const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
          const maxX = Math.min(bufW - 1, Math.ceil(Math.max(x0, x1, x2)));
          const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
          const maxY = Math.min(bufH - 1, Math.ceil(Math.max(y0, y1, y2)));
          if (minX > maxX || minY > maxY) continue;

          const invArea = 1.0 / area;

          const r0 = lr[i0], g0 = lg[i0], b0 = lb[i0];
          const r1 = lr[i1], g1 = lg[i1], b1 = lb[i1];
          const r2 = lr[i2], g2 = lg[i2], b2 = lb[i2];
          const a0 = la[i0], a1 = la[i1], a2 = la[i2];

          let u0 = 0, v0 = 0, u1 = 0, v1 = 0, u2 = 0, v2 = 0;
          if (isDial && uvs) {
            u0 = uvs[i0 * 2]; v0 = uvs[i0 * 2 + 1];
            u1 = uvs[i1 * 2]; v1 = uvs[i1 * 2 + 1];
            u2 = uvs[i2 * 2]; v2 = uvs[i2 * 2 + 1];
          }

          const dx12 = x1 - x2, dy12 = y1 - y2;
          const dx20 = x2 - x0, dy20 = y2 - y0;

          for (let y = minY; y <= maxY; y++) {
            const pySample = y + 0.5;
            const rowOffset = y * bufW;

            for (let x = minX; x <= maxX; x++) {
              const pxSample = x + 0.5;

              const w0 = ((x1 - pxSample) * (y2 - pySample) - (x2 - pxSample) * (y1 - pySample)) * invArea;
              if (w0 < 0) continue;
              const w1 = (dx20 * (pySample - y0) - dy20 * (pxSample - x0)) * invArea;
              if (w1 < 0) continue;
              const w2 = 1.0 - w0 - w1;
              if (w2 < 0) continue;
              // Guard precision edge
              if (dx12 === 999999 && dy12 === 999999) continue;

              const z = w0 * z0 + w1 * z1 + w2 * z2;
              const pIdx = rowOffset + x;
              if (z >= zbuf[pIdx]) continue;

              if (isGlass) {
                const alpha = w0 * a0 + w1 * a1 + w2 * a2;
                const gr = w0 * r0 + w1 * r1 + w2 * r2;
                const gg = w0 * g0 + w1 * g1 + w2 * g2;
                const gb = w0 * b0 + w1 * b1 + w2 * b2;

                const dst = pix32[pIdx];
                const dstA = (dst >>> 24) & 255;
                const dstB = (dst >>> 16) & 255;
                const dstG = (dst >>> 8) & 255;
                const dstR = dst & 255;

                const invA = 1.0 - alpha;
                const outR = Math.min(255, Math.round(dstR * invA + gr * alpha));
                const outG = Math.min(255, Math.round(dstG * invA + gg * alpha));
                const outB = Math.min(255, Math.round(dstB * invA + gb * alpha));
                const outA = Math.min(255, Math.round(dstA + (255 - dstA) * alpha));
                pix32[pIdx] = (outA << 24) | (outB << 16) | (outG << 8) | outR;
              } else if (isDial && dialAlb) {
                zbuf[pIdx] = z;
                let u = w0 * u0 + w1 * u1 + w2 * u2;
                let v = w0 * v0 + w1 * v1 + w2 * v2;
                u = u - Math.floor(u);
                v = v - Math.floor(v);

                const tx = Math.min(dialAlb.width - 1, Math.floor(u * dialAlb.width));
                const ty = Math.min(dialAlb.height - 1, Math.floor(v * dialAlb.height));
                const tIdx = (ty * dialAlb.width + tx) * 4;

                let pr = dialAlb.data[tIdx] + (w0 * r0 + w1 * r1 + w2 * r2);
                let pg = dialAlb.data[tIdx + 1] + (w0 * g0 + w1 * g1 + w2 * g2);
                let pb = dialAlb.data[tIdx + 2] + (w0 * b0 + w1 * b1 + w2 * b2);

                if (dialEmi) {
                  const exIdx =
                    (Math.min(dialEmi.height - 1, Math.floor(v * dialEmi.height)) * dialEmi.width +
                      Math.min(dialEmi.width - 1, Math.floor(u * dialEmi.width))) *
                    4;
                  pr += dialEmi.data[exIdx] * 1.45;
                  pg += dialEmi.data[exIdx + 1] * 1.55;
                  pb += dialEmi.data[exIdx + 2] * 1.65;
                }

                const cr = pr > 255 ? 255 : pr | 0;
                const cg = pg > 255 ? 255 : pg | 0;
                const cb = pb > 255 ? 255 : pb | 0;
                pix32[pIdx] = (255 << 24) | (cb << 16) | (cg << 8) | cr;
              } else {
                zbuf[pIdx] = z;
                const cr = (w0 * r0 + w1 * r1 + w2 * r2) | 0;
                const cg = (w0 * g0 + w1 * g1 + w2 * g2) | 0;
                const cb = (w0 * b0 + w1 * b1 + w2 * b2) | 0;
                pix32[pIdx] = (255 << 24) | (cb << 16) | (cg << 8) | cr;
              }
            }
          }
        }
      }

      // Subtle studio pedestal contact shadow underneath the watch
      ctx.clearRect(0, 0, bufW, bufH);
      const grad = ctx.createRadialGradient(
        bufW * 0.5,
        bufH * 0.87,
        4,
        bufW * 0.5,
        bufH * 0.87,
        bufW * 0.23
      );
      grad.addColorStop(0, 'rgba(0, 6, 14, 0.62)');
      grad.addColorStop(1, 'rgba(0, 6, 14, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(bufW * 0.5, bufH * 0.87, bufW * 0.22, bufH * 0.042, 0, 0, Math.PI * 2);
      ctx.fill();

      // Composite Z-buffered 3D watch image cleanly over contact shadow
      if (offCtx) {
        offCtx.putImageData(imgData, 0, 0);
        ctx.drawImage(offCanvas, 0, 0);
      } else {
        ctx.putImageData(imgData, 0, 0);
      }
    };

    animId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(animId);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('wheel', onWheel);
    };
  }, []);

  return (
    <div className="relative h-full w-full select-none">
      <canvas
        ref={canvasRef}
        data-testid="software-3d-canvas"
        className="h-full w-full touch-none"
      />
      {!isLoaded && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#070b12]/90 px-6 py-4 backdrop-blur-xl">
            <div className="h-7 w-7 animate-spin rounded-full border-2 border-cyber-cyan/25 border-t-cyber-cyan" />
            <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyber-cyan">
              Loading Ti-01 3D Mesh // {loadingProgress}%
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
