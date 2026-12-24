import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  ANALOG_OBJECTIVES,
  computeAnalogMicroscope,
} from '../physics/analogMicroscope';
import {
  useAnalogMicroscopeStore,
  type AnalogScopeCameraPreset,
} from '../store/useAnalogMicroscopeStore';
import { createLabWallTexture, createOakBenchTextureSet } from './labTextures';

const VIEW_SIZE = 768;

const CAMERA_PRESETS: Record<
  AnalogScopeCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0.35, 3.25, 10.8], target: [0.22, 1.48, 0] },
  eyepiece: { pos: [1.55, 1.85, 4.95], target: [1.82, 1.66, 0.05] },
  condenser: { pos: [-0.95, 1.25, 2.75], target: [-1.42, 0.72, 0.18] },
  top: { pos: [0.25, 7.6, 1.45], target: [0.25, 0.9, 0] },
};

function LabLabel({
  position,
  children,
  visible,
}: {
  position: [number, number, number];
  children: React.ReactNode;
  visible: boolean;
}) {
  if (!visible) return null;
  return (
    <Html position={position} center distanceFactor={9.5} zIndexRange={[10, 0]}>
      <div className="pointer-events-none whitespace-nowrap rounded-full border border-slate-300/90 bg-white/92 px-2.5 py-0.5 text-[10.5px] font-semibold text-slate-800 shadow-xs backdrop-blur-sm">
        {children}
      </div>
    </Html>
  );
}

