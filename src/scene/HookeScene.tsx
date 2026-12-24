import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useHookeStore, type HookeCameraPreset } from '../store/useHookeStore';
import {
  computeHooke,
  getSpringById,
  NATURAL_LENGTH_CM,
  SPRINGS,
} from '../physics/hooke';
import { formatDecimalSq } from '../physics/photoelectric';
import { createLabWallTexture, createOakBenchTextureSet } from './labTextures';

const SPRING_X = -0.38;
const RULER_X = 0.36;
const SPRING_TOP_Y = 2.66;
const CM_TO_UNIT = 0.052; // 36 cm ruler = 1.872 world units (from y=2.66 down to y=0.788)

const HOOKE_CAMERA_PRESETS: Record<
  HookeCameraPreset,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  overview: { position: [-0.08, 2.88, 9.05], target: [-0.08, 1.24, 0.04] },
  scale: { position: [0.02, 1.82, 3.45], target: [0.0, 1.68, 0.0] },
  spring: { position: [-0.45, 1.72, 2.95], target: [-0.35, 1.65, 0.0] },
  top: { position: [-0.1, 8.2, 1.65], target: [-0.1, 1.0, 0.0] },
};

function HookeCameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraPreset = useHookeStore((s) => s.cameraPreset);
  const cameraTrigger = useHookeStore((s) => s.cameraTrigger);

  const animatingRef = useRef(false);
  const goalPos = useRef(new THREE.Vector3(...HOOKE_CAMERA_PRESETS.overview.position));
  const goalTarget = useRef(new THREE.Vector3(...HOOKE_CAMERA_PRESETS.overview.target));

  useEffect(() => {
    const preset = HOOKE_CAMERA_PRESETS[cameraPreset];
    goalPos.current.set(...preset.position);
    goalTarget.current.set(...preset.target);
    animatingRef.current = true;
  }, [cameraPreset, cameraTrigger]);

  useFrame((_, rawDelta) => {
    if (!animatingRef.current || !controlsRef.current) return;
    const t = 1 - Math.exp(-Math.min(rawDelta, 0.05) * 6.5);
    camera.position.lerp(goalPos.current, t);
    controlsRef.current.target.lerp(goalTarget.current, t);
    controlsRef.current.update();

    if (
      camera.position.distanceTo(goalPos.current) < 0.02 &&
      controlsRef.current.target.distanceTo(goalTarget.current) < 0.02
    ) {
      animatingRef.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.08}
      minDistance={2.0}
      maxDistance={13}
      maxPolarAngle={Math.PI * 0.48}
      onStart={() => {
        animatingRef.current = false;
      }}
    />
  );
}

function Label3D({
  position,
  text,
  visible,
}: {
  position: [number, number, number];
  text: string;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <Html position={position} center distanceFactor={8.8} zIndexRange={[10, 0]}>
      <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-sm backdrop-blur-sm">
        {text}
      </div>
    </Html>
  );
}

/** Die-cast Cross-Clamp Bosshead */
function Bosshead({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow>
        <boxGeometry args={[0.13, 0.14, 0.13]} />
        <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.34} />
      </mesh>
      <mesh position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.024, 0.024, 0.06, 14]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
      </mesh>
    </group>
  );
}

