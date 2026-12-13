'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment,
  Float,
  Html,
  Lightformer,
  OrbitControls,
  useGLTF,
  useProgress,
} from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  STRAP_COLORS,
  StrapColorId,
} from '@/types/watch';

export interface ModelTelemetry {
  meshes: number;
  vertices: number;
  triangles: number;
}

interface WatchCanvasProps {
  strapColor: StrapColorId;
  isXRay: boolean;
  activePreset: CameraPresetId;
  presetNonce: number;
  autoRotateUserEnabled: boolean;
  onModelLoaded?: (telemetry: ModelTelemetry) => void;
}

interface BaselineMaterialState {
  color: THREE.Color;
  emissive: THREE.Color;
  emissiveIntensity: number;
  opacity: number;
  transparent: boolean;
  depthWrite: boolean;
  roughness: number;
  metalness: number;
  map: THREE.Texture | null;
  emissiveMap: THREE.Texture | null;
}

function CanvasLoader() {
  const { progress } = useProgress();
  return (
    <Html center>
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#070b12]/90 px-6 py-4 backdrop-blur-xl">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-cyber-cyan/25 border-t-cyber-cyan" />
        <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyber-cyan">
          Loading Ti-01 Mesh // {Math.round(progress)}%
        </div>
      </div>
    </Html>
  );
}

interface WatchModelProps {
  strapColor: StrapColorId;
  isXRay: boolean;
  onModelLoaded?: (telemetry: ModelTelemetry) => void;
}

