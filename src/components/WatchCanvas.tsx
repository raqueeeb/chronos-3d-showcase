'use client';

import React, { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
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
import SoftwareWatchCanvas from '@/components/SoftwareWatchCanvas';

export interface ModelTelemetry {
  meshes: number;
  vertices: number;
  triangles: number;
}

export type RenderEngineTier = 'probing' | 'webgl2' | 'webgl2-compat' | 'webgl1' | 'software';

interface WatchCanvasProps {
  strapColor: StrapColorId;
  isXRay: boolean;
  activePreset: CameraPresetId;
  presetNonce: number;
  autoRotateUserEnabled: boolean;
  onModelLoaded?: (telemetry: ModelTelemetry) => void;
  onEngineResolved?: (tier: RenderEngineTier) => void;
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

/**
 * Safely probes whether Three.js WebGLRenderer can initialize without throwing,
 * progressing from high-performance MSAA WebGL2 down to compatible WebGL1,
 * and falling back cleanly to the real-time Software 3D GLB engine if WebGL is disabled.
 */
function detectRenderEngineTier(): Exclude<RenderEngineTier, 'probing'> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return 'software';
  }

  const attempts: {
    tier: 'webgl2' | 'webgl2-compat' | 'webgl1';
    ctxNames: ('webgl2' | 'webgl' | 'experimental-webgl')[];
    attrs: WebGLContextAttributes;
  }[] = [
    {
      tier: 'webgl2',
      ctxNames: ['webgl2'],
      attrs: {
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        failIfMajorPerformanceCaveat: false,
      },
    },
    {
      tier: 'webgl2-compat',
      ctxNames: ['webgl2'],
      attrs: {
        antialias: false,
        alpha: true,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      },
    },
    {
      tier: 'webgl1',
      ctxNames: ['webgl', 'experimental-webgl'],
      attrs: {
        antialias: false,
        alpha: true,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: false,
      },
    },
  ];

  for (const attempt of attempts) {
    for (const ctxName of attempt.ctxNames) {
      let probeRenderer: THREE.WebGLRenderer | null = null;
      try {
        const testCanvas = document.createElement('canvas');
        testCanvas.width = 4;
        testCanvas.height = 4;
        const gl = testCanvas.getContext(ctxName, attempt.attrs) as WebGLRenderingContext | null;
        if (!gl) continue;

        probeRenderer = new THREE.WebGLRenderer({
          canvas: testCanvas,
          context: gl,
          alpha: true,
          antialias: Boolean(attempt.attrs.antialias),
          powerPreference: attempt.attrs.powerPreference,
          failIfMajorPerformanceCaveat: false,
        });

        const loseExt = gl.getExtension('WEBGL_lose_context');
        probeRenderer.dispose();
        if (loseExt) loseExt.loseContext();
        return attempt.tier;
      } catch {
        if (probeRenderer) {
          try {
            probeRenderer.dispose();
          } catch {
            // ignore disposal error during probe
          }
        }
      }
    }
  }

  return 'software';
}