/** Vertical Mirror-Backed Millimeter/Centimeter Ruler (0–36 cm) + Zero-Extension Cursor at L0 = 12 cm */
function MirrorScaleRuler3D({ showLabels }: { showLabels: boolean }) {
  const rulerHeightUnits = 36 * CM_TO_UNIT; // 1.872
  const rulerCenterY = SPRING_TOP_Y - rulerHeightUnits / 2;
  const zeroCursorY = SPRING_TOP_Y - NATURAL_LENGTH_CM * CM_TO_UNIT;

  const rulerTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 1024;
    const ctx = c.getContext('2d')!;

    // Brushed aluminum plate with central anti-parallax mirror stripe
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, c.width, c.height);

    // Mirror band on left side
    const grad = ctx.createLinearGradient(0, 0, 74, 1024);
    grad.addColorStop(0, '#cbd5e1');
    grad.addColorStop(0.5, '#f1f5f9');
    grad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = grad;
    ctx.fillRect(10, 0, 56, c.height);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, c.width - 6, c.height - 6);

    // Ticks from 0 to 36 cm (every 0.5 cm)
    for (let halfCm = 0; halfCm <= 72; halfCm++) {
      const cm = halfCm * 0.5;
      const y = (cm / 36) * c.height;
      const isFive = halfCm % 10 === 0;
      const isWhole = halfCm % 2 === 0;
      const isL0 = Math.abs(cm - NATURAL_LENGTH_CM) < 0.01;

      ctx.strokeStyle = isL0 ? '#dc2626' : '#0f172a';
      ctx.lineWidth = isL0 ? 5 : isFive ? 4 : isWhole ? 2.6 : 1.4;
      const tickEnd = isFive ? 142 : isWhole ? 116 : 94;

      ctx.beginPath();
      ctx.moveTo(68, y);
      ctx.lineTo(tickEnd, y);
      ctx.stroke();

      if (halfCm % 4 === 0) {
        // Label every 2 cm
        ctx.fillStyle = isL0 ? '#dc2626' : '#0f172a';
        ctx.font = 'bold 28px "Inter", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        const clampedY = Math.min(c.height - 18, Math.max(18, y));
        ctx.fillText(`${cm.toFixed(0)}`, 152, clampedY);
      }
    }

    // Unit header
    ctx.fillStyle = '#475569';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('cm', c.width - 14, 24);

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);

  useEffect(() => () => rulerTex.dispose(), [rulerTex]);

  return (
    <group>
      {/* Ruler Body */}
      <mesh position={[RULER_X, rulerCenterY, -0.02]} castShadow receiveShadow>
        <boxGeometry args={[0.28, rulerHeightUnits + 0.06, 0.035]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.6} roughness={0.32} />
      </mesh>
      <mesh position={[RULER_X, rulerCenterY, 0.0]}>
        <planeGeometry args={[0.27, rulerHeightUnits]} />
        <meshBasicMaterial map={rulerTex} />
      </mesh>

      {/* Sliding Crimson Zero-Reference Cursor clamped at L_0 = 12,0 cm */}
      <group position={[RULER_X, zeroCursorY, 0.015]}>
        <mesh position={[0.04, 0, 0]}>
          <boxGeometry args={[0.32, 0.045, 0.035]} />
          <meshStandardMaterial color="#dc2626" roughness={0.35} />
        </mesh>
        {/* Brass locking screw on right edge */}
        <mesh position={[0.22, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.02, 0.02, 0.04, 14]} />
          <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
        </mesh>
        <Label3D
          position={[0.66, 0, 0]}
          text="L₀ = 12,0 cm (Δx = 0)"
          visible={showLabels}
        />
      </group>
    </group>
  );
}