function WatchModel({ strapColor, isXRay, onModelLoaded }: WatchModelProps) {
  const gltf = useGLTF('/models/watch.glb');

  const strapMaterialRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const secondHandRef = useRef<THREE.Object3D | null>(null);
  const baselineMapRef = useRef<Map<THREE.Mesh, BaselineMaterialState>>(new Map());
  const targetStrapColorRef = useRef<THREE.Color>(new THREE.Color('#202530'));

  const clonedScene = useMemo(() => {
    const root = gltf.scene.clone(true);
    const baselineMap = new Map<THREE.Mesh, BaselineMaterialState>();

    let meshCount = 0;
    let vertCount = 0;
    let triCount = 0;

    root.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        meshCount += 1;

        const geom = mesh.geometry;
        if (geom) {
          const posAttr = geom.attributes.position;
          if (posAttr) vertCount += posAttr.count;
          if (geom.index) {
            triCount += Math.round(geom.index.count / 3);
          } else if (posAttr) {
            triCount += Math.round(posAttr.count / 3);
          }
        }

        mesh.castShadow = true;
        mesh.receiveShadow = true;

        const name = mesh.name;

        if (name === 'Watch_Crystal_Glass') {
          const glassMat = new THREE.MeshPhysicalMaterial({
            name: 'PBR_Curved_Sapphire_Glass_Physical',
            color: new THREE.Color('#dff7ff'),
            transparent: true,
            opacity: 0.16,
            roughness: 0.045,
            metalness: 0.04,
            ior: 1.77,
            reflectivity: 0.96,
            clearcoat: 1.0,
            clearcoatRoughness: 0.025,
            envMapIntensity: 2.7,
            depthWrite: false,
          });
          mesh.material = glassMat;
          mesh.renderOrder = 4;
        } else if (mesh.material) {
          const clonedMat = (mesh.material as THREE.MeshStandardMaterial).clone();

          if (
            name === 'Watch_Case_Titanium' ||
            name === 'Watch_Bezel_Titanium' ||
            name === 'Watch_Clasp_Titanium'
          ) {
            clonedMat.metalness = 1.0;
            clonedMat.envMapIntensity = 1.75;
          } else if (
            name === 'Watch_Crown_Knurled' ||
            name === 'Watch_Side_Button' ||
            name === 'Watch_Indices_Titanium' ||
            name === 'Watch_Hand_Hour' ||
            name === 'Watch_Hand_Minute' ||
            name === 'Watch_Center_Pinion'
          ) {
            clonedMat.metalness = 1.0;
            clonedMat.roughness = 0.15;
            clonedMat.envMapIntensity = 2.15;
          } else if (name === 'Watch_Dial_OLED') {
            clonedMat.roughness = 0.2;
            clonedMat.metalness = 0.15;
            clonedMat.emissive = new THREE.Color('#ffffff');
            clonedMat.emissiveIntensity = 2.15;
          } else if (
            name === 'Watch_Crown_Accent' ||
            name === 'Watch_Indices_Lume' ||
            name === 'Watch_Biometric_LEDs' ||
            name === 'Watch_Hand_Second'
          ) {
            clonedMat.color = new THREE.Color('#00f0ff');
            clonedMat.emissive = new THREE.Color('#00e5ff');
            clonedMat.emissiveIntensity = 2.6;
            clonedMat.roughness = 0.15;
          } else if (name === 'Watch_Strap_Silicone') {
            clonedMat.color = new THREE.Color('#202530');
            clonedMat.metalness = 0.02;
            clonedMat.envMapIntensity = 0.95;
            if (clonedMat.normalMap) {
              clonedMat.normalScale = new THREE.Vector2(0.95, 0.95);
            }
            strapMaterialRef.current = clonedMat;
          }

          mesh.material = clonedMat;
        }

        if (name === 'Watch_Hand_Second') {
          secondHandRef.current = mesh;
        }

        const stdMat = mesh.material as THREE.MeshStandardMaterial;
        baselineMap.set(mesh, {
          color: stdMat.color.clone(),
          emissive: stdMat.emissive ? stdMat.emissive.clone() : new THREE.Color('#000000'),
          emissiveIntensity: stdMat.emissiveIntensity ?? 0,
          opacity: stdMat.opacity ?? 1,
          transparent: stdMat.transparent ?? false,
          depthWrite: stdMat.depthWrite ?? true,
          roughness: stdMat.roughness ?? 0.4,
          metalness: stdMat.metalness ?? 0.0,
          map: stdMat.map ?? null,
          emissiveMap: stdMat.emissiveMap ?? null,
        });
      }
    });

    baselineMapRef.current = baselineMap;
    return { root, telemetry: { meshes: meshCount, vertices: vertCount, triangles: triCount } };
  }, [gltf.scene]);

  useEffect(() => {
    if (onModelLoaded) {
      onModelLoaded(clonedScene.telemetry);
    }
  }, [clonedScene.telemetry, onModelLoaded]);

  useEffect(() => {
    const selected = STRAP_COLORS.find((c) => c.id === strapColor) ?? STRAP_COLORS[0];
    targetStrapColorRef.current.set(selected.meshHex);
  }, [strapColor]);

  // Toggle Holographic X-Ray / Wireframe schematic view across all 18 watch components
  useEffect(() => {
    baselineMapRef.current.forEach((base, mesh) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      const name = mesh.name;

      if (isXRay) {
        const isOuterShell =
          name === 'Watch_Case_Titanium' ||
          name === 'Watch_Bezel_Titanium' ||
          name === 'Watch_Strap_Silicone' ||
          name === 'Watch_Clasp_Titanium' ||
          name === 'Watch_Crystal_Glass';

        const isHighlightAccent =
          name === 'Watch_Crown_Accent' ||
          name === 'Watch_Biometric_LEDs' ||
          name === 'Watch_Hand_Second';

        mat.wireframe = true;
        mat.transparent = true;
        mat.depthWrite = false;
        mat.map = null;
        mat.emissiveMap = null;

        if (isHighlightAccent) {
          mat.color.set('#ff6b2b');
          mat.emissive.set('#ff551a');
          mat.emissiveIntensity = 2.4;
          mat.opacity = 0.96;
        } else if (isOuterShell) {
          mat.color.set('#0b3546');
          mat.emissive.set('#00d8ff');
          mat.emissiveIntensity = 0.95;
          mat.opacity = 0.32;
        } else {
          mat.color.set('#00f0ff');
          mat.emissive.set('#00f0ff');
          mat.emissiveIntensity = 1.75;
          mat.opacity = 0.88;
        }
      } else {
        mat.wireframe = false;
        mat.transparent = base.transparent;
        mat.depthWrite = base.depthWrite;
        mat.opacity = base.opacity;
        mat.roughness = base.roughness;
        mat.metalness = base.metalness;
        mat.map = base.map;
        mat.emissiveMap = base.emissiveMap;
        mat.emissive.copy(base.emissive);
        mat.emissiveIntensity = base.emissiveIntensity;

        if (name === 'Watch_Strap_Silicone') {
          mat.color.copy(targetStrapColorRef.current);
        } else {
          mat.color.copy(base.color);
        }
      }
      mat.needsUpdate = true;
    });
  }, [isXRay]);

  useFrame((state, delta) => {
    // Smooth dynamic strap color transition when in PBR mode
    if (!isXRay && strapMaterialRef.current) {
      strapMaterialRef.current.color.lerp(
        targetStrapColorRef.current,
        1 - Math.exp(-delta * 8.5)
      );
    }

    // Real-time sweeping mechanical-quartz hybrid second hand (60s revolution around +Z dial normal)
    if (secondHandRef.current) {
      const elapsed = state.clock.getElapsedTime();
      secondHandRef.current.rotation.z = -(elapsed * (Math.PI * 2)) / 60;
    }
  });

  return (
    <Float
      speed={isXRay ? 0.9 : 1.35}
      rotationIntensity={0.08}
      floatIntensity={0.14}
      floatingRange={[-0.04, 0.04]}
    >
      <primitive object={clonedScene.root} />
    </Float>
  );
}

