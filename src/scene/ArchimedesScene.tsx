import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  useArchimedesStore,
  type ArchimedesCameraPreset,
} from '../store/useArchimedesStore';
import {
  computeArchimedes,
  getBodyById,
  getLiquidById,
  TEST_BODIES,
} from '../physics/archimedes';
import { formatDecimalSq } from '../physics/photoelectric';
import { createLabWallTexture, createOakBenchTextureSet } from './labTextures';

const TANK_X = -0.52;
const WATER_SURFACE_Y = 0.96;
const TANK_BOTTOM_Y = 0.06;
const BEAKER_X = 0.58;
const SCALE_PAN_Y = 0.25;

const ARCHIMEDES_CAMERA_PRESETS: Record<
  ArchimedesCameraPreset,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  overview: { position: [-0.15, 2.92, 9.1], target: [-0.15, 1.08, 0.04] },
  dynamometer: { position: [-0.52, 2.15, 3.35], target: [-0.52, 1.85, 0.0] },
  overflow: { position: [0.12, 1.35, 3.45], target: [0.06, 0.65, 0.0] },
  top: { position: [-0.15, 8.2, 1.65], target: [-0.15, 0.75, 0.0] },
};

function ArchimedesCameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraPreset = useArchimedesStore((s) => s.cameraPreset);
  const cameraTrigger = useArchimedesStore((s) => s.cameraTrigger);

  const animatingRef = useRef(false);
  const goalPos = useRef(new THREE.Vector3(...ARCHIMEDES_CAMERA_PRESETS.overview.position));
  const goalTarget = useRef(new THREE.Vector3(...ARCHIMEDES_CAMERA_PRESETS.overview.target));

  useEffect(() => {
    const preset = ARCHIMEDES_CAMERA_PRESETS[cameraPreset];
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

/** Vertical 3D Force Vector Arrow (upward or downward) */
function VerticalForceArrow({
  originY,
  offsetX,
  direction,
  forceN,
  color,
  label,
  showLabel,
}: {
  originY: number;
  offsetX: number;
  direction: 1 | -1;
  forceN: number;
  color: string;
  label: string;
  showLabel: boolean;
}) {
  if (forceN < 0.02) return null;
  const totalLen = Math.min(0.85, 0.22 + (forceN / 22) * 0.62);
  const shaftLen = Math.max(0.1, totalLen - 0.12);

  return (
    <group position={[offsetX, originY, 0.22]}>
      <mesh position={[0, (direction * shaftLen) / 2, 0]}>
        <cylinderGeometry args={[0.016, 0.016, shaftLen, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.3}
        />
      </mesh>
      <mesh
        position={[0, direction * (shaftLen + 0.06), 0]}
        rotation={[direction === 1 ? 0 : Math.PI, 0, 0]}
      >
        <coneGeometry args={[0.046, 0.12, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.3}
        />
      </mesh>
      <Label3D
        position={[offsetX < 0 ? -0.42 : -0.36, direction * (totalLen + 0.1), 0]}
        text={label}
        visible={showLabel}
      />
    </group>
  );
}

/** Realistic Tubular Classroom Spring Dynamometer (0–25 N) */
function SpringDynamometer3D({
  topMountY,
  apparentWeightN,
  showLabels,
}: {
  topMountY: number;
  apparentWeightN: number;
  showLabels: boolean;
}) {
  // Build a crisp 3D helical steel spring geometry of unit height (1.0) so we can stretch it along Y
  const springGeo = useMemo(() => {
    const loops = 14;
    const pts: THREE.Vector3[] = [];
    const samples = loops * 14;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const a = t * loops * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a) * 0.042, -t, Math.sin(a) * 0.042));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, samples, 0.0065, 6, false);
  }, []);

  // Printed 0..25 N Scale Strip on Transparent Tube
  const scaleTexture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 192;
    c.height = 512;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
    ctx.fillRect(28, 12, 136, 488);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 12, 136, 488);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 96, 44);

    const topY = 72;
    const botY = 468;
    for (let n = 0; n <= 25; n += 1) {
      const y = topY + (n / 25) * (botY - topY);
      const major = n % 5 === 0;
      ctx.strokeStyle = n === 0 ? '#dc2626' : '#0f172a';
      ctx.lineWidth = major ? 4 : 2;
      ctx.beginPath();
      ctx.moveTo(42, y);
      ctx.lineTo(major ? 86 : 66, y);
      ctx.stroke();

      if (major) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 24px "Inter", system-ui, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${n}`, 94, y);
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);

  useEffect(() => {
    return () => {
      springGeo.dispose();
      scaleTexture.dispose();
    };
  }, [springGeo, scaleTexture]);

  // Spring stretch from 0.16 (at 0 N) up to 0.56 (at 25 N) inside the 0.68-tall acrylic barrel
  const normForce = Math.min(1, Math.max(0, apparentWeightN / 25));
  const springStretch = 0.16 + normForce * 0.4;
  const barrelHeight = 0.68;
  const barrelCenterY = topMountY - 0.08 - barrelHeight / 2;
  const springAnchorY = topMountY - 0.11;
  const indicatorY = springAnchorY - springStretch;
  const hookY = barrelCenterY - barrelHeight / 2 - 0.06 - normForce * 0.16;

  return (
    <group position={[TANK_X, 0, 0]}>
      {/* Top Brass Suspension Ring */}
      <mesh position={[0, topMountY - 0.03, 0]}>
        <torusGeometry args={[0.032, 0.007, 10, 20]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
      </mesh>

      {/* Upper Knurled Zero-Adjust Aluminum Cap */}
      <mesh position={[0, topMountY - 0.075, 0]} castShadow>
        <cylinderGeometry args={[0.092, 0.092, 0.055, 24]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.32} />
      </mesh>

      {/* Inner 3D Helical Steel Spring */}
      <mesh
        geometry={springGeo}
        position={[0, springAnchorY, 0]}
        scale={[1, springStretch, 1]}
      >
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Bright Red Sliding Indicator Piston */}
      <mesh position={[0, indicatorY, 0]}>
        <cylinderGeometry args={[0.068, 0.068, 0.024, 24]} />
        <meshStandardMaterial color="#ef4444" roughness={0.3} />
      </mesh>

      {/* Plunger Rod extending from piston down through bottom cap */}
      <mesh position={[0, (indicatorY + hookY) / 2, 0]}>
        <cylinderGeometry args={[0.012, 0.012, Math.max(0.1, indicatorY - hookY), 12]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.88} roughness={0.2} />
      </mesh>

      {/* Lower Collar Cap */}
      <mesh position={[0, barrelCenterY - barrelHeight / 2 - 0.018, 0]}>
        <cylinderGeometry args={[0.09, 0.08, 0.036, 24]} />
        <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.32} />
      </mesh>

      {/* Transparent Acrylic Outer Cylinder */}
      <mesh position={[0, barrelCenterY, 0]}>
        <cylinderGeometry args={[0.086, 0.086, barrelHeight, 28, 1, true]} />
        <meshPhysicalMaterial
          color="#f8fafc"
          transparent
          opacity={0.28}
          roughness={0.08}
          clearcoat={1}
          depthWrite={false}
        />
      </mesh>

      {/* Front Calibrated Scale Strip */}
      <mesh position={[0, barrelCenterY, 0.088]}>
        <planeGeometry args={[0.11, barrelHeight * 0.92]} />
        <meshBasicMaterial map={scaleTexture} transparent />
      </mesh>

      {/* Bottom Brass Hook */}
      <mesh position={[0, hookY - 0.02, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.026, 0.006, 8, 18, Math.PI * 1.5]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
      </mesh>

      <Label3D
        position={[-0.58, barrelCenterY + 0.06, 0]}
        text={`Dinamometri: ${formatDecimalSq(apparentWeightN, 2)} N`}
        visible={showLabels}
      />
    </group>
  );
}

/** Animated Spout Overflow Water Droplets arcing from Eureka Spout into Beaker */
function OverflowDropletStream({
  displacedVolumeCm3,
  liquidColor,
}: {
  displacedVolumeCm3: number;
  liquidColor: string;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const prevVolRef = useRef(displacedVolumeCm3);
  const pourTimerRef = useRef(0);
  const clockRef = useRef(0);

  const DROP_COUNT = 18;
  const colorObj = useMemo(() => new THREE.Color(liquidColor), [liquidColor]);

  useFrame((_, rawDelta) => {
    const mesh = meshRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05);
    clockRef.current += dt;

    if (displacedVolumeCm3 > prevVolRef.current + 0.2) {
      pourTimerRef.current = 1.15;
    }
    prevVolRef.current = displacedVolumeCm3;
    pourTimerRef.current = Math.max(0, pourTimerRef.current - dt);

    const isPouring = pourTimerRef.current > 0 && displacedVolumeCm3 > 0.5;
    (mesh.material as THREE.MeshPhysicalMaterial).color.copy(colorObj);

    // Spout exit tip at (0.23, 0.84, 0) arcing into beaker at (BEAKER_X = 0.58, y = 0.35..0.65)
    const startX = TANK_X + 0.74; // 0.22
    const startY = 0.83;

    for (let i = 0; i < DROP_COUNT; i++) {
      if (isPouring) {
        const t = ((clockRef.current * 2.4 + i / DROP_COUNT) % 1);
        const x = startX + t * (BEAKER_X - startX) * 0.92;
        const y = startY - 0.12 * t - 0.42 * t * t;
        const z = Math.sin(i * 7.1) * 0.012;
        dummy.position.set(x, y, z);
        dummy.scale.set(0.85, 1.25, 0.85);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, DROP_COUNT]}
      frustumCulled={false}
    >
      <sphereGeometry args={[0.022, 10, 10]} />
      <meshPhysicalMaterial
        color={liquidColor}
        transparent
        opacity={0.72}
        roughness={0.08}
        clearcoat={1}
      />
    </instancedMesh>
  );
}

/** Realistic Benchtop Digital Electronic Scale + Graduated Measuring Beaker (0–300 mL) */
function ElectronicScaleAndBeaker3D({
  displacedVolumeCm3,
  displacedMassG,
  buoyantForceN,
  liquidColor,
  liquidOpacity,
  showLabels,
}: {
  displacedVolumeCm3: number;
  displacedMassG: number;
  buoyantForceN: number;
  liquidColor: string;
  liquidOpacity: number;
  showLabels: boolean;
}) {
  const { canvas, scaleTex } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 160;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, scaleTex: t };
  }, []);

  const beakerGradTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 512);

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 26px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('mL (cm³)', 108, 42);

    // Ticks from 50 to 300 mL
    const botY = 478;
    const topY = 68;
    for (let ml = 25; ml <= 300; ml += 25) {
      const y = botY - (ml / 300) * (botY - topY);
      const major = ml % 50 === 0;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = major ? 4 : 2.2;
      ctx.beginPath();
      ctx.moveTo(70, y);
      ctx.lineTo(major ? 126 : 102, y);
      ctx.stroke();

      if (major) {
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${ml}`, 136, y);
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0b2219';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#1e3a2f';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 20px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('TARE · NET', 22, 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 58px "Consolas", monospace';
    ctx.fillText(
      `${formatDecimalSq(displacedMassG, 0)} g  (${formatDecimalSq(buoyantForceN, 2)} N)`,
      canvas.width - 22,
      98
    );

    scaleTex.needsUpdate = true;
  }, [canvas, scaleTex, displacedMassG, buoyantForceN]);

  useEffect(() => {
    return () => {
      scaleTex.dispose();
      beakerGradTex.dispose();
    };
  }, [scaleTex, beakerGradTex]);

  const beakerH = 0.56;
  const maxLiquidH = 0.46;
  const liquidFillH = Math.max(0.004, (Math.min(300, displacedVolumeCm3) / 300) * maxLiquidH);

  return (
    <group position={[BEAKER_X, 0, 0]}>
      {/* Digital Precision Electronic Scale Body */}
      <mesh position={[0, 0.1, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[1.08, 0.18, 0.98]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.36} metalness={0.14} />
      </mesh>
      {/* Brushed Stainless-Steel Weighing Platter */}
      <mesh position={[0, SCALE_PAN_Y - 0.02, -0.02]} castShadow receiveShadow>
        <cylinderGeometry args={[0.38, 0.39, 0.035, 36]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
      </mesh>
      {/* Sloped Front LCD & Membrane Buttons */}
      <group position={[0, 0.11, 0.52]} rotation={[-0.45, 0, 0]}>
        <mesh>
          <boxGeometry args={[1.02, 0.2, 0.06]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} />
        </mesh>
        <mesh position={[-0.1, 0.01, 0.032]}>
          <planeGeometry args={[0.72, 0.15]} />
          <meshBasicMaterial map={scaleTex} toneMapped={false} />
        </mesh>
        {/* TARE & ON buttons */}
        {[0.33, 0.43].map((bx, idx) => (
          <mesh key={idx} position={[bx, 0.01, 0.035]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.032, 0.032, 0.015, 16]} />
            <meshStandardMaterial color={idx === 0 ? '#2563eb' : '#dc2626'} />
          </mesh>
        ))}
      </group>

      {/* Graduated Glass Beaker (0–300 mL) sitting on Weighing Pan */}
      <group position={[0, SCALE_PAN_Y, -0.02]}>
        {/* Glass bottom disc */}
        <mesh position={[0, 0.01, 0]}>
          <cylinderGeometry args={[0.25, 0.25, 0.02, 32]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.4}
            roughness={0.1}
            clearcoat={1}
          />
        </mesh>
        {/* Collected Displaced Liquid Column inside Beaker */}
        {displacedVolumeCm3 > 0.5 && (
          <mesh position={[0, 0.02 + liquidFillH / 2, 0]}>
            <cylinderGeometry args={[0.236, 0.236, liquidFillH, 32]} />
            <meshPhysicalMaterial
              color={liquidColor}
              transparent
              opacity={Math.min(0.75, liquidOpacity + 0.18)}
              roughness={0.08}
              clearcoat={1}
            />
          </mesh>
        )}
        {/* Outer Glass Cylinder Wall */}
        <mesh position={[0, beakerH / 2, 0]}>
          <cylinderGeometry args={[0.25, 0.25, beakerH, 32, 1, true]} />
          <meshPhysicalMaterial
            color="#f0f9ff"
            transparent
            opacity={0.28}
            roughness={0.06}
            clearcoat={1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Printed Graduation Markings */}
        <mesh position={[0, beakerH / 2, 0.253]}>
          <planeGeometry args={[0.24, beakerH * 0.92]} />
          <meshBasicMaterial map={beakerGradTex} transparent depthWrite={false} />
        </mesh>
      </group>

      <Label3D
        position={[0.24, 1.04, 0]}
        text={`Lëngu i zhvendosur: ${formatDecimalSq(displacedVolumeCm3, 0)} mL`}
        visible={showLabels}
      />
      <Label3D
        position={[0, -0.04, 0.72]}
        text={`Peshorja: ${formatDecimalSq(buoyantForceN, 2)} N`}
        visible={showLabels}
      />
    </group>
  );
}