/** Benchtop Digital Elasticity & Hooke's Law Analyzer Console */
function HookeAnalyzerConsole3D({
  position,
  totalLengthCm,
  extensionCm,
  forceN,
  stiffnessNcm,
  isMystery,
  children,
}: {
  position: [number, number, number];
  totalLengthCm: number;
  extensionCm: number;
  forceN: number;
  stiffnessNcm: number;
  isMystery?: boolean;
  children?: React.ReactNode;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 360;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#091524';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIGJI I HUKUT (F = k·Δx)', 22, 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = isMystery ? '#c4b5fd' : '#38bdf8';
    ctx.font = 'bold 21px "Consolas", monospace';
    ctx.fillText(
      isMystery ? 'k = ? N/cm' : `k = ${formatDecimalSq(stiffnessNcm, 2)} N/cm`,
      canvas.width - 22,
      34
    );

    // Row 1: Force F
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 23px system-ui, sans-serif';
    ctx.fillText('Forca F (Pesha G):', 24, 96);
    ctx.textAlign = 'right';
    ctx.font = 'bold 50px "Consolas", monospace';
    ctx.fillStyle = '#f87171';
    ctx.fillText(`${formatDecimalSq(forceN, 2)} N`, canvas.width - 24, 96);

    // Row 2: Total Length L
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 23px system-ui, sans-serif';
    ctx.fillText('Gjatësia L (L₀=12):', 24, 168);
    ctx.textAlign = 'right';
    ctx.font = 'bold 46px "Consolas", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${formatDecimalSq(totalLengthCm, 1)} cm`, canvas.width - 24, 168);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 214);
    ctx.lineTo(canvas.width - 24, 214);
    ctx.stroke();

    // Row 3: Extension Δx = L - L0
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Zgjatja Δx:', 24, 272);
    ctx.textAlign = 'right';
    ctx.font = 'bold 58px "Consolas", monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`${formatDecimalSq(extensionCm, 2)} cm`, canvas.width - 24, 272);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 19px system-ui, sans-serif';
    ctx.fillText('Δx = L − L₀', canvas.width / 2, 326);

    texture.needsUpdate = true;
  }, [canvas, texture, totalLengthCm, extensionCm, forceN, stiffnessNcm, isMystery]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={position}>
      <mesh position={[0, 0.34, -0.22]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.74, 0.72, 0.04]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.03, -0.36]}>
        <boxGeometry args={[0.78, 0.05, 0.08]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>

      <group position={[0, 0.54, 0.02]} rotation={[-0.36, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.1, 1.04, 0.24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.62} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0, 0.122]}>
          <boxGeometry args={[1.0, 0.94, 0.015]} />
          <meshStandardMaterial color="#dbe2ec" roughness={0.36} metalness={0.22} />
        </mesh>
        <mesh position={[0, 0.12, 0.132]}>
          <planeGeometry args={[0.88, 0.62]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
        {[-0.26, -0.08, 0.1, 0.28].map((bx, i) => (
          <mesh key={i} position={[bx, -0.29, 0.138]}>
            <boxGeometry args={[0.12, 0.075, 0.02]} />
            <meshStandardMaterial
              color={i === 0 ? '#dc2626' : i === 1 ? '#10b981' : '#475569'}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>
      {children}
    </group>
  );
}

function HookeApparatus() {
  const springId = useHookeStore((s) => s.springId);
  const massG = useHookeStore((s) => s.massG);
  const pluckTrigger = useHookeStore((s) => s.pluckTrigger);
  const settleTrigger = useHookeStore((s) => s.settleTrigger);
  const showLabels = useHookeStore((s) => s.showLabels);
  const showVectors = useHookeStore((s) => s.showVectors);

  const spring = getSpringById(springId);
  const phys = computeHooke(springId, massG);

  // Unit-height (1.0 along -Y) 16-coil helical spring geometry scaled dynamically in useFrame
  const unitHelixGeo = useMemo(() => {
    const coils = 16;
    const pts: THREE.Vector3[] = [];
    const samples = coils * 16;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const a = t * coils * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.095, -t, Math.sin(a) * 0.095));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, samples, spring.wireRadius, 8, false);
  }, [spring.wireRadius]);

  // Small spare-spring helix for the wooden rack on the left
  const spareHelixGeo = useMemo(() => {
    const coils = 10;
    const pts: THREE.Vector3[] = [];
    const samples = coils * 12;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const a = t * coils * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.065, t * 0.34, Math.sin(a) * 0.065));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, samples, 0.012, 6, false);
  }, []);

  useEffect(() => {
    return () => {
      unitHelixGeo.dispose();
      spareHelixGeo.dispose();
    };
  }, [unitHelixGeo, spareHelixGeo]);

  // Refs for real-time 60fps spring stretch, lower hanger, pointer needle, and live F_el arrow
  const singleSpringRef = useRef<THREE.Mesh>(null);
  const leftParallelRef = useRef<THREE.Mesh>(null);
  const rightParallelRef = useRef<THREE.Mesh>(null);
  const lowerRigRef = useRef<THREE.Group>(null);
  const elasticShaftRef = useRef<THREE.Mesh>(null);
  const elasticConeRef = useRef<THREE.Mesh>(null);

  const oscState = useRef({
    lengthCm: phys.totalLengthCm,
    velCmS: 0,
    dampingRatio: 0.28,
  });

  // Trigger harmonic oscillation when user clicks "Tërhiq & Lësho"
  useEffect(() => {
    if (pluckTrigger === 0) return;
    oscState.current.lengthCm = phys.totalLengthCm + 4.8;
    oscState.current.velCmS = 0;
    oscState.current.dampingRatio = 0.055; // light air damping for ~5 seconds of clear oscillation
  }, [pluckTrigger, phys.totalLengthCm]);

  // Trigger rapid settling when user clicks "Qetëso sustën"
  useEffect(() => {
    if (settleTrigger === 0) return;
    oscState.current.dampingRatio = 0.92;
  }, [settleTrigger]);

  // Gentle natural bounce when mass or spring changes
  useEffect(() => {
    oscState.current.dampingRatio = 0.32;
  }, [springId, massG]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.035);
    const s = useHookeStore.getState();
    const curPhys = computeHooke(s.springId, s.massG);

    const omega = curPhys.naturalFreqRadS;
    const zeta = oscState.current.dampingRatio;
    const dispFromEq = oscState.current.lengthCm - curPhys.totalLengthCm;

    // x'' = -omega^2 * x - 2 * zeta * omega * x'
    const accel = -omega * omega * dispFromEq - 2 * zeta * omega * oscState.current.velCmS;
    oscState.current.velCmS += accel * dt;
    oscState.current.lengthCm = Math.max(
      4.5,
      Math.min(36, oscState.current.lengthCm + oscState.current.velCmS * dt)
    );

    const curLenUnits = oscState.current.lengthCm * CM_TO_UNIT;
    const bottomY = SPRING_TOP_Y - curLenUnits;

    if (singleSpringRef.current) {
      singleSpringRef.current.scale.set(1, curLenUnits, 1);
    }
    if (leftParallelRef.current) {
      leftParallelRef.current.scale.set(1, curLenUnits, 1);
    }
    if (rightParallelRef.current) {
      rightParallelRef.current.scale.set(1, curLenUnits, 1);
    }
    if (lowerRigRef.current) {
      lowerRigRef.current.position.set(SPRING_X, bottomY, 0);
    }

    // Update instantaneous upward elastic restoring vector F_el(t) = k * (L(t) - L0)
    const instExtensionCm = Math.max(0, oscState.current.lengthCm - NATURAL_LENGTH_CM);
    const instElasticForceN = curPhys.stiffnessNcm * instExtensionCm;
    if (elasticShaftRef.current && elasticConeRef.current) {
      const showEl = s.showVectors && instElasticForceN > 0.04;
      elasticShaftRef.current.visible = showEl;
      elasticConeRef.current.visible = showEl;
      if (showEl) {
        const totalVecLen = Math.min(0.85, 0.18 + (instElasticForceN / 5) * 0.56);
        const shaftL = Math.max(0.08, totalVecLen - 0.12);
        elasticShaftRef.current.position.set(0.08, shaftL / 2, 0.16);
        elasticShaftRef.current.scale.set(1, shaftL, 1);
        elasticConeRef.current.position.set(0.08, shaftL + 0.06, 0.16);
      }
    }
  });

  const discCount = massG > 0 ? Math.max(1, Math.min(6, Math.round(massG / 80))) : 0;
  const discRadius = 0.11 + (massG / 500) * 0.04;
  const gravityVecLen = Math.min(0.85, 0.18 + (phys.forceN / 5) * 0.56);
  const gravityShaftLen = Math.max(0.08, gravityVecLen - 0.12);

  const oakBenchTex = useMemo(() => createOakBenchTextureSet({ repeat: [2.6, 1.0], seed: 42 }), []);
  const trayWoodTex = useMemo(() => createOakBenchTextureSet({ repeat: [0.6, 0.5], seed: 108 }), []);
  const wallTex = useMemo(() => createLabWallTexture({ repeat: [2.0, 1] }), []);
  useEffect(() => {
    return () => {
      oakBenchTex.dispose();
      trayWoodTex.dispose();
      wallTex.dispose();
    };
  }, [oakBenchTex, trayWoodTex, wallTex]);

  return (
    <group>
      {/* Realistic Wooden Lab Bench */}
      <group position={[0, -0.1, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[9.2, 0.2, 3.5]} />
          <meshStandardMaterial
            map={oakBenchTex.map}
            bumpMap={oakBenchTex.bumpMap}
            bumpScale={0.012}
            roughnessMap={oakBenchTex.roughnessMap}
            roughness={0.82}
            metalness={0.04}
          />
        </mesh>
        <mesh position={[0, 0, 1.755]}>
          <boxGeometry args={[9.22, 0.205, 0.025]} />
          <meshStandardMaterial color="#4a4035" roughness={0.6} />
        </mesh>
        {[
          [-4.1, -1.35, -1.3],
          [4.1, -1.35, -1.3],
          [-4.1, -1.35, 1.3],
          [4.1, -1.35, 1.3],
        ].map((pos, idx) => (
          <mesh key={idx} position={pos as [number, number, number]} castShadow receiveShadow>
            <boxGeometry args={[0.18, 2.5, 0.18]} />
            <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.4} />
          </mesh>
        ))}
        {/* Matte plaster physics lab wall backdrop */}
        <mesh position={[0, 2.6, -3.4]} receiveShadow>
          <planeGeometry args={[20, 8.5]} />
          <meshStandardMaterial map={wallTex} roughness={0.96} metalness={0.0} />
        </mesh>
      </group>

      {/* 1. Left Side: Beechwood Spare Springs & Slotted Brass Weights Rack */}
      <group position={[-2.92, 0, 0.16]}>
        <mesh position={[0, 0.075, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.34, 0.15, 0.82]} />
          <meshStandardMaterial
            map={trayWoodTex.map}
            bumpMap={trayWoodTex.bumpMap}
            bumpScale={0.01}
            roughness={0.6}
            metalness={0.04}
          />
        </mesh>
        {/* Spare Upright Springs */}
        {SPRINGS.filter((sp) => !sp.isParallel && sp.id !== springId)
          .slice(0, 3)
          .map((sp, idx) => (
            <mesh
              key={sp.id}
              geometry={spareHelixGeo}
              position={[-0.42 + idx * 0.34, 0.15, -0.16]}
              castShadow
            >
              <meshStandardMaterial
                color={sp.color}
                metalness={sp.metalness}
                roughness={sp.roughness}
              />
            </mesh>
          ))}
        {/* Spare Turned-Brass Slotted Weights */}
        {[-0.36, 0.0, 0.38].map((wx, idx) => {
          const h = 0.14 + idx * 0.06;
          return (
            <mesh key={idx} position={[wx, 0.15 + h / 2, 0.18]} castShadow>
              <cylinderGeometry args={[0.1, 0.1, h, 24]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
            </mesh>
          );
        })}
        <Label3D position={[0, 0.64, 0]} text="Susta & pesha rezervë" visible={showLabels} />
      </group>

      {/* 2. Cast-Iron Retort Stand + Top Suspension Arm + Mirror Ruler Mounts */}
      <group>
        <group position={[-1.48, 0, -0.26]}>
          <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.96, 0.08, 0.74]} />
            <meshStandardMaterial color="#27364b" metalness={0.55} roughness={0.48} />
          </mesh>
          <mesh position={[0, 1.52, -0.14]} castShadow>
            <cylinderGeometry args={[0.036, 0.036, 2.96, 20]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>

        {/* Top Bosshead + Horizontal Suspension Bar */}
        <Bosshead position={[-1.48, 2.74, -0.4]} />
        <mesh position={[-0.55, 2.74, -0.2]} rotation={[0.21, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.024, 0.024, 1.92, 14]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
        </mesh>

        {/* Lower Ruler Support Arm */}
        <Bosshead position={[-1.48, 0.92, -0.4]} />
        <mesh position={[-0.56, 0.92, -0.22]} rotation={[0.2, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.018, 0.018, 1.88, 12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
      </group>

      {/* 3. Vertical Mirror-Backed Millimeter/Centimeter Ruler (0–36 cm) */}
      <MirrorScaleRuler3D showLabels={showLabels} />

      {/* 4. Suspended Helical Spring(s) */}
      <group position={[SPRING_X, SPRING_TOP_Y, 0]}>
        {spring.isParallel ? (
          <>
            {/* Top Brass Parallel Spreader Yoke */}
            <mesh position={[0, 0.02, 0]} castShadow>
              <boxGeometry args={[0.38, 0.04, 0.06]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh
              ref={leftParallelRef}
              geometry={unitHelixGeo}
              position={[-0.14, 0, 0]}
              scale={[1, phys.totalLengthCm * CM_TO_UNIT, 1]}
              castShadow
            >
              <meshStandardMaterial
                color={spring.color}
                metalness={spring.metalness}
                roughness={spring.roughness}
              />
            </mesh>
            <mesh
              ref={rightParallelRef}
              geometry={unitHelixGeo}
              position={[0.14, 0, 0]}
              scale={[1, phys.totalLengthCm * CM_TO_UNIT, 1]}
              castShadow
            >
              <meshStandardMaterial
                color={spring.color}
                metalness={spring.metalness}
                roughness={spring.roughness}
              />
            </mesh>
          </>
        ) : (
          <>
            {/* Top Brass Suspension Eye */}
            <mesh position={[0, 0.03, 0]}>
              <torusGeometry args={[0.032, 0.007, 8, 18]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh
              ref={singleSpringRef}
              geometry={unitHelixGeo}
              position={[0, 0, 0]}
              scale={[1, phys.totalLengthCm * CM_TO_UNIT, 1]}
              castShadow
            >
              <meshStandardMaterial
                color={spring.color}
                metalness={spring.metalness}
                roughness={spring.roughness}
              />
            </mesh>
          </>
        )}

        <Label3D
          position={[-0.66, -0.28, 0]}
          text={`Susta (${spring.shortLabel})`}
          visible={showLabels}
        />
      </group>

      {/* 5. Dynamic Lower Spring End + Scale Pointer Needle + Slotted Brass Masses + Force Arrows */}
      <group
        ref={lowerRigRef}
        position={[SPRING_X, SPRING_TOP_Y - phys.totalLengthCm * CM_TO_UNIT, 0]}
      >
        {/* Bottom Combiner Bar (for parallel) or Hook Collar */}
        {spring.isParallel ? (
          <mesh castShadow>
            <boxGeometry args={[0.38, 0.036, 0.055]} />
            <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
          </mesh>
        ) : (
          <mesh>
            <cylinderGeometry args={[0.035, 0.035, 0.03, 18]} />
            <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.3} />
          </mesh>
        )}

        {/* Horizontal Red-Tipped Brass Vernier Pointer Needle reaching over the Ruler! */}
        <group position={[(RULER_X - SPRING_X) / 2 - 0.06, 0, 0.025]}>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.008, 0.008, RULER_X - SPRING_X - 0.14, 10]} />
            <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh
            position={[(RULER_X - SPRING_X - 0.14) / 2 + 0.04, 0, 0]}
            rotation={[0, 0, -Math.PI / 2]}
          >
            <coneGeometry args={[0.022, 0.09, 14]} />
            <meshStandardMaterial color="#ef4444" roughness={0.3} />
          </mesh>
        </group>

        {/* Hanging Slotted Brass Mass Stack when massG > 0 */}
        {massG > 0 && (
          <group position={[0, -0.03, 0]}>
            <mesh position={[0, -0.15, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 0.28, 12]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0, -0.29, 0]} castShadow>
              <cylinderGeometry args={[discRadius * 1.05, discRadius * 1.05, 0.022, 28]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.24} />
            </mesh>
            {Array.from({ length: discCount }, (_, i) => (
              <mesh key={i} position={[0, -0.26 + i * 0.042, 0]} castShadow>
                <cylinderGeometry args={[discRadius, discRadius, 0.036, 28]} />
                <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
              </mesh>
            ))}
          </group>
        )}

        {/* Upward Live Elastic Vector F_el (scaled in useFrame!) */}
        <mesh ref={elasticShaftRef} position={[0.08, 0.2, 0.16]}>
          <cylinderGeometry args={[0.016, 0.016, 1, 12]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.35} />
        </mesh>
        <mesh ref={elasticConeRef} position={[0.08, 0.44, 0.16]}>
          <coneGeometry args={[0.046, 0.12, 16]} />
          <meshStandardMaterial color="#10b981" emissive="#10b981" emissiveIntensity={0.35} />
        </mesh>

        {/* Downward Gravity Vector G */}
        {showVectors && phys.forceN > 0.04 && (
          <group position={[-0.08, -0.12, 0.16]}>
            <mesh position={[0, -gravityShaftLen / 2, 0]}>
              <cylinderGeometry args={[0.016, 0.016, gravityShaftLen, 12]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.35} />
            </mesh>
            <mesh position={[0, -gravityShaftLen - 0.06, 0]} rotation={[Math.PI, 0, 0]}>
              <coneGeometry args={[0.046, 0.12, 16]} />
              <meshStandardMaterial color="#ef4444" emissive="#ef4444" emissiveIntensity={0.35} />
            </mesh>
            <Label3D
              position={[-0.48, -gravityShaftLen * 0.6, 0]}
              text={`G = ${formatDecimalSq(phys.forceN, 2)} N`}
              visible={showLabels}
            />
          </group>
        )}

        {showVectors && phys.forceN > 0.04 && (
          <Label3D
            position={[-0.52, 0.28, 0]}
            text={`F_el ≈ ${formatDecimalSq(phys.forceN, 2)} N`}
            visible={showLabels}
          />
        )}
      </group>

      {/* 6. Right Side: Benchtop Digital Elasticity & Hooke's Law Console */}
      <HookeAnalyzerConsole3D
        position={[2.46, 0, 0.06]}
        totalLengthCm={phys.totalLengthCm}
        extensionCm={phys.extensionCm}
        forceN={phys.forceN}
        stiffnessNcm={phys.stiffnessNcm}
        isMystery={spring.isMystery}
      >
        <Label3D position={[0, 1.24, 0]} text="Analizuesi i elasticitetit" visible={showLabels} />
      </HookeAnalyzerConsole3D>
    </group>
  );
}

export function HookeScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: HOOKE_CAMERA_PRESETS.overview.position, fov: 39, near: 0.1, far: 60 }}
      className="h-full w-full"
    >
      <color attach="background" args={['#eceef6']} />
      <fog attach="fog" args={['#eceef6', 15, 30]} />

      <hemisphereLight args={['#ffffff', '#cbd5e1', 0.95]} />
      <directionalLight
        position={[4.5, 8.0, 5.8]}
        intensity={1.2}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-5, 4.5, -3]} intensity={0.38} color="#dbeafe" />

      <HookeApparatus />
      <HookeCameraRig />
    </Canvas>
  );
}