function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawAnalogSpecimen(
  ctx: CanvasRenderingContext2D,
  specimenId: string,
  fovUm: number,
  stageXMm: number,
  stageYMm: number,
  cx: number,
  cy: number
) {
  const pxPerUm = VIEW_SIZE / fovUm;
  const panXUm = stageXMm * 240;
  const panYUm = stageYMm * 240;

  ctx.save();
  ctx.translate(cx - panXUm * pxPerUm, cy + panYUm * pxPerUm);

  if (specimenId === 'paramecium') {
    const rand = seededRandom(23);
    for (let i = 0; i < 16; i++) {
      const ux = i === 0 ? 0 : (rand() - 0.5) * 900;
      const uy = i === 0 ? 0 : (rand() - 0.5) * 760;
      const x = ux * pxPerUm;
      const y = uy * pxPerUm;
      const len = 90 * pxPerUm; // ~180 μm long
      const wid = 26 * pxPerUm;
      const rot = i === 0 ? -0.35 : rand() * Math.PI;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      // Outer translucent body
      ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
      ctx.strokeStyle = '#0369a1';
      ctx.lineWidth = Math.max(1.2, Math.min(4, len * 0.025));
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(4, len), Math.max(2, wid), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Oral groove
      ctx.strokeStyle = 'rgba(2, 132, 199, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-len * 0.08, wid * 0.14, len * 0.48, wid * 0.26, 0.1, 0, Math.PI);
      ctx.stroke();

      // Macronucleus & vacuoles
      ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
      ctx.beginPath();
      ctx.ellipse(len * 0.1, -wid * 0.05, Math.max(2, len * 0.22), Math.max(1.5, wid * 0.3), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.beginPath();
      ctx.arc(-len * 0.58, 0, Math.max(1.2, wid * 0.22), 0, Math.PI * 2);
      ctx.arc(len * 0.56, 0, Math.max(1.2, wid * 0.2), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (specimenId === 'onion') {
    const cellW = 130 * pxPerUm;
    const cellH = 62 * pxPerUm;
    const cols = Math.ceil((VIEW_SIZE * 1.6) / Math.max(cellW, 18)) + 3;
    const rows = Math.ceil((VIEW_SIZE * 1.6) / Math.max(cellH, 12)) + 3;
    const rand = seededRandom(19);

    for (let r = -rows; r <= rows; r++) {
      const stagger = (Math.abs(r) % 2) * cellW * 0.5;
      for (let c = -cols; c <= cols; c++) {
        const x = c * cellW + stagger;
        const y = r * cellH;
        if (Math.abs(x - panXUm * pxPerUm) > VIEW_SIZE * 0.65) continue;
        if (Math.abs(y + panYUm * pxPerUm) > VIEW_SIZE * 0.65) continue;

        ctx.fillStyle = rand() > 0.5 ? '#fdf4ff' : '#fae8ff';
        ctx.strokeStyle = '#7e22ce';
        ctx.lineWidth = Math.max(1.2, Math.min(4.5, cellW * 0.04));
        ctx.fillRect(x - cellW * 0.5, y - cellH * 0.5, cellW, cellH);
        ctx.strokeRect(x - cellW * 0.5, y - cellH * 0.5, cellW, cellH);

        const nr = Math.max(2, 10 * pxPerUm);
        ctx.fillStyle = 'rgba(126, 34, 206, 0.72)';
        ctx.beginPath();
        ctx.arc(
          x + (rand() - 0.5) * cellW * 0.4,
          y + (rand() - 0.5) * cellH * 0.3,
          nr,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }
  } else if (specimenId === 'blood') {
    const r = 4 * pxPerUm;
    const rand = seededRandom(31);
    for (let i = 0; i < 380; i++) {
      const x = (rand() - 0.5) * 1200 * pxPerUm;
      const y = (rand() - 0.5) * 1200 * pxPerUm;
      if (Math.abs(x - panXUm * pxPerUm) > VIEW_SIZE * 0.6) continue;
      if (Math.abs(y + panYUm * pxPerUm) > VIEW_SIZE * 0.6) continue;

      if (i % 42 === 0) {
        const wr = 7 * pxPerUm;
        ctx.fillStyle = '#e9d5ff';
        ctx.strokeStyle = '#6b21a8';
        ctx.lineWidth = Math.max(1, wr * 0.14);
        ctx.beginPath();
        ctx.arc(x, y, wr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = '#be123c';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.5, r), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fecdd3';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.7, r * 0.42), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (specimenId === 'diatom') {
    const rand = seededRandom(55);
    for (let i = 0; i < 24; i++) {
      const x = (i === 0 ? 0 : (rand() - 0.5) * 850) * pxPerUm;
      const y = (i === 0 ? 0 : (rand() - 0.5) * 850) * pxPerUm;
      const rr = 27.5 * pxPerUm; // ~55 μm diameter
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = 'rgba(6, 182, 212, 0.22)';
      ctx.strokeStyle = '#0e7490';
      ctx.lineWidth = Math.max(1.2, rr * 0.08);
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(3, rr), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rr * 0.22, Math.sin(a) * rr * 0.22);
        ctx.lineTo(Math.cos(a) * rr * 0.92, Math.sin(a) * rr * 0.92);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else {
    // Mystery specimen "? Mostra X": exact 35 μm outer diameter micro-rings on 95 μm grid
    const outerR = 17.5 * pxPerUm; // Diameter = 35 μm
    const innerR = 9.5 * pxPerUm;
    const spacing = 95 * pxPerUm;
    const cols = Math.ceil((VIEW_SIZE * 1.4) / Math.max(spacing, 20)) + 2;
    const rows = Math.ceil((VIEW_SIZE * 1.4) / Math.max(spacing, 20)) + 2;

    for (let r = -rows; r <= rows; r++) {
      for (let c = -cols; c <= cols; c++) {
        const x = c * spacing;
        const y = r * spacing;
        if (Math.abs(x - panXUm * pxPerUm) > VIEW_SIZE * 0.65) continue;
        if (Math.abs(y + panYUm * pxPerUm) > VIEW_SIZE * 0.65) continue;

        ctx.fillStyle = '#0284c7';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, outerR), 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f0f9ff';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1, innerR), 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = Math.max(1, outerR * 0.1);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(2, outerR), 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const lerpingRef = useRef(false);
  const targetPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.pos));
  const targetLook = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));
  const lastTrigger = useRef(-1);

  useFrame((_, delta) => {
    const state = useAnalogMicroscopeStore.getState();
    if (state.cameraTrigger !== lastTrigger.current) {
      lastTrigger.current = state.cameraTrigger;
      const p = CAMERA_PRESETS[state.cameraPreset];
      targetPos.current.set(...p.pos);
      targetLook.current.set(...p.target);
      lerpingRef.current = true;
    }

    if (lerpingRef.current && controlsRef.current) {
      const t = 1 - Math.exp(-delta * 6.5);
      camera.position.lerp(targetPos.current, t);
      controlsRef.current.target.lerp(targetLook.current, t);
      controlsRef.current.update();
      if (
        camera.position.distanceTo(targetPos.current) < 0.025 &&
        controlsRef.current.target.distanceTo(targetLook.current) < 0.025
      ) {
        lerpingRef.current = false;
      }
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.07}
      minDistance={1.8}
      maxDistance={15}
      maxPolarAngle={Math.PI * 0.49}
      onStart={() => {
        lerpingRef.current = false;
      }}
      target={CAMERA_PRESETS.overview.target}
    />
  );
}

function AnalogMicroscopeRig() {
  const specimenId = useAnalogMicroscopeStore((s) => s.specimenId);
  const objectiveIndex = useAnalogMicroscopeStore((s) => s.objectiveIndex);
  const eyepieceIndex = useAnalogMicroscopeStore((s) => s.eyepieceIndex);
  const focusMm = useAnalogMicroscopeStore((s) => s.focusMm);
  const irisPct = useAnalogMicroscopeStore((s) => s.irisPct);
  const lightPct = useAnalogMicroscopeStore((s) => s.lightPct);
  const stageXMm = useAnalogMicroscopeStore((s) => s.stageXMm);
  const stageYMm = useAnalogMicroscopeStore((s) => s.stageYMm);
  const showMicrometer = useAnalogMicroscopeStore((s) => s.showMicrometer);
  const showLabels = useAnalogMicroscopeStore((s) => s.showLabels);
  const explodeAmount = useAnalogMicroscopeStore((s) => s.explodeAmount);

  const phys = useMemo(
    () =>
      computeAnalogMicroscope(
        specimenId,
        objectiveIndex,
        eyepieceIndex,
        focusMm,
        irisPct,
        lightPct
      ),
    [specimenId, objectiveIndex, eyepieceIndex, focusMm, irisPct, lightPct]
  );

  const turretRef = useRef<THREE.Group>(null);
  const coarseLeftRef = useRef<THREE.Group>(null);
  const coarseRightRef = useRef<THREE.Group>(null);
  const stageGroupRef = useRef<THREE.Group>(null);
  const slideGroupRef = useRef<THREE.Group>(null);
  const irisLeverRef = useRef<THREE.Group>(null);

  // Circular Eyepiece View CanvasTexture
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = VIEW_SIZE;
    c.height = VIEW_SIZE;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    return () => {
      texture.dispose();
    };
  }, [texture]);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cx = VIEW_SIZE * 0.5;
    const cy = VIEW_SIZE * 0.5;
    const radius = VIEW_SIZE * 0.48;

    ctx.clearRect(0, 0, VIEW_SIZE, VIEW_SIZE);
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // Base brightfield background
    ctx.fillStyle = phys.specimen.bgColor;
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    // Draw specimen with live defocus blur & contrast
    ctx.save();
    const filterParts: string[] = [];
    if (phys.blurPx > 0.2) filterParts.push(`blur(${phys.blurPx.toFixed(1)}px)`);
    filterParts.push(`contrast(${Math.round(phys.contrastFactor * 100)}%)`);
    ctx.filter = filterParts.join(' ');
    drawAnalogSpecimen(ctx, specimenId, phys.fovUm, stageXMm, stageYMm, cx, cy);
    ctx.restore();

    // Brightness modulation from illuminator & iris diaphragm
    if (phys.brightnessFactor < 1) {
      const darkAlpha = Math.min(0.9, 1 - phys.brightnessFactor);
      ctx.fillStyle = `rgba(6, 10, 18, ${darkAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);
    } else if (phys.brightnessFactor > 1.03) {
      const alpha = Math.min(0.24, (phys.brightnessFactor - 1) * 0.85);
      ctx.fillStyle = `rgba(255, 255, 240, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);
    }

    // Authentic circular optical vignette
    const vig = ctx.createRadialGradient(cx, cy, radius * 0.62, cx, cy, radius);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(0.88, 'rgba(8,12,24,0.28)');
    vig.addColorStop(1, 'rgba(2,4,10,0.92)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    // Classic analog microscope black optical pointer needle (from lower-right toward center)
    ctx.strokeStyle = 'rgba(10, 10, 14, 0.88)';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + radius * 0.92, cy + radius * 0.36);
    ctx.lineTo(cx + 26, cy + 10);
    ctx.stroke();

    // Optional Ocular Micrometer Scale (10 major divisions across 60% of FOV)
    if (showMicrometer) {
      const rulerW = VIEW_SIZE * 0.6;
      const startX = cx - rulerW * 0.5;
      const step = rulerW / 10;

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(startX, cy);
      ctx.lineTo(startX + rulerW, cy);
      ctx.stroke();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.font = 'bold 16px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (let i = 0; i <= 10; i++) {
        const tx = startX + i * step;
        const tickH = i % 5 === 0 ? 22 : 13;
        ctx.beginPath();
        ctx.moveTo(tx, cy - tickH * 0.5);
        ctx.lineTo(tx, cy + tickH * 0.5);
        ctx.stroke();
        if (i === 0 || i === 5 || i === 10) {
          ctx.fillText(`${i}`, tx, cy + 15);
        }
      }

      // Calibration pill inside lower eyepiece view
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.roundRect(cx - 118, cy + radius * 0.56, 236, 36, 18);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillText(`1 ndarje = ${phys.umPerTick} μm`, cx, cy + radius * 0.56 + 18);
    }

    // Subtle top pill inside circular view
    ctx.fillStyle = 'rgba(15, 23, 42, 0.74)';
    ctx.beginPath();
    ctx.roundRect(cx - 140, cy - radius * 0.8, 280, 34, 17);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const specTxt = phys.specimen.isMystery ? '? Mostra X' : phys.specimen.name;
    ctx.fillText(`${specTxt}  ·  ${phys.totalMag}×`, cx, cy - radius * 0.8 + 17);

    ctx.restore();

    // Subtle cyan-blue anti-reflective lens edge ring
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
    ctx.stroke();

    texture.needsUpdate = true;
  }, [
    canvas,
    texture,
    phys,
    specimenId,
    stageXMm,
    stageYMm,
    showMicrometer,
  ]);

  useFrame((_, delta) => {
    const s = useAnalogMicroscopeStore.getState();
    const dt = Math.min(delta, 0.05);

    if (turretRef.current) {
      const targetAngle = s.objectiveIndex * (Math.PI * 0.5);
      turretRef.current.rotation.y = THREE.MathUtils.lerp(
        turretRef.current.rotation.y,
        targetAngle,
        1 - Math.exp(-dt * 8)
      );
    }

    // Stage moves vertically with focusMm on a modern compound microscope!
    if (stageGroupRef.current) {
      const stageY = 1.05 - (s.focusMm - 1.2) * 0.24 + s.explodeAmount * 0.24;
      stageGroupRef.current.position.y = THREE.MathUtils.lerp(
        stageGroupRef.current.position.y,
        stageY,
        1 - Math.exp(-dt * 12)
      );
    }

    const knobRot = (s.focusMm - 1.2) * 5.8;
    if (coarseLeftRef.current) {
      coarseLeftRef.current.rotation.x = THREE.MathUtils.lerp(
        coarseLeftRef.current.rotation.x,
        knobRot,
        1 - Math.exp(-dt * 14)
      );
    }
    if (coarseRightRef.current) {
      coarseRightRef.current.rotation.x = THREE.MathUtils.lerp(
        coarseRightRef.current.rotation.x,
        knobRot,
        1 - Math.exp(-dt * 14)
      );
    }

    if (slideGroupRef.current) {
      slideGroupRef.current.position.x = THREE.MathUtils.lerp(
        slideGroupRef.current.position.x,
        s.stageXMm * 0.22,
        1 - Math.exp(-dt * 12)
      );
      slideGroupRef.current.position.z = THREE.MathUtils.lerp(
        slideGroupRef.current.position.z,
        s.stageYMm * 0.22,
        1 - Math.exp(-dt * 12)
      );
    }

    if (irisLeverRef.current) {
      const leverAngle = ((s.irisPct - 55) / 45) * 0.55;
      irisLeverRef.current.rotation.y = THREE.MathUtils.lerp(
        irisLeverRef.current.rotation.y,
        leverAngle,
        1 - Math.exp(-dt * 12)
      );
    }
  });

  const ex = explodeAmount;
  const lightIntensity = 0.08 + (lightPct / 100) * 2.4;
  const irisRadius = 0.06 + (irisPct / 100) * 0.14;

  const oakBenchTex = useMemo(() => createOakBenchTextureSet({ repeat: [3.0, 1.5], seed: 42 }), []);
  const wallTex = useMemo(() => createLabWallTexture({ repeat: [2.2, 1] }), []);
  useEffect(() => {
    return () => {
      oakBenchTex.dispose();
      wallTex.dispose();
    };
  }, [oakBenchTex, wallTex]);

  return (
    <group>
      {/* Wooden Laboratory Bench */}
      <mesh position={[0.25, -0.18, 0]} receiveShadow>
        <boxGeometry args={[10.5, 0.36, 5.2]} />
        <meshStandardMaterial
          map={oakBenchTex.map}
          bumpMap={oakBenchTex.bumpMap}
          bumpScale={0.012}
          roughnessMap={oakBenchTex.roughnessMap}
          roughness={0.82}
          metalness={0.04}
        />
      </mesh>
      <mesh position={[0.25, -0.2, 2.61]}>
        <boxGeometry args={[10.5, 0.32, 0.04]} />
        <meshStandardMaterial color="#9c7a54" roughness={0.55} />
      </mesh>
      {/* Matte plaster physics lab wall backdrop */}
      <mesh position={[0.25, 2.8, -3.8]} receiveShadow>
        <planeGeometry args={[22, 9]} />
        <meshStandardMaterial map={wallTex} roughness={0.96} metalness={0.0} />
      </mesh>

      {/* ============ MODERN ANALOG BINOCULAR MICROSCOPE (Left side) ============ */}
      <group position={[-1.4, 0, 0]}>
        {/* Matte Slate Weighted Base */}
        <group position={[0, -ex * 0.1, 0]}>
          <RoundedBox args={[1.65, 0.2, 2.15]} radius={0.05} smoothness={4} position={[0, 0.13, -0.12]} castShadow receiveShadow>
            <meshStandardMaterial color="#1e293b" metalness={0.48} roughness={0.42} />
          </RoundedBox>
          {/* Side brightness dimmer */}
          <mesh position={[0.85, 0.13, 0.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.08, 0.08, 0.07, 18]} />
            <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.32} />
          </mesh>
        </group>

        {/* Built-in Daylight Blue Illuminator Window */}
        <group position={[0, 0.26 + ex * 0.12, 0.18]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.3, 0.34, 0.11, 28]} />
            <meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.2, 0.2, 0.02, 28]} />
            <meshStandardMaterial
              color="#dbeafe"
              emissive="#bfdbfe"
              emissiveIntensity={lightIntensity}
              roughness={0.16}
            />
          </mesh>
        </group>

        {/* Pearl-White Ergonomic C-Arm Frame */}
        <group position={[0, 0, -0.78]}>
          {/* Lower upright */}
          <RoundedBox args={[0.42, 1.85, 0.5]} radius={0.06} smoothness={4} position={[0, 1.12, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#f1f5f9" metalness={0.18} roughness={0.36} />
          </RoundedBox>
          {/* Upper curved overhang arm */}
          <RoundedBox args={[0.46, 0.38, 1.24]} radius={0.06} smoothness={4} position={[0, 2.02, 0.48]} castShadow>
            <meshStandardMaterial color="#f8fafc" metalness={0.18} roughness={0.34} />
          </RoundedBox>
          {/* Recessed charcoal accent strip */}
          <mesh position={[0, 1.15, 0.255]}>
            <boxGeometry args={[0.14, 1.5, 0.02]} />
            <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.4} />
          </mesh>

          {/* Coaxial Coarse + Fine Focus Knobs */}
          <group ref={coarseLeftRef} position={[-0.29, 0.78, 0.06]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.14, 24]} />
              <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.4} />
            </mesh>
            <mesh position={[-0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.11, 0.11, 0.12, 20]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[-0.145, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.018, 0.018, 0.02, 10]} />
              <meshStandardMaterial color="#0284c7" />
            </mesh>
          </group>
          <group ref={coarseRightRef} position={[0.29, 0.78, 0.06]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.14, 24]} />
              <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.4} />
            </mesh>
            <mesh position={[0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.11, 0.11, 0.12, 20]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0.145, 0.06, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.018, 0.018, 0.02, 10]} />
              <meshStandardMaterial color="#0284c7" />
            </mesh>
          </group>
        </group>

        {/* Stage + Abbe Condenser + Iris Diaphragm Lever (travels vertically with focusMm) */}
        <group ref={stageGroupRef} position={[0, 1.05, 0.18]}>
          {/* Mechanical Stage Plate */}
          <RoundedBox args={[1.3, 0.08, 1.2]} radius={0.02} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#0f172a" metalness={0.52} roughness={0.38} />
          </RoundedBox>
          {/* Central optical opening glowing with iris size */}
          <mesh position={[0, 0.044, 0]}>
            <cylinderGeometry args={[irisRadius, irisRadius, 0.014, 24]} />
            <meshStandardMaterial
              color="#e0f2fe"
              emissive="#bae6fd"
              emissiveIntensity={lightIntensity * 0.75}
              transparent
              opacity={0.86}
            />
          </mesh>

          {/* Coaxial X-Y Stage Control Stem */}
          <mesh position={[0.52, -0.18, 0.44]} castShadow>
            <cylinderGeometry args={[0.052, 0.052, 0.28, 16]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.8} roughness={0.24} />
          </mesh>
          <mesh position={[0.52, -0.34, 0.44]} castShadow>
            <cylinderGeometry args={[0.072, 0.072, 0.085, 16]} />
            <meshStandardMaterial color="#1e293b" metalness={0.5} roughness={0.42} />
          </mesh>

          {/* Abbe Condenser & Iris Diaphragm */}
          <group position={[0, -0.18 - ex * 0.12, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.25, 0.21, 0.22, 24]} />
              <meshStandardMaterial color="#334155" metalness={0.68} roughness={0.3} />
            </mesh>
            {/* Moving Iris Lever */}
            <group ref={irisLeverRef}>
              <mesh position={[0, -0.02, 0.29]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.018, 0.018, 0.18, 10]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
              </mesh>
              <mesh position={[0, -0.02, 0.39]}>
                <sphereGeometry args={[0.032, 12, 12]} />
                <meshStandardMaterial color="#0284c7" roughness={0.3} />
              </mesh>
            </group>
          </group>

          {/* Translucent Glass Slide */}
          <group ref={slideGroupRef} position={[0, 0.064, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.92, 0.022, 0.34]} />
              <meshPhysicalMaterial
                color="#e0f2fe"
                transmission={0.6}
                transparent
                opacity={0.78}
                roughness={0.08}
                thickness={0.05}
              />
            </mesh>
            <mesh position={[0, 0.016, 0]}>
              <boxGeometry args={[0.24, 0.012, 0.24]} />
              <meshStandardMaterial
                color={phys.specimen.accentColor}
                roughness={0.28}
                transparent
                opacity={0.82}
              />
            </mesh>
            {/* Spring clips */}
            <mesh position={[-0.36, 0.026, 0]}>
              <boxGeometry args={[0.06, 0.025, 0.28]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
            <mesh position={[0.36, 0.026, 0]}>
              <boxGeometry args={[0.06, 0.025, 0.28]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
            </mesh>
          </group>
        </group>

        {/* Revolving 4-Objective Nosepiece (fixed height below overhang arm) */}
        <group ref={turretRef} position={[0, 1.82 + ex * 0.22, 0.18]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.35, 0.3, 0.12, 32]} />
            <meshStandardMaterial color="#334155" metalness={0.75} roughness={0.25} />
          </mesh>
          {ANALOG_OBJECTIVES.map((obj, idx) => {
            const angle = idx * (Math.PI * 0.5);
            const ox = Math.sin(angle) * 0.19;
            const oz = Math.cos(angle) * 0.19;
            return (
              <group key={obj.label} position={[ox, -obj.barrelLen * 0.5 - 0.04, oz]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.066, 0.055, obj.barrelLen, 20]} />
                  <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
                </mesh>
                <mesh position={[0, -obj.barrelLen * 0.24, 0]}>
                  <cylinderGeometry args={[0.063, 0.063, 0.036, 20]} />
                  <meshStandardMaterial color={obj.bandColor} roughness={0.28} metalness={0.2} />
                </mesh>
                <mesh position={[0, -obj.barrelLen * 0.5, 0]}>
                  <cylinderGeometry args={[0.04, 0.036, 0.024, 16]} />
                  <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.24} />
                </mesh>
              </group>
            );
          })}
        </group>

        {/* Binocular Eyepiece Head (30° ergonomic angle) */}
        <group position={[0, 2.24 + ex * 0.58, 0.16]}>
          {/* Prism block */}
          <RoundedBox args={[0.78, 0.36, 0.62]} radius={0.08} smoothness={4} castShadow>
            <meshStandardMaterial color="#f8fafc" metalness={0.2} roughness={0.34} />
          </RoundedBox>
          <mesh position={[0, -0.02, 0.315]}>
            <cylinderGeometry args={[0.08, 0.08, 0.04, 18]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.35} />
          </mesh>

          {/* Left & Right Eyepiece Barrels (tilted forward at 30°) */}
          {[-0.22, 0.22].map((ox, i) => (
            <group
              key={i}
              position={[ox, 0.22 + ex * 0.28, 0.24 + ex * 0.15]}
              rotation={[Math.PI * 0.18, 0, 0]}
            >
              <mesh castShadow>
                <cylinderGeometry args={[0.1, 0.115, 0.42, 22]} />
                <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.32} />
              </mesh>
              {/* Silver magnification band */}
              <mesh position={[0, 0.12, 0]}>
                <cylinderGeometry args={[0.104, 0.104, 0.04, 22]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
              </mesh>
              {/* Soft rubber eyecup */}
              <mesh position={[0, 0.23, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <torusGeometry args={[0.095, 0.024, 12, 24]} />
                <meshStandardMaterial color="#0f172a" roughness={0.9} />
              </mesh>
            </group>
          ))}
        </group>

        <LabLabel position={[0, 2.95 + ex * 0.9, 0.45]} visible={showLabels}>
          Koka Binokulare ({phys.eyepiece.label})
        </LabLabel>
        <LabLabel position={[-0.95, 1.28 + ex * 0.24, 0.48]} visible={showLabels}>
          Tavolina X-Y
        </LabLabel>
        <LabLabel position={[0.78, 0.56 + ex * 0.12, 0.62]} visible={showLabels}>
          Kondensori &amp; Diafragma
        </LabLabel>
        <LabLabel position={[-0.98, 0.48, -0.52]} visible={showLabels}>
          Fokus Makro / Mikro
        </LabLabel>
      </group>

      {/* ============ CIRCULAR EYEPIECE OPTICAL VIEWPORT (Right side) ============ */}
      <group position={[1.82, 1.66 + ex * 0.15, 0.05]} rotation={[0, -0.18, 0]}>
        {/* Pedestal stand holding the magnified optical eyepiece ring */}
        <RoundedBox args={[0.92, 0.08, 0.78]} radius={0.03} smoothness={3} position={[0, -1.62, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
        </RoundedBox>
        <mesh position={[0, -1.16, -0.05]} castShadow>
          <cylinderGeometry args={[0.055, 0.065, 0.9, 18]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.22} />
        </mesh>

        {/* Machined dark anodized circular eyepiece housing */}
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[1.18, 1.18, 0.18, 64]} />
          <meshStandardMaterial color="#0f172a" metalness={0.72} roughness={0.28} />
        </mesh>
        {/* Outer brushed chrome bevel ring */}
        <mesh position={[0, 0, 0.08]} castShadow>
          <torusGeometry args={[1.14, 0.045, 16, 64]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.18} />
        </mesh>

        {/* Live Circular Optical Field of View */}
        <mesh position={[0, 0, 0.095]}>
          <circleGeometry args={[1.09, 64]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>

        <LabLabel position={[0, 1.32, 0]} visible={showLabels}>
          Pamja në okular ({phys.totalMag}×)
        </LabLabel>
      </group>
    </group>
  );
}

export function AnalogMicroscopeScene() {
  return (
    <div className="h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: CAMERA_PRESETS.overview.pos, fov: 38, near: 0.1, far: 80 }}
      >
        <color attach="background" args={['#eef1f8']} />
        <fog attach="fog" args={['#eef1f8', 16, 36]} />

        <ambientLight intensity={0.55} />
        <directionalLight
          position={[5.5, 9.5, 6.5]}
          intensity={1.18}
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={5}
          shadow-camera-bottom={-3}
          shadow-bias={-0.0004}
        />
        <directionalLight position={[-5, 4, -3]} intensity={0.38} color="#dbeafe" />

        <Environment preset="studio" />
        <AnalogMicroscopeRig />

        <ContactShadows
          position={[0.2, 0.005, 0]}
          opacity={0.34}
          scale={11}
          blur={2.1}
          far={4}
        />
        <CameraRig />
      </Canvas>
    </div>
  );
}