interface CameraRigProps {
  activePreset: CameraPresetId;
  presetNonce: number;
  autoRotateUserEnabled: boolean;
}

function CameraRig({ activePreset, presetNonce, autoRotateUserEnabled }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();

  const [isDragging, setIsDragging] = useState(false);
  const isTransitioningRef = useRef(false);
  const holdUntilRef = useRef(0);

  const desiredPosRef = useRef(new THREE.Vector3(0.24, 0.14, 5.55));
  const desiredTargetRef = useRef(new THREE.Vector3(0.05, -0.02, 0.22));

  useEffect(() => {
    const preset = CAMERA_PRESETS.find((p) => p.id === activePreset) ?? CAMERA_PRESETS[0];
    desiredPosRef.current.set(...preset.position);
    desiredTargetRef.current.set(...preset.target);
    isTransitioningRef.current = true;
    // Give close-up presets (Side Crown, Macro Strap) a brief steady inspection pause before gentle idle orbit resumes
    if (presetNonce > 0) {
      holdUntilRef.current = performance.now() + (activePreset === 'front' ? 1400 : 5500);
    }
  }, [activePreset, presetNonce]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    if (isTransitioningRef.current && !isDragging) {
      const alpha = 1 - Math.exp(-delta * 5.2);
      camera.position.lerp(desiredPosRef.current, alpha);
      controls.target.lerp(desiredTargetRef.current, alpha);

      const posDist = camera.position.distanceTo(desiredPosRef.current);
      const tgtDist = controls.target.distanceTo(desiredTargetRef.current);
      if (posDist < 0.012 && tgtDist < 0.008) {
        camera.position.copy(desiredPosRef.current);
        controls.target.copy(desiredTargetRef.current);
        isTransitioningRef.current = false;
      }
    }

    const canAutoRotate =
      autoRotateUserEnabled &&
      !isDragging &&
      !isTransitioningRef.current &&
      performance.now() > holdUntilRef.current;

    controls.autoRotate = canAutoRotate;
    controls.update();
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.055}
      enablePan={false}
      minDistance={2.05}
      maxDistance={6.8}
      minPolarAngle={Math.PI * 0.12}
      maxPolarAngle={Math.PI * 0.88}
      autoRotateSpeed={0.95}
      onStart={() => {
        isTransitioningRef.current = false;
        setIsDragging(true);
      }}
      onEnd={() => {
        setIsDragging(false);
        holdUntilRef.current = performance.now() + 2600;
      }}
    />
  );
}