function createTierWebGLRenderer(
  canvas: HTMLCanvasElement,
  tier: 'webgl2' | 'webgl2-compat' | 'webgl1'
): THREE.WebGLRenderer {
  const antialias = tier === 'webgl2';
  const powerPreference = tier === 'webgl2' ? 'high-performance' : 'default';
  const attrs: WebGLContextAttributes = {
    antialias,
    alpha: true,
    stencil: true,
    depth: true,
    powerPreference,
    failIfMajorPerformanceCaveat: false,
  };

  let gl: WebGLRenderingContext | null = null;
  if (tier === 'webgl2' || tier === 'webgl2-compat') {
    gl = canvas.getContext('webgl2', attrs) as WebGLRenderingContext | null;
  }
  if (!gl) {
    gl =
      (canvas.getContext('webgl', attrs) as WebGLRenderingContext | null) ||
      (canvas.getContext('experimental-webgl', attrs) as WebGLRenderingContext | null);
  }

  const renderer = new THREE.WebGLRenderer({
    canvas,
    context: gl ?? undefined,
    antialias,
    alpha: true,
    powerPreference,
    failIfMajorPerformanceCaveat: false,
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  return renderer;
}

class WebGLStageErrorBoundary extends Component<
  { onFallback: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { onFallback: () => void; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.warn('WebGL stage switched to software 3D fallback:', error.message);
    this.props.onFallback();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

class ThreeOptionalEffectBoundary extends Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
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
    let foundStrapMat: THREE.MeshStandardMaterial | null = null;
    let foundSecondHand: THREE.Object3D | null = null;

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
        const rawMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;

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
        } else if (rawMat) {
          const clonedMat = (rawMat as THREE.MeshStandardMaterial).clone();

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
            foundStrapMat = clonedMat;
          }

          mesh.material = clonedMat;
        }

        if (name === 'Watch_Hand_Second') {
          foundSecondHand = mesh;
        }

        const stdMat = mesh.material as THREE.MeshStandardMaterial;
        if (stdMat && stdMat.color) {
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
      }
    });

    return {
      root,
      baselineMap,
      foundStrapMat,
      foundSecondHand,
      telemetry: { meshes: meshCount, vertices: vertCount, triangles: triCount },
    };
  }, [gltf.scene]);

  useEffect(() => {
    baselineMapRef.current = clonedScene.baselineMap;
    strapMaterialRef.current = clonedScene.foundStrapMat;
    secondHandRef.current = clonedScene.foundSecondHand;
    if (onModelLoaded) {
      onModelLoaded(clonedScene.telemetry);
    }
  }, [clonedScene, onModelLoaded]);

  useEffect(() => {
    const selected = STRAP_COLORS.find((c) => c.id === strapColor) ?? STRAP_COLORS[0];
    targetStrapColorRef.current.set(selected.meshHex);
  }, [strapColor]);

  // Toggle Holographic X-Ray / Wireframe schematic view across all 18 watch components
  useEffect(() => {
    clonedScene.baselineMap.forEach((base, mesh) => {
      const mat = mesh.material as THREE.MeshStandardMaterial;
      if (!mat) return;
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
  }, [isXRay, clonedScene.baselineMap]);

  useFrame((state, delta) => {
    const safeDelta = Math.min(0.1, Math.max(0.0001, delta));
    if (!isXRay && strapMaterialRef.current) {
      strapMaterialRef.current.color.lerp(
        targetStrapColorRef.current,
        1 - Math.exp(-safeDelta * 8.5)
      );
    }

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
    if (presetNonce > 0) {
      holdUntilRef.current = performance.now() + (activePreset === 'front' ? 1400 : 5500);
    }
  }, [activePreset, presetNonce]);

  useFrame((_, delta) => {
    const controls = controlsRef.current;
    if (!controls) return;

    const safeDelta = Math.min(0.1, Math.max(0.0001, delta));
    if (isTransitioningRef.current && !isDragging) {
      const alpha = 1 - Math.exp(-safeDelta * 5.2);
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

function StudioLightingRig({ enableCubemap }: { enableCubemap: boolean }) {
  return (
    <>
      <ambientLight intensity={enableCubemap ? 0.35 : 0.9} />
      <directionalLight
        position={[3.8, 5.2, 4.6]}
        intensity={enableCubemap ? 2.1 : 3.2}
        color="#f5f9ff"
        castShadow={enableCubemap}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <directionalLight
        position={[-4.2, 2.4, -3.2]}
        intensity={enableCubemap ? 1.15 : 2.1}
        color="#b8d4ff"
      />
      <directionalLight
        position={[4.8, 0.8, 1.8]}
        intensity={enableCubemap ? 0.5 : 1.8}
        color="#fff6ec"
      />
      <pointLight position={[2.2, -0.4, 2.5]} intensity={0.95} color="#00f0ff" distance={9} />

      {enableCubemap && (
        <ThreeOptionalEffectBoundary>
          <Environment resolution={512}>
            <group rotation={[0, 0, 0]}>
              <Lightformer
                form="rect"
                intensity={3.4}
                color="#ffffff"
                position={[0, 5.5, 2.2]}
                rotation={[Math.PI / 2.4, 0, 0]}
                scale={[7.5, 3.2, 1]}
              />
              <Lightformer
                form="rect"
                intensity={2.5}
                color="#eef6ff"
                position={[-4.6, 2.2, 3.8]}
                rotation={[0, Math.PI / 3.2, 0.2]}
                scale={[2.8, 6.2, 1]}
              />
              <Lightformer
                form="rect"
                intensity={3.0}
                color="#fff8f0"
                position={[5.4, 0.8, 1.8]}
                rotation={[0, -Math.PI / 2.3, 0]}
                scale={[3.2, 4.5, 1]}
              />
              <Lightformer
                form="ring"
                intensity={1.45}
                color="#00f0ff"
                position={[-3.2, -3.0, 1.5]}
                rotation={[-Math.PI / 3, Math.PI / 4, 0]}
                scale={[3.2, 3.2, 1]}
              />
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
        </ThreeOptionalEffectBoundary>
      )}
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
  onEngineResolved,
}: WatchCanvasProps) {
  const [engineTier, setEngineTier] = useState<RenderEngineTier>('probing');

  useEffect(() => {
    const detected = detectRenderEngineTier();
    setEngineTier(detected);
    if (detected !== 'software') {
      try {
        useGLTF.preload('/models/watch.glb');
      } catch {
        // ignore preload failures
      }
    }
    if (onEngineResolved) {
      onEngineResolved(detected);
    }
  }, [onEngineResolved]);

  const handleFallbackToSoftware = () => {
    setEngineTier('software');
    if (onEngineResolved) {
      onEngineResolved('software');
    }
  };

  if (engineTier === 'probing') {
    return (
      <div className="flex h-full w-full items-center justify-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-white/10 bg-[#070b12]/80 px-6 py-4 backdrop-blur-xl">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-cyber-cyan/25 border-t-cyber-cyan" />
          <span className="font-mono text-[11px] uppercase tracking-[0.24em] text-cyber-cyan">
            Calibrating 3D Graphics Pipeline...
          </span>
        </div>
      </div>
    );
  }

  if (engineTier === 'software') {
    return (
      <SoftwareWatchCanvas
        strapColor={strapColor}
        isXRay={isXRay}
        activePreset={activePreset}
        presetNonce={presetNonce}
        autoRotateUserEnabled={autoRotateUserEnabled}
        onModelLoaded={onModelLoaded}
      />
    );
  }

  const isWebGL2 = engineTier === 'webgl2' || engineTier === 'webgl2-compat';

  return (
    <div className="relative h-full w-full select-none">
      <WebGLStageErrorBoundary onFallback={handleFallbackToSoftware}>
        <Canvas
          shadows={engineTier === 'webgl2'}
          dpr={engineTier === 'webgl2' ? [1, 2] : [1, 1.5]}
          camera={{ position: [0.24, 0.14, 5.55], fov: 35, near: 0.1, far: 45 }}
          gl={(canvas) => createTierWebGLRenderer(canvas as HTMLCanvasElement, engineTier)}
        >
          <StudioLightingRig enableCubemap={isWebGL2} />

          <Suspense fallback={<CanvasLoader />}>
            <WatchModel
              strapColor={strapColor}
              isXRay={isXRay}
              onModelLoaded={onModelLoaded}
            />
            {isWebGL2 && (
              <ThreeOptionalEffectBoundary>
                <ContactShadows
                  position={[0, -1.58, 0]}
                  opacity={isXRay ? 0.35 : 0.72}
                  scale={7.2}
                  blur={2.35}
                  far={3.4}
                  resolution={512}
                  color={isXRay ? '#00384d' : '#010308'}
                />
              </ThreeOptionalEffectBoundary>
            )}
          </Suspense>

          <CameraRig
            activePreset={activePreset}
            presetNonce={presetNonce}
            autoRotateUserEnabled={autoRotateUserEnabled}
          />
        </Canvas>
      </WebGLStageErrorBoundary>
    </div>
  );
}