/** Right Benchtop Archimedes Law Verification Console */
function ArchimedesAnalyzerConsole3D({
  position,
  weightInAirN,
  apparentWeightN,
  buoyantForceN,
  isMystery,
  children,
}: {
  position: [number, number, number];
  weightInAirN: number;
  apparentWeightN: number;
  buoyantForceN: number;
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
    ctx.fillText('LIGJI I ARKIMEDIT', 24, 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(isMystery ? 'TRUPI: ? X' : 'F_A = G_lëng', canvas.width - 24, 34);

    // Row 1: G0 (Weight in air)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 23px system-ui, sans-serif';
    ctx.fillText('Pesha në ajër G₀:', 24, 96);
    ctx.textAlign = 'right';
    ctx.font = 'bold 48px "Consolas", monospace';
    ctx.fillStyle = '#f87171';
    ctx.fillText(`${formatDecimalSq(weightInAirN, 2)} N`, canvas.width - 24, 96);

    // Row 2: Apparent weight G
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 23px system-ui, sans-serif';
    ctx.fillText('Në dinamometër G:', 24, 168);
    ctx.textAlign = 'right';
    ctx.font = 'bold 48px "Consolas", monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`${formatDecimalSq(apparentWeightN, 2)} N`, canvas.width - 24, 168);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 214);
    ctx.lineTo(canvas.width - 24, 214);
    ctx.stroke();

    // Row 3: Buoyant Force F_A
    ctx.textAlign = 'left';
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 25px system-ui, sans-serif';
    ctx.fillText('Forca e Arkimedit F_A:', 24, 266);
    ctx.textAlign = 'right';
    ctx.font = 'bold 54px "Consolas", monospace';
    ctx.fillStyle = '#34d399';
    ctx.fillText(`${formatDecimalSq(buoyantForceN, 2)} N`, canvas.width - 24, 266);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dd3fc';
    ctx.font = '600 20px system-ui, sans-serif';
    ctx.fillText(
      `Pesha e lëngut në peshore = ${formatDecimalSq(buoyantForceN, 2)} N`,
      canvas.width / 2,
      324
    );

    texture.needsUpdate = true;
  }, [canvas, texture, weightInAirN, apparentWeightN, buoyantForceN, isMystery]);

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
              color={i === 0 ? '#dc2626' : i === 1 ? '#0ea5e9' : '#475569'}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>
      {children}
    </group>
  );
}

