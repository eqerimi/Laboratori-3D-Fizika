import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useLeverStore, type LeverCameraPreset } from '../store/useLeverStore';
import { computeLever } from '../physics/lever';
import { formatDecimalSq } from '../physics/photoelectric';
import { createLabWallTexture, createOakBenchTextureSet } from './labTextures';

const PIVOT_X = -0.32;
const PIVOT_Y = 1.62;
const CM_TO_UNIT = 0.045; // 100 cm beam = 4.50 world units (-2.25 .. +2.25 around pivot)

const LEVER_CAMERA_PRESETS: Record<
  LeverCameraPreset,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  overview: { position: [0.05, 2.75, 9.15], target: [0.05, 0.92, 0.05] },
  fulcrum: { position: [-0.32, 1.78, 3.35], target: [-0.32, 1.32, 0.0] },
  weights: { position: [-0.55, 1.45, 4.8], target: [-0.35, 0.95, 0.0] },
  top: { position: [0.0, 8.3, 1.6], target: [0.0, 0.7, 0.0] },
};

function LeverCameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraPreset = useLeverStore((s) => s.cameraPreset);
  const cameraTrigger = useLeverStore((s) => s.cameraTrigger);

  const animatingRef = useRef(false);
  const goalPos = useRef(new THREE.Vector3(...LEVER_CAMERA_PRESETS.overview.position));
  const goalTarget = useRef(new THREE.Vector3(...LEVER_CAMERA_PRESETS.overview.target));

  useEffect(() => {
    const preset = LEVER_CAMERA_PRESETS[cameraPreset];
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

/** 3D Vertical Force Arrow */
function ForceVectorArrow({
  length,
  color,
  label,
  showLabel,
}: {
  length: number;
  color: string;
  label: string;
  showLabel: boolean;
}) {
  const shaftLen = Math.max(0.18, length - 0.14);
  return (
    <group position={[0, -0.06, 0.14]}>
      <mesh position={[0, -shaftLen / 2, 0]}>
        <cylinderGeometry args={[0.018, 0.018, shaftLen, 12]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.3}
        />
      </mesh>
      <mesh position={[0, -shaftLen - 0.07, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.052, 0.14, 16]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.35}
          roughness={0.3}
        />
      </mesh>
      <Label3D position={[0, -shaftLen - 0.24, 0]} text={label} visible={showLabel} />
    </group>
  );
}

/** Hanging Slotted Brass Lab Masses (or Mystery Package X) */
function HangingWeightAssembly({
  armX,
  massG,
  isMystery,
  forceN,
  vectorColor,
  vectorLabel,
  showVectors,
  showLabels,
  plumbRef,
}: {
  armX: number;
  massG: number;
  isMystery?: boolean;
  forceN: number;
  vectorColor: string;
  vectorLabel: string;
  showVectors: boolean;
  showLabels: boolean;
  plumbRef: React.RefObject<THREE.Group>;
}) {
  // Number of slotted brass discs (1..6) based on massG
  const discCount = Math.max(1, Math.min(6, Math.round(massG / 80)));
  const discRadius = 0.115 + (massG / 500) * 0.045;

  const mysteryTexture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#4c1d95';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#a78bfa';
    ctx.lineWidth = 14;
    ctx.strokeRect(12, 12, 232, 232);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 130px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('? X', 128, 134);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useEffect(() => () => mysteryTexture.dispose(), [mysteryTexture]);

  const arrowLength = 0.26 + (forceN / 5) * 0.55;

  return (
    <group position={[armX, 0, 0]}>
      {/* Sliding Machined Rider Stirrup Collar on Beam */}
      <mesh castShadow>
        <boxGeometry args={[0.11, 0.17, 0.14]} />
        <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.32} />
      </mesh>
      {/* Top Knurled Brass Thumbscrew */}
      <mesh position={[0, 0.115, 0]} castShadow>
        <cylinderGeometry args={[0.032, 0.026, 0.06, 18]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
      </mesh>
      {/* White index pointer line on rider */}
      <mesh position={[0, 0.03, 0.072]}>
        <boxGeometry args={[0.008, 0.09, 0.004]} />
        <meshBasicMaterial color="#ef4444" />
      </mesh>

      {/* Gravity-Vertical Plumb Hanger Group (counter-rotates against beam tilt!) */}
      <group ref={plumbRef} position={[0, -0.075, 0]}>
        {/* Steel S-hook & hanger stem */}
        <mesh position={[0, -0.04, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.028, 0.006, 8, 18]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
        <mesh position={[0, -0.24, 0]} castShadow>
          <cylinderGeometry args={[0.01, 0.01, 0.38, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
        </mesh>

        {isMystery ? (
          /* Riveted Mystery Cargo Block (? Pakoja X) */
          <group position={[0, -0.46, 0]}>
            <mesh position={[0, 0.18, 0]} rotation={[0, 0, 0]}>
              <torusGeometry args={[0.035, 0.008, 8, 18]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
            </mesh>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.34, 0.34, 0.34]} />
              <meshStandardMaterial map={mysteryTexture} roughness={0.42} metalness={0.25} />
            </mesh>
          </group>
        ) : (
          /* Slotted Brass Hanger Base + Stacked Turned-Brass Discs */
          <group position={[0, -0.43, 0]}>
            {/* Bottom hanger flange */}
            <mesh position={[0, 0, 0]} castShadow>
              <cylinderGeometry args={[discRadius * 1.04, discRadius * 1.04, 0.022, 28]} />
              <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.24} />
            </mesh>
            {/* Stacked Brass Slotted Discs */}
            {Array.from({ length: discCount }, (_, idx) => (
              <group key={idx} position={[0, 0.032 + idx * 0.046, 0]}>
                <mesh castShadow receiveShadow>
                  <cylinderGeometry args={[discRadius, discRadius, 0.04, 28]} />
                  <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
                </mesh>
                {/* Dark radial slot line */}
                <mesh position={[0, 0.021, discRadius * 0.45]}>
                  <boxGeometry args={[0.018, 0.004, discRadius * 0.9]} />
                  <meshBasicMaterial color="#422006" />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* Optional 3D Force Vector Arrow */}
        {showVectors && (
          <ForceVectorArrow
            length={arrowLength}
            color={vectorColor}
            label={vectorLabel}
            showLabel={showLabels}
          />
        )}
      </group>
    </group>
  );
}

/** Benchtop Digital Torque & Equilibrium Analyzer Console */
function TorqueAnalyzerConsole3D({
  position,
  leftMomentNcm,
  rightMomentNcm,
  hideLeftMoment,
  angleDeg,
  isBalanced,
  isLocked,
  children,
}: {
  position: [number, number, number];
  leftMomentNcm: number;
  rightMomentNcm: number;
  hideLeftMoment?: boolean;
  angleDeg: number;
  isBalanced: boolean;
  isLocked: boolean;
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

    // Header
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('ANALIZUESI I MOMENTEVE', 24, 34);

    // Status pill
    const statusText = isLocked
      ? 'BLLOKUAR'
      : isBalanced
        ? 'EKUILIBËR'
        : leftMomentNcm > rightMomentNcm
          ? 'MAJTAS ↓'
          : 'DJATHTAS ↓';
    const statusColor = isLocked ? '#38bdf8' : isBalanced ? '#34d399' : '#fbbf24';
    ctx.textAlign = 'right';
    ctx.fillStyle = statusColor;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(statusText, canvas.width - 24, 34);

    // M1 Row
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fca5a5';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('M₁ (Majtas)', 26, 104);
    ctx.textAlign = 'right';
    ctx.font = 'bold 54px "Consolas", monospace';
    ctx.fillStyle = '#f87171';
    ctx.fillText(
      hideLeftMoment ? '?  N·cm' : `${formatDecimalSq(leftMomentNcm, 1)} N·cm`,
      canvas.width - 26,
      104
    );

    // M2 Row
    ctx.textAlign = 'left';
    ctx.fillStyle = '#93c5fd';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('M₂ (Djathtas)', 26, 186);
    ctx.textAlign = 'right';
    ctx.font = 'bold 54px "Consolas", monospace';
    ctx.fillStyle = '#60a5fa';
    ctx.fillText(`${formatDecimalSq(rightMomentNcm, 1)} N·cm`, canvas.width - 26, 186);

    // Divider
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(24, 236);
    ctx.lineTo(canvas.width - 24, 236);
    ctx.stroke();

    // Angle & Balance Bar
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 22px system-ui, sans-serif';
    ctx.fillText('Këndi θ:', 26, 274);
    ctx.textAlign = 'right';
    ctx.font = 'bold 34px "Consolas", monospace';
    ctx.fillStyle = statusColor;
    ctx.fillText(`${formatDecimalSq(angleDeg, 1)}°`, canvas.width - 26, 274);

    // Balance bar
    const barW = canvas.width - 52;
    const barY = 308;
    ctx.fillStyle = '#162942';
    ctx.fillRect(26, barY, barW, 24);
    // Center hairline
    ctx.fillStyle = '#64748b';
    ctx.fillRect(canvas.width / 2 - 2, barY - 4, 4, 32);
    // Indicator dot
    const normShift = Math.max(-1, Math.min(1, (rightMomentNcm - leftMomentNcm) / 100));
    const markerX = canvas.width / 2 + normShift * (barW * 0.44);
    ctx.fillStyle = statusColor;
    ctx.fillRect(markerX - 14, barY + 2, 28, 20);

    texture.needsUpdate = true;
  }, [canvas, texture, leftMomentNcm, rightMomentNcm, hideLeftMoment, angleDeg, isBalanced, isLocked]);

  useEffect(() => () => texture.dispose(), [texture]);

  return (
    <group position={position}>
      {/* Rear fold-out tilt stand */}
      <mesh position={[0, 0.34, -0.22]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.76, 0.72, 0.04]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.03, -0.36]}>
        <boxGeometry args={[0.8, 0.05, 0.08]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>

      {/* Main Sloped Console Body */}
      <group position={[0, 0.54, 0.02]} rotation={[-0.36, 0, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.12, 1.06, 0.24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.62} metalness={0.18} />
        </mesh>
        <mesh position={[0, 0, 0.122]}>
          <boxGeometry args={[1.02, 0.96, 0.015]} />
          <meshStandardMaterial color="#dbe2ec" roughness={0.36} metalness={0.22} />
        </mesh>
        {/* LCD Screen */}
        <mesh position={[0, 0.14, 0.132]}>
          <planeGeometry args={[0.9, 0.62]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
        {/* Tactile buttons */}
        {[-0.28, -0.09, 0.1, 0.29].map((bx, i) => (
          <mesh key={i} position={[bx, -0.28, 0.138]}>
            <boxGeometry args={[0.13, 0.08, 0.02]} />
            <meshStandardMaterial
              color={i === 0 ? '#dc2626' : i === 1 ? '#16a34a' : '#475569'}
              roughness={0.4}
            />
          </mesh>
        ))}
      </group>
      {children}
    </group>
  );
}

/** Wooden Classroom Slotted-Mass Organizer Block (Left of Bench) */
function SpareWeightRack3D({
  position,
  useMysteryMass,
  children,
}: {
  position: [number, number, number];
  useMysteryMass: boolean;
  children?: React.ReactNode;
}) {
  const trayWoodTex = useMemo(() => createOakBenchTextureSet({ repeat: [0.6, 0.5], seed: 108 }), []);
  useEffect(() => () => trayWoodTex.dispose(), [trayWoodTex]);

  return (
    <group position={position}>
      {/* Lacquered beechwood organizer tray */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.18, 0.18, 0.72]} />
        <meshStandardMaterial
          map={trayWoodTex.map}
          bumpMap={trayWoodTex.bumpMap}
          bumpScale={0.01}
          roughness={0.58}
          metalness={0.04}
        />
      </mesh>
      {/* Spare turned-brass lab masses in sockets */}
      {[
        { x: -0.38, z: -0.14, r: 0.085, h: 0.16 },
        { x: -0.14, z: -0.14, r: 0.1, h: 0.22 },
        { x: 0.14, z: -0.14, r: 0.115, h: 0.28 },
        { x: 0.41, z: -0.14, r: 0.13, h: 0.34 },
      ].map((w, idx) => (
        <group key={idx} position={[w.x, 0.18 + w.h / 2, w.z]}>
          <mesh castShadow>
            <cylinderGeometry args={[w.r, w.r, w.h, 24]} />
            <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, w.h / 2 + 0.03, 0]}>
            <cylinderGeometry args={[0.028, 0.02, 0.06, 16]} />
            <meshStandardMaterial color="#eab308" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Spare Mystery Package sitting on rack when not hung on the lever */}
      {!useMysteryMass && (
        <group position={[0, 0.32, 0.16]}>
          <mesh castShadow>
            <boxGeometry args={[0.26, 0.26, 0.26]} />
            <meshStandardMaterial color="#5b21b6" roughness={0.42} metalness={0.28} />
          </mesh>
          <mesh position={[0, 0.15, 0]}>
            <torusGeometry args={[0.026, 0.006, 8, 16]} />
            <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
          </mesh>
        </group>
      )}
      {children}
    </group>
  );
}

function LeverApparatus() {
  const leftMassG = useLeverStore((s) => s.leftMassG);
  const useMysteryMass = useLeverStore((s) => s.useMysteryMass);
  const leftArmCm = useLeverStore((s) => s.leftArmCm);
  const rightMassG = useLeverStore((s) => s.rightMassG);
  const rightArmCm = useLeverStore((s) => s.rightArmCm);
  const isLocked = useLeverStore((s) => s.isLocked);
  const showLabels = useLeverStore((s) => s.showLabels);
  const showVectors = useLeverStore((s) => s.showVectors);

  const phys = computeLever(
    leftMassG,
    useMysteryMass,
    leftArmCm,
    rightMassG,
    rightArmCm,
    isLocked
  );

  const beamGroupRef = useRef<THREE.Group>(null);
  const leftPlumbRef = useRef<THREE.Group>(null);
  const rightPlumbRef = useRef<THREE.Group>(null);
  const lockForkRef = useRef<THREE.Group>(null);
  const bubbleRef = useRef<THREE.Mesh>(null);

  const rotState = useRef({ angleRad: 0, vel: 0 });

  // 100 cm Calibrated Meter Beam Texture (-50 cm .. 0 .. +50 cm)
  const beamTexture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 2048;
    c.height = 160;
    const ctx = c.getContext('2d')!;

    // Brushed anodized champagne-silver meter bar
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, c.width, 16);
    ctx.fillRect(0, c.height - 16, c.width, 16);

    const padX = 24;
    const usableW = c.width - padX * 2;

    // 0..100 ticks (-50 cm to +50 cm)
    for (let cm = -50; cm <= 50; cm++) {
      const frac = (cm + 50) / 100;
      const x = padX + frac * usableW;
      const isTen = cm % 10 === 0;
      const isFive = cm % 5 === 0;

      ctx.strokeStyle = cm === 0 ? '#dc2626' : '#0f172a';
      ctx.lineWidth = isTen ? 5 : isFive ? 3.5 : 1.8;
      const tickH = isTen ? 52 : isFive ? 36 : 20;

      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x, 16 + tickH);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(x, c.height - 16);
      ctx.lineTo(x, c.height - 16 - tickH * 0.65);
      ctx.stroke();

      if (isTen) {
        ctx.fillStyle = cm === 0 ? '#dc2626' : '#0f172a';
        ctx.font = 'bold 34px "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${Math.abs(cm)}`, x, 92);
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }, []);

  // Protractor Scale Plate Texture (-20° .. 0° .. +20°)
  const protractorTexture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const ctx = c.getContext('2d')!;

    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, c.width - 8, c.height - 8);

    const cx = c.width / 2;
    const cy = 24;
    const r = 195;

    for (let deg = -20; deg <= 20; deg += 2) {
      const a = Math.PI / 2 + (deg * Math.PI) / 180;
      const major = deg % 10 === 0;
      ctx.strokeStyle = deg === 0 ? '#16a34a' : '#1e293b';
      ctx.lineWidth = deg === 0 ? 5 : major ? 3.5 : 1.8;
      const r1 = major ? r - 28 : r - 15;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      ctx.stroke();

      if (major) {
        ctx.fillStyle = deg === 0 ? '#15803d' : '#0f172a';
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${Math.abs(deg)}°`, cx + Math.cos(a) * (r - 48), cy + Math.sin(a) * (r - 48));
      }
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  useEffect(() => {
    return () => {
      beamTexture.dispose();
      protractorTexture.dispose();
    };
  }, [beamTexture, protractorTexture]);

  // Smooth spring-damped rotational dynamics for the lever beam & hanging weights
  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.04);
    const s = useLeverStore.getState();
    const curPhys = computeLever(
      s.leftMassG,
      s.useMysteryMass,
      s.leftArmCm,
      s.rightMassG,
      s.rightArmCm,
      s.isLocked
    );

    // Positive targetAngleDeg (M2 > M1, right heavier) => negative Z rotation (clockwise, right arm goes down)
    const targetRotZ = -(curPhys.targetAngleDeg * Math.PI) / 180;
    const stiffness = s.isLocked ? 65 : 18;
    const damping = s.isLocked ? 14 : 4.2;

    const diff = targetRotZ - rotState.current.angleRad;
    rotState.current.vel += (diff * stiffness - rotState.current.vel * damping) * dt;
    rotState.current.angleRad += rotState.current.vel * dt;

    // Softly bounce at ±18.2° bumper stop
    const maxRad = (18.2 * Math.PI) / 180;
    if (rotState.current.angleRad > maxRad) {
      rotState.current.angleRad = maxRad;
      rotState.current.vel = -Math.abs(rotState.current.vel) * 0.22;
    } else if (rotState.current.angleRad < -maxRad) {
      rotState.current.angleRad = -maxRad;
      rotState.current.vel = Math.abs(rotState.current.vel) * 0.22;
    }

    const rotZ = rotState.current.angleRad;
    if (beamGroupRef.current) {
      beamGroupRef.current.rotation.z = rotZ;
    }
    // Keep both hanging weights strictly plumb vertical under gravity!
    if (leftPlumbRef.current) {
      leftPlumbRef.current.rotation.z = -rotZ;
    }
    if (rightPlumbRef.current) {
      rightPlumbRef.current.rotation.z = -rotZ;
    }
    // Spirit level air bubble drifts toward the higher side!
    if (bubbleRef.current) {
      bubbleRef.current.position.x = THREE.MathUtils.clamp(-rotZ * 0.42, -0.09, 0.09);
    }
    // Mechanical locking pins slide up when locked, down when unlocked
    if (lockForkRef.current) {
      const targetLockY = s.isLocked ? 0.0 : -0.26;
      lockForkRef.current.position.y += (targetLockY - lockForkRef.current.position.y) * (1 - Math.exp(-dt * 12));
    }
  });

  const leftArmUnits = -leftArmCm * CM_TO_UNIT;
  const rightArmUnits = rightArmCm * CM_TO_UNIT;

  const oakBenchTex = useMemo(() => createOakBenchTextureSet({ repeat: [2.7, 1.0], seed: 42 }), []);
  const wallTex = useMemo(() => createLabWallTexture({ repeat: [2.0, 1] }), []);
  useEffect(() => {
    return () => {
      oakBenchTex.dispose();
      wallTex.dispose();
    };
  }, [oakBenchTex, wallTex]);

  return (
    <group>
      {/* Realistic Wooden Lab Bench */}
      <group position={[0, -0.1, 0]}>
        <mesh receiveShadow castShadow>
          <boxGeometry args={[9.4, 0.2, 3.5]} />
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
          <boxGeometry args={[9.42, 0.205, 0.025]} />
          <meshStandardMaterial color="#4a4035" roughness={0.6} />
        </mesh>
        {[
          [-4.2, -1.35, -1.3],
          [4.2, -1.35, -1.3],
          [-4.2, -1.35, 1.3],
          [4.2, -1.35, 1.3],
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

      {/* 1. Left Side: Wooden Slotted-Mass Storage Block */}
      <SpareWeightRack3D position={[-3.38, 0, 0.16]} useMysteryMass={useMysteryMass}>
        <Label3D position={[0, 0.72, 0]} text="Pesha rezervë" visible={showLabels} />
      </SpareWeightRack3D>

      {/* 2. Center: Cast-Iron Fulcrum Stand, Protractor, Lock Fork & Bumper Stops */}
      <group position={[PIVOT_X, 0, 0]}>
        {/* Heavy cast-iron stepped H-base */}
        <mesh position={[0, 0.045, 0]} castShadow receiveShadow>
          <boxGeometry args={[1.32, 0.09, 0.86]} />
          <meshStandardMaterial color="#27364b" metalness={0.55} roughness={0.48} />
        </mesh>
        {/* 4 rubber feet */}
        {[
          [-0.56, 0.015, -0.34],
          [0.56, 0.015, -0.34],
          [-0.56, 0.015, 0.34],
          [0.56, 0.015, 0.34],
        ].map((p, idx) => (
          <mesh key={idx} position={p as [number, number, number]}>
            <cylinderGeometry args={[0.055, 0.065, 0.03, 14]} />
            <meshStandardMaterial color="#0f172a" roughness={0.85} />
          </mesh>
        ))}

        {/* Twin vertical steel uprights (front & back of beam) */}
        <mesh position={[0, 0.88, -0.11]} castShadow>
          <boxGeometry args={[0.16, 1.62, 0.05]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.32} />
        </mesh>
        <mesh position={[0, 0.88, 0.11]} castShadow>
          <boxGeometry args={[0.16, 1.62, 0.05]} />
          <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.32} />
        </mesh>

        {/* Precision Chrome Fulcrum Axle & Brass Bearing Caps */}
        <mesh position={[0, PIVOT_Y, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.038, 0.038, 0.34, 24]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.14} />
        </mesh>
        <mesh position={[0, PIVOT_Y, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.03, 24]} />
          <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.2} />
        </mesh>

        {/* Calibrated Protractor Degree Plate below pivot */}
        <mesh position={[0, PIVOT_Y - 0.34, 0.14]}>
          <planeGeometry args={[0.52, 0.26]} />
          <meshBasicMaterial map={protractorTexture} />
        </mesh>

        {/* Equilibrium Status Indicator Lamp */}
        <mesh position={[0, 0.24, 0.145]}>
          <sphereGeometry args={[0.038, 16, 16]} />
          <meshStandardMaterial
            color={isLocked ? '#38bdf8' : phys.isBalanced ? '#22c55e' : '#f59e0b'}
            emissive={isLocked ? '#0284c7' : phys.isBalanced ? '#16a34a' : '#d97706'}
            emissiveIntensity={1.1}
          />
        </mesh>

        {/* Retractable Mechanical Beam-Lock Fork */}
        <group ref={lockForkRef}>
          {[-0.42, 0.42].map((lx, i) => (
            <group key={i} position={[lx, 0, 0]}>
              <mesh position={[0, 0.78, 0]} castShadow>
                <cylinderGeometry args={[0.022, 0.022, 1.48, 14]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.22} />
              </mesh>
              {/* Red rubber U-cradle right below horizontal beam */}
              <mesh position={[0, PIVOT_Y - 0.09, 0]}>
                <boxGeometry args={[0.09, 0.04, 0.13]} />
                <meshStandardMaterial color="#dc2626" roughness={0.65} />
              </mesh>
            </group>
          ))}
        </group>

        <Label3D position={[0, 0.42, 0.45]} text="Pikëmbështetja (0 cm)" visible={showLabels} />
      </group>

      {/* Built-in Brass Tilt-Stop Pins on the Fulcrum Stand Uprights */}
      {[-0.14, 0.14].map((dx, i) => (
        <mesh
          key={i}
          position={[PIVOT_X + dx, PIVOT_Y - 0.11, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        >
          <cylinderGeometry args={[0.016, 0.016, 0.28, 14]} />
          <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
        </mesh>
      ))}

      {/* 3. Rotating 100 cm Calibrated Lever Beam + Spirit Level + Hanging Masses */}
      <group ref={beamGroupRef} position={[PIVOT_X, PIVOT_Y, 0]}>
        {/* Main Meter Bar Body (4.58 units wide; markings span 4.50 units = 100 cm) */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[4.58, 0.13, 0.09]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.55} roughness={0.32} />
        </mesh>
        {/* Printed Front Ruler Scale */}
        <mesh position={[0, 0, 0.046]}>
          <planeGeometry args={[4.54, 0.125]} />
          <meshStandardMaterial map={beamTexture} roughness={0.4} />
        </mesh>
        {/* Dark protective end caps */}
        {[-2.3, 2.3].map((ex, i) => (
          <mesh key={i} position={[ex, 0, 0]}>
            <boxGeometry args={[0.035, 0.138, 0.098]} />
            <meshStandardMaterial color="#1e293b" roughness={0.5} />
          </mesh>
        ))}

        {/* Plumb Equilibrium Pointer Needle sweeping over the Protractor */}
        <mesh position={[0, -0.21, 0.155]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.02, 0.34, 12]} />
          <meshStandardMaterial color="#dc2626" roughness={0.3} />
        </mesh>

        {/* Top-Center Spirit Bubble Level */}
        <group position={[0, 0.1, 0]}>
          <mesh>
            <boxGeometry args={[0.3, 0.065, 0.08]} />
            <meshStandardMaterial color="#1e293b" roughness={0.45} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0.01, 0]}>
            <cylinderGeometry args={[0.024, 0.024, 0.24, 16]} />
            <meshPhysicalMaterial
              color="#bef264"
              transparent
              opacity={0.55}
              roughness={0.08}
              clearcoat={1}
            />
          </mesh>
          {/* Moving air bubble */}
          <mesh ref={bubbleRef} position={[0, 0.015, 0]}>
            <sphereGeometry args={[0.02, 14, 14]} />
            <meshBasicMaterial color="#ffffff" />
          </mesh>
        </group>

        {/* Optional Horizontal Moment-Arm Highlight Bars (d1 & d2) */}
        {showVectors && (
          <>
            <mesh position={[leftArmUnits / 2, 0.088, 0]}>
              <boxGeometry args={[Math.abs(leftArmUnits), 0.02, 0.025]} />
              <meshBasicMaterial color="#ef4444" />
            </mesh>
            <Label3D
              position={[leftArmUnits / 2, 0.24, 0]}
              text={`d₁ = ${leftArmCm} cm`}
              visible={showLabels}
            />

            <mesh position={[rightArmUnits / 2, 0.088, 0]}>
              <boxGeometry args={[rightArmUnits, 0.02, 0.025]} />
              <meshBasicMaterial color="#2563eb" />
            </mesh>
            <Label3D
              position={[rightArmUnits / 2, 0.24, 0]}
              text={`d₂ = ${rightArmCm} cm`}
              visible={showLabels}
            />
          </>
        )}

        {/* Left Hanging Weight / Mystery Package X */}
        <HangingWeightAssembly
          armX={leftArmUnits}
          massG={phys.effectiveLeftMassG}
          isMystery={useMysteryMass}
          forceN={phys.leftForceN}
          vectorColor="#ef4444"
          vectorLabel={
            useMysteryMass
              ? 'F₁ = ? N (Pakoja X)'
              : `F₁ = ${formatDecimalSq(phys.leftForceN, 2)} N`
          }
          showVectors={showVectors}
          showLabels={showLabels}
          plumbRef={leftPlumbRef}
        />

        {/* Right Hanging Balancing Weight */}
        <HangingWeightAssembly
          armX={rightArmUnits}
          massG={rightMassG}
          forceN={phys.rightForceN}
          vectorColor="#2563eb"
          vectorLabel={`F₂ = ${formatDecimalSq(phys.rightForceN, 2)} N`}
          showVectors={showVectors}
          showLabels={showLabels}
          plumbRef={rightPlumbRef}
        />
      </group>

      {/* 4. Right Side: Benchtop Digital Torque & Equilibrium Analyzer */}
      <TorqueAnalyzerConsole3D
        position={[3.08, 0, 0.08]}
        leftMomentNcm={phys.leftMomentNcm}
        rightMomentNcm={phys.rightMomentNcm}
        hideLeftMoment={useMysteryMass}
        angleDeg={phys.targetAngleDeg}
        isBalanced={phys.isBalanced}
        isLocked={isLocked}
      >
        <Label3D position={[0, 1.26, 0]} text="Analizuesi i momenteve" visible={showLabels} />
      </TorqueAnalyzerConsole3D>
    </group>
  );
}

export function LeverScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: LEVER_CAMERA_PRESETS.overview.position, fov: 39, near: 0.1, far: 60 }}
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

      <LeverApparatus />
      <LeverCameraRig />
    </Canvas>
  );
}