function StudioLightingRig() {
  return (
    <>
      <ambientLight intensity={0.35} />
      <directionalLight
        position={[3.8, 5.2, 4.6]}
        intensity={2.1}
        color="#f5f9ff"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight position={[-4.2, 2.4, -3.2]} intensity={1.15} color="#b8d4ff" />
      <pointLight position={[2.2, -0.4, 2.5]} intensity={0.85} color="#00f0ff" distance={8} />

      {/* Zero-network-latency procedural HDRI studio softboxes tailored for brushed titanium & domed sapphire */}
      <Environment resolution={512}>
        <group rotation={[0, 0, 0]}>
          {/* Overhead diffused key softbox */}
          <Lightformer
            form="rect"
            intensity={3.4}
            color="#ffffff"
            position={[0, 5.5, 2.2]}
            rotation={[Math.PI / 2.4, 0, 0]}
            scale={[7.5, 3.2, 1]}
          />
          {/* Front-left diagonal crystal reflection sweep */}
          <Lightformer
            form="rect"
            intensity={2.5}
            color="#eef6ff"
            position={[-4.6, 2.2, 3.8]}
            rotation={[0, Math.PI / 3.2, 0.2]}
            scale={[2.8, 6.2, 1]}
          />
          {/* Right 3-o'clock knurled crown specular kicker */}
          <Lightformer
            form="rect"
            intensity={3.0}
            color="#fff8f0"
            position={[5.4, 0.8, 1.8]}
            rotation={[0, -Math.PI / 2.3, 0]}
            scale={[3.2, 4.5, 1]}
          />
          {/* Futuristic neon-cyan lower edge rim accent */}
          <Lightformer
            form="ring"
            intensity={1.45}
            color="#00f0ff"
            position={[-3.2, -3.0, 1.5]}
            rotation={[-Math.PI / 3, Math.PI / 4, 0]}
            scale={[3.2, 3.2, 1]}
          />
          {/* Rear fill softbox for Macro Strap & zirconia sensor array */}
          <Lightformer
            form="rect"
            intensity={2.2}
            color="#dce8f8"
            position={[0, 2.0, -5.6]}
            rotation={[0, Math.PI, 0]}
            scale={[6.5, 4.2, 1]}
          />
        </group>
      </Environment>
    </>
  );
}

export default function WatchCanvas({
  strapColor,
  isXRay,
  activePreset,
  presetNonce,
  autoRotateUserEnabled,
  onModelLoaded,
}: WatchCanvasProps) {
  return (
    <div className="relative h-full w-full select-none">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0.24, 0.14, 5.55], fov: 35, near: 0.1, far: 45 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
      >
        <StudioLightingRig />

        <Suspense fallback={<CanvasLoader />}>
          <WatchModel
            strapColor={strapColor}
            isXRay={isXRay}
            onModelLoaded={onModelLoaded}
          />
          <ContactShadows
            position={[0, -1.58, 0]}
            opacity={isXRay ? 0.35 : 0.72}
            scale={7.2}
            blur={2.35}
            far={3.4}
            resolution={512}
            color={isXRay ? '#00384d' : '#010308'}
          />
        </Suspense>

        <CameraRig
          activePreset={activePreset}
          presetNonce={presetNonce}
          autoRotateUserEnabled={autoRotateUserEnabled}
        />
      </Canvas>
    </div>
  );
}

useGLTF.preload('/models/watch.glb');