function ArchimedesApparatus() {
  const bodyId = useArchimedesStore((s) => s.bodyId);
  const liquidId = useArchimedesStore((s) => s.liquidId);
  const volumeCm3 = useArchimedesStore((s) => s.volumeCm3);
  const loweringPct = useArchimedesStore((s) => s.loweringPct);
  const isReleased = useArchimedesStore((s) => s.isReleased);
  const showLabels = useArchimedesStore((s) => s.showLabels);
  const showVectors = useArchimedesStore((s) => s.showVectors);

  const body = getBodyById(bodyId);
  const liquid = getLiquidById(liquidId);
  const phys = computeArchimedes(bodyId, liquidId, volumeCm3, loweringPct, isReleased);

  // Cylinder body dimensions scale smoothly with volumeCm3 (50..250 cm³)
  const volScale = Math.cbrt(volumeCm3 / 150);
  const cylRadius = 0.165 * volScale;
  const cylHeight = 0.36 * volScale;

  // Compute target vertical center Y of the test cylinder
  let targetBodyBottomY = WATER_SURFACE_Y + 0.12;
  if (phys.behavior === 'sunk_free') {
    targetBodyBottomY = TANK_BOTTOM_Y + 0.02;
  } else if (phys.behavior === 'floating_free' || phys.behavior === 'floating_slack') {
    targetBodyBottomY = WATER_SURFACE_Y - phys.submergedFraction * cylHeight;
  } else {
    // Suspended: 0% => above water (WATER_SURFACE_Y + 0.12); 100% => fully submerged (WATER_SURFACE_Y - cylHeight - 0.10)
    if (loweringPct === 0) {
      targetBodyBottomY = WATER_SURFACE_Y + 0.12;
    } else {
      const subDepth = phys.submergedFraction * cylHeight + (loweringPct === 100 ? 0.08 : 0);
      targetBodyBottomY = WATER_SURFACE_Y - subDepth;
    }
  }
  const targetBodyCenterY = targetBodyBottomY + cylHeight / 2;

  // Stand elevator height moves smoothly with loweringPct
  const armHeightY = 2.74 - (loweringPct / 100) * 0.52;

  const bodyGroupRef = useRef<THREE.Group>(null);
  const cordMeshRef = useRef<THREE.Mesh>(null);
  const animYRef = useRef(targetBodyCenterY);
  const clockRef = useRef(0);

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

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    clockRef.current += dt;

    const bobbing =
      phys.behavior === 'floating_free' || phys.behavior === 'floating_slack'
        ? Math.sin(clockRef.current * 2.6) * 0.012
        : 0;

    const goalY = targetBodyCenterY + bobbing;
    animYRef.current += (goalY - animYRef.current) * (1 - Math.exp(-dt * 8.5));

    if (bodyGroupRef.current) {
      bodyGroupRef.current.position.set(TANK_X, animYRef.current, 0);
    }

    // Update suspension cord between dynamometer bottom hook and body top eye-ring
    if (cordMeshRef.current) {
      if (isReleased) {
        cordMeshRef.current.visible = false;
      } else {
        cordMeshRef.current.visible = true;
        const normForce = Math.min(1, Math.max(0, phys.apparentWeightN / 25));
        const barrelCenterY = armHeightY - 0.08 - 0.34;
        const hookBottomY = barrelCenterY - 0.34 - 0.08 - normForce * 0.16;
        const bodyTopEyeY = animYRef.current + cylHeight / 2 + 0.03;
        const cordLen = Math.max(0.02, hookBottomY - bodyTopEyeY);
        cordMeshRef.current.position.set(TANK_X, bodyTopEyeY + cordLen / 2, 0);
        cordMeshRef.current.scale.set(1, cordLen, 1);
      }
    }
  });

  return (
    <group>
      {/* Realistic Wooden Lab Bench (PBR Oak Texture Set) */}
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

      {/* 1. Left Side: Wooden Specimen Tray with Spare Cylinders */}
      <group position={[-2.95, 0, 0.16]}>
        <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.32, 0.12, 0.84]} />
          <meshStandardMaterial
            map={trayWoodTex.map}
            bumpMap={trayWoodTex.bumpMap}
            bumpScale={0.01}
            roughness={0.62}
            metalness={0.04}
          />
        </mesh>
        {TEST_BODIES.filter((b) => b.id !== bodyId)
          .slice(0, 5)
          .map((spec, idx) => {
            const col = (idx % 3) - 1;
            const row = Math.floor(idx / 3);
            return (
              <group
                key={spec.id}
                position={[col * 0.36, 0.24, row === 0 ? -0.16 : 0.18]}
              >
                <mesh castShadow>
                  <cylinderGeometry args={[0.11, 0.11, 0.24, 24]} />
                  <meshStandardMaterial
                    color={spec.color}
                    metalness={spec.metalness}
                    roughness={spec.roughness}
                  />
                </mesh>
                <mesh position={[0, 0.135, 0]}>
                  <torusGeometry args={[0.022, 0.005, 8, 16]} />
                  <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
                </mesh>
              </group>
            );
          })}
        <Label3D position={[0, 0.58, 0]} text="Mostrat e trupave" visible={showLabels} />
      </group>

      {/* 2. Tall Cast-Iron Retort Stand + Rack-and-Pinion Elevator Clamp */}
      <group>
        <group position={[-1.62, 0, -0.32]}>
          <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.92, 0.08, 0.72]} />
            <meshStandardMaterial color="#27364b" metalness={0.55} roughness={0.48} />
          </mesh>
          <mesh position={[0, 1.5, -0.16]} castShadow>
            <cylinderGeometry args={[0.036, 0.036, 2.92, 20]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>

        {/* Moving Elevator Bosshead + Brass Adjustment Handwheel + Horizontal Suspension Arm */}
        <group position={[-1.62, armHeightY, -0.48]}>
          <mesh castShadow>
            <boxGeometry args={[0.15, 0.16, 0.15]} />
            <meshStandardMaterial color="#475569" metalness={0.68} roughness={0.34} />
          </mesh>
          {/* Brass elevator wheel */}
          <mesh
            position={[-0.1, 0, 0.04]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <cylinderGeometry args={[0.065, 0.065, 0.025, 20]} />
            <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
          </mesh>
          {/* Horizontal Chrome Suspension Arm reaching over TANK_X */}
          <mesh position={[0.58, 0, 0.24]} rotation={[0.4, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 1.28, 14]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      </group>

      {/* 3. Tubular Classroom Spring Dynamometer (0–25 N) */}
      <SpringDynamometer3D
        topMountY={armHeightY}
        apparentWeightN={phys.apparentWeightN}
        showLabels={showLabels}
      />

      {/* Braided Suspension Cord */}
      <mesh ref={cordMeshRef}>
        <cylinderGeometry args={[0.006, 0.006, 1, 8]} />
        <meshStandardMaterial
          color={phys.behavior === 'floating_slack' ? '#94a3b8' : '#334155'}
          roughness={0.6}
        />
      </mesh>

      {/* 4. Active Test Cylinder + Force Vectors */}
      <group ref={bodyGroupRef} position={[TANK_X, targetBodyCenterY, 0]}>
        <mesh castShadow receiveShadow>
          <cylinderGeometry args={[cylRadius, cylRadius, cylHeight, 32]} />
          <meshStandardMaterial
            color={body.color}
            metalness={body.metalness}
            roughness={body.roughness}
          />
        </mesh>
        {/* Top brass eye-bolt */}
        <mesh position={[0, cylHeight / 2 + 0.024, 0]}>
          <torusGeometry args={[0.028, 0.006, 8, 18]} />
          <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
        </mesh>

        {/* Optional 3D Gravity (G0) & Buoyancy (F_A) Vectors */}
        {showVectors && (
          <>
            <VerticalForceArrow
              originY={0}
              offsetX={-0.06}
              direction={-1}
              forceN={phys.weightInAirN}
              color="#ef4444"
              label={`G₀ = ${formatDecimalSq(phys.weightInAirN, 2)} N`}
              showLabel={showLabels}
            />
            <VerticalForceArrow
              originY={0}
              offsetX={0.06}
              direction={1}
              forceN={phys.buoyantForceN}
              color="#10b981"
              label={`F_A = ${formatDecimalSq(phys.buoyantForceN, 2)} N`}
              showLabel={showLabels}
            />
          </>
        )}
      </group>

      {/* 5. Borosilicate Glass Eureka Overflow Vessel (Center) */}
      <group position={[TANK_X, 0, 0]}>
        {/* Dark rubberized tank mat */}
        <mesh position={[0, 0.02, 0]} receiveShadow>
          <cylinderGeometry args={[0.53, 0.54, 0.04, 36]} />
          <meshStandardMaterial color="#1e293b" roughness={0.85} />
        </mesh>

        {/* Glass Bottom */}
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.49, 0.49, 0.02, 36]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.4}
            roughness={0.1}
            clearcoat={1}
          />
        </mesh>

        {/* Liquid Volume inside Eureka Vessel (constant overflow height up to spout!) */}
        <mesh position={[0, 0.06 + (WATER_SURFACE_Y - 0.06) / 2, 0]}>
          <cylinderGeometry args={[0.472, 0.472, WATER_SURFACE_Y - 0.06, 36]} />
          <meshPhysicalMaterial
            color={liquid.color}
            transparent
            opacity={liquid.opacity}
            roughness={0.06}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
        {/* Bright Meniscus Surface Ring */}
        <mesh position={[0, WATER_SURFACE_Y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.47, 0.008, 10, 36]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.55} />
        </mesh>

        {/* Outer Borosilicate Glass Cylinder */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.49, 0.49, 1.22, 36, 1, true]} />
          <meshPhysicalMaterial
            color="#f0f9ff"
            transparent
            opacity={0.25}
            roughness={0.05}
            clearcoat={1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        {/* Upper Glass Rim */}
        <mesh position={[0, 1.26, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.49, 0.014, 12, 36]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.5}
            roughness={0.08}
            clearcoat={1}
          />
        </mesh>

        {/* Angled Glass Eureka Overflow Spout on Right Side -> pointing into Beaker */}
        <group position={[0.6, WATER_SURFACE_Y - 0.05, 0]} rotation={[0, 0, -Math.PI / 2 - 0.44]}>
          <mesh>
            <cylinderGeometry args={[0.032, 0.042, 0.34, 20, 1, true]} />
            <meshPhysicalMaterial
              color="#e0f2fe"
              transparent
              opacity={0.45}
              roughness={0.08}
              clearcoat={1}
              side={THREE.DoubleSide}
            />
          </mesh>
          {/* Thin liquid thread inside spout when liquid has displaced */}
          {phys.displacedVolumeCm3 > 0.5 && (
            <mesh>
              <cylinderGeometry args={[0.018, 0.022, 0.33, 14]} />
              <meshPhysicalMaterial
                color={liquid.color}
                transparent
                opacity={0.65}
                roughness={0.08}
              />
            </mesh>
          )}
        </group>

        <Label3D
          position={[0, -0.04, 0.62]}
          text={`Ena e Arkimedit (${liquid.shortLabel})`}
          visible={showLabels}
        />
      </group>

      {/* Animated Overflow Droplet Arc */}
      <OverflowDropletStream
        displacedVolumeCm3={phys.displacedVolumeCm3}
        liquidColor={liquid.color}
      />

      {/* 6. Graduated Measuring Beaker + Digital Precision Electronic Scale */}
      <ElectronicScaleAndBeaker3D
        displacedVolumeCm3={phys.displacedVolumeCm3}
        displacedMassG={phys.displacedLiquidMassG}
        buoyantForceN={phys.buoyantForceN}
        liquidColor={liquid.color}
        liquidOpacity={liquid.opacity}
        showLabels={showLabels}
      />

      {/* 7. Right Side: Archimedes Comparison Console */}
      <ArchimedesAnalyzerConsole3D
        position={[2.46, 0, 0.06]}
        weightInAirN={phys.weightInAirN}
        apparentWeightN={phys.apparentWeightN}
        buoyantForceN={phys.buoyantForceN}
        isMystery={body.isMystery}
      >
        <Label3D position={[0, 1.24, 0]} text="Analizuesi i pluskimit" visible={showLabels} />
      </ArchimedesAnalyzerConsole3D>
    </group>
  );
}

export function ArchimedesScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{
        position: ARCHIMEDES_CAMERA_PRESETS.overview.position,
        fov: 39,
        near: 0.1,
        far: 60,
      }}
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

      <ArchimedesApparatus />
      <ArchimedesCameraRig />
    </Canvas>
  );
}
