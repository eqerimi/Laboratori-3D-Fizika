import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Environment, Html, OrbitControls, RoundedBox } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import {
  computeDigitalMicroscope,
  DIGITAL_OBJECTIVES,
} from '../physics/digitalMicroscope';
import {
  useDigitalMicroscopeStore,
  type DigitalScopeCameraPreset,
} from '../store/useDigitalMicroscopeStore';
import { createLabWallTexture, createOakBenchTextureSet } from './labTextures';

const SCREEN_W = 1024;
const SCREEN_H = 640;

const CAMERA_PRESETS: Record<
  DigitalScopeCameraPreset,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  overview: { pos: [0.35, 3.3, 10.8], target: [0.22, 1.45, 0] },
  screen: { pos: [1.45, 1.98, 4.45], target: [1.85, 1.72, 0.05] },
  stage: { pos: [-1.45, 2.05, 3.05], target: [-1.45, 1.15, 0.1] },
  top: { pos: [0.2, 7.6, 1.45], target: [0.2, 0.9, 0] },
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

/** Smooth seeded pseudo-random helper so specimen patterns never flicker */
function seededRandom(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function drawSpecimenPattern(
  ctx: CanvasRenderingContext2D,
  specimenId: string,
  fovUm: number,
  stageXMm: number,
  stageYMm: number,
  cx: number,
  cy: number
) {
  // Pixels per micrometer across the monitor width
  const pxPerUm = SCREEN_W / fovUm;
  // Convert stage pan (mm) into micrometers offset
  const panXUm = stageXMm * 280;
  const panYUm = stageYMm * 280;

  ctx.save();
  ctx.translate(cx - panXUm * pxPerUm, cy + panYUm * pxPerUm);

  if (specimenId === 'onion') {
    const cellW = 140 * pxPerUm;
    const cellH = 68 * pxPerUm;
    const cols = Math.ceil((SCREEN_W * 1.9) / Math.max(cellW, 18)) + 4;
    const rows = Math.ceil((SCREEN_H * 1.9) / Math.max(cellH, 12)) + 4;
    const rand = seededRandom(11);

    for (let r = -rows; r <= rows; r++) {
      const stagger = (Math.abs(r) % 2) * cellW * 0.5;
      for (let c = -cols; c <= cols; c++) {
        const x = c * cellW + stagger;
        const y = r * cellH;
        if (Math.abs(x - panXUm * pxPerUm) > SCREEN_W * 0.72) continue;
        if (Math.abs(y + panYUm * pxPerUm) > SCREEN_H * 0.72) continue;

        ctx.fillStyle = rand() > 0.5 ? '#f9f1ff' : '#f4e6ff';
        ctx.strokeStyle = '#7e22ce';
        ctx.lineWidth = Math.max(1.5, Math.min(5, cellW * 0.04));
        ctx.beginPath();
        ctx.rect(x - cellW * 0.5, y - cellH * 0.5, cellW, cellH);
        ctx.fill();
        ctx.stroke();

        // Nucleus
        const nx = x + (rand() - 0.5) * cellW * 0.45;
        const ny = y + (rand() - 0.5) * cellH * 0.35;
        const nr = Math.max(2.5, 11 * pxPerUm);
        ctx.fillStyle = 'rgba(126, 34, 206, 0.72)';
        ctx.beginPath();
        ctx.ellipse(nx, ny, nr * 1.15, nr * 0.85, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (specimenId === 'blood') {
    const r = 4 * pxPerUm; // 8 μm diameter RBCs
    const rand = seededRandom(42);
    const count = 420;
    for (let i = 0; i < count; i++) {
      const ux = (rand() - 0.5) * 1450;
      const uy = (rand() - 0.5) * 950;
      const x = ux * pxPerUm;
      const y = uy * pxPerUm;
      if (Math.abs(x - panXUm * pxPerUm) > SCREEN_W * 0.7) continue;
      if (Math.abs(y + panYUm * pxPerUm) > SCREEN_H * 0.7) continue;

      const isWbc = i % 38 === 0;
      if (isWbc) {
        const wr = 7.2 * pxPerUm;
        ctx.fillStyle = '#ddd6fe';
        ctx.strokeStyle = '#6d28d9';
        ctx.lineWidth = Math.max(1, wr * 0.14);
        ctx.beginPath();
        ctx.arc(x, y, wr, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5b21b6';
        ctx.beginPath();
        ctx.arc(x - wr * 0.2, y, wr * 0.38, 0, Math.PI * 2);
        ctx.arc(x + wr * 0.24, y + wr * 0.12, wr * 0.32, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.8, r), 0, Math.PI * 2);
        ctx.fill();
        // Biconcave pale center
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(0.8, r * 0.44), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (specimenId === 'leaf') {
    const cellS = 45 * pxPerUm;
    const cols = Math.ceil((SCREEN_W * 1.8) / Math.max(cellS, 14)) + 4;
    const rows = Math.ceil((SCREEN_H * 1.8) / Math.max(cellS, 14)) + 4;
    const rand = seededRandom(77);

    for (let r = -rows; r <= rows; r++) {
      for (let c = -cols; c <= cols; c++) {
        const x = c * cellS + (r % 2 === 0 ? 0 : cellS * 0.45);
        const y = r * cellS;
        if (Math.abs(x - panXUm * pxPerUm) > SCREEN_W * 0.72) continue;
        if (Math.abs(y + panYUm * pxPerUm) > SCREEN_H * 0.72) continue;

        ctx.fillStyle = rand() > 0.5 ? '#bbf7d0' : '#d1fae5';
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = Math.max(1, Math.min(3.5, cellS * 0.05));
        ctx.beginPath();
        ctx.roundRect(
          x - cellS * 0.48,
          y - cellS * 0.44,
          cellS * 0.96,
          cellS * 0.88,
          Math.max(2, cellS * 0.25)
        );
        ctx.fill();
        ctx.stroke();

        // Chloroplasts
        for (let k = 0; k < 4; k++) {
          ctx.fillStyle = '#16a34a';
          ctx.beginPath();
          ctx.arc(
            x + (rand() - 0.5) * cellS * 0.55,
            y + (rand() - 0.5) * cellS * 0.48,
            Math.max(1.2, cellS * 0.08),
            0,
            Math.PI * 2
          );
          ctx.fill();
        }

        // Occasional stoma (paired guard cells)
        if (Math.abs(r + c * 2) % 5 === 0) {
          ctx.fillStyle = '#14532d';
          ctx.beginPath();
          ctx.ellipse(x, y, Math.max(2, cellS * 0.22), Math.max(1.2, cellS * 0.11), 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4ade80';
          ctx.beginPath();
          ctx.ellipse(x, y, Math.max(1, cellS * 0.11), Math.max(0.7, cellS * 0.04), 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (specimenId === 'chip') {
    const pitch = 18 * pxPerUm;
    const cols = Math.ceil((SCREEN_W * 1.8) / Math.max(pitch, 8)) + 4;
    const rows = Math.ceil((SCREEN_H * 1.8) / Math.max(pitch, 8)) + 4;

    ctx.strokeStyle = '#ca8a04';
    ctx.lineWidth = Math.max(1.2, 3.2 * pxPerUm);
    for (let r = -rows; r <= rows; r++) {
      const y = r * pitch * 2;
      if (Math.abs(y + panYUm * pxPerUm) > SCREEN_H * 0.72) continue;
      ctx.beginPath();
      ctx.moveTo(panXUm * pxPerUm - SCREEN_W * 0.75, y);
      ctx.lineTo(panXUm * pxPerUm + SCREEN_W * 0.75, y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1, 2.2 * pxPerUm);
    for (let c = -cols; c <= cols; c++) {
      const x = c * pitch * 3;
      if (Math.abs(x - panXUm * pxPerUm) > SCREEN_W * 0.72) continue;
      ctx.beginPath();
      ctx.moveTo(x, -panYUm * pxPerUm - SCREEN_H * 0.75);
      ctx.lineTo(x, -panYUm * pxPerUm + SCREEN_H * 0.75);
      ctx.stroke();
    }

    // Gold bond pads
    const padSize = Math.max(2.5, 9 * pxPerUm);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#854d0e';
    ctx.lineWidth = Math.max(0.8, 0.8 * pxPerUm);
    for (let r = -rows; r <= rows; r += 2) {
      for (let c = -cols; c <= cols; c += 3) {
        const x = c * pitch;
        const y = r * pitch;
        if (Math.abs(x - panXUm * pxPerUm) > SCREEN_W * 0.7) continue;
        if (Math.abs(y + panYUm * pxPerUm) > SCREEN_H * 0.7) continue;
        ctx.fillRect(x - padSize * 0.5, y - padSize * 0.5, padSize, padSize);
        ctx.strokeRect(x - padSize * 0.5, y - padSize * 0.5, padSize, padSize);
      }
    }
  } else {
    // Mystery specimen "? Mostra X": exact 25 μm diameter circular dots on a 65 μm grid
    const dotRadius = 12.5 * pxPerUm; // Diameter = 25 μm
    const spacing = 65 * pxPerUm;
    const cols = Math.ceil((SCREEN_W * 1.8) / Math.max(spacing, 18)) + 3;
    const rows = Math.ceil((SCREEN_H * 1.8) / Math.max(spacing, 18)) + 3;

    for (let r = -rows; r <= rows; r++) {
      for (let c = -cols; c <= cols; c++) {
        const x = c * spacing;
        const y = r * spacing;
        if (Math.abs(x - panXUm * pxPerUm) > SCREEN_W * 0.72) continue;
        if (Math.abs(y + panYUm * pxPerUm) > SCREEN_H * 0.72) continue;

        ctx.fillStyle = '#6d28d9';
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.8, dotRadius), 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#c4b5fd';
        ctx.lineWidth = Math.max(1, dotRadius * 0.14);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.4, dotRadius * 0.88), 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#a78bfa';
        ctx.beginPath();
        ctx.arc(x - dotRadius * 0.25, y - dotRadius * 0.25, Math.max(0.8, dotRadius * 0.22), 0, Math.PI * 2);
        ctx.fill();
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
    const state = useDigitalMicroscopeStore.getState();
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
      minDistance={1.9}
      maxDistance={15}
      maxPolarAngle={Math.PI * 0.49}
      onStart={() => {
        lerpingRef.current = false;
      }}
      target={CAMERA_PRESETS.overview.target}
    />
  );
}

function DigitalMicroscopeRig() {
  const specimenId = useDigitalMicroscopeStore((s) => s.specimenId);
  const objectiveIndex = useDigitalMicroscopeStore((s) => s.objectiveIndex);
  const focusMm = useDigitalMicroscopeStore((s) => s.focusMm);
  const stageXMm = useDigitalMicroscopeStore((s) => s.stageXMm);
  const stageYMm = useDigitalMicroscopeStore((s) => s.stageYMm);
  const ledPct = useDigitalMicroscopeStore((s) => s.ledPct);
  const showReticle = useDigitalMicroscopeStore((s) => s.showReticle);
  const showLabels = useDigitalMicroscopeStore((s) => s.showLabels);
  const explodeAmount = useDigitalMicroscopeStore((s) => s.explodeAmount);

  const phys = useMemo(
    () => computeDigitalMicroscope(specimenId, objectiveIndex, focusMm, ledPct),
    [specimenId, objectiveIndex, focusMm, ledPct]
  );

  const turretRef = useRef<THREE.Group>(null);
  const leftKnobRef = useRef<THREE.Group>(null);
  const rightKnobRef = useRef<THREE.Group>(null);
  const headGroupRef = useRef<THREE.Group>(null);
  const stageSlideRef = useRef<THREE.Group>(null);

  // Build USB-C cable from CMOS camera head to monitor back
  const cableGeometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.45, 2.58, -0.22),
      new THREE.Vector3(-1.15, 2.75, -0.82),
      new THREE.Vector3(-0.22, 0.72, -1.05),
      new THREE.Vector3(0.95, 0.35, -0.92),
      new THREE.Vector3(1.88, 1.55, -0.35),
    ]);
    return new THREE.TubeGeometry(curve, 48, 0.028, 10, false);
  }, []);

  useEffect(() => {
    return () => {
      cableGeometry.dispose();
    };
  }, [cableGeometry]);

  // Live CanvasTexture for the 10-inch LCD monitor
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = SCREEN_W;
    c.height = SCREEN_H;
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

    ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);

    // Base illuminated background
    ctx.fillStyle = phys.specimen.bgColor;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Draw specimen with live blur
    ctx.save();
    if (phys.blurPx > 0.2) {
      ctx.filter = `blur(${phys.blurPx.toFixed(1)}px)`;
    }
    drawSpecimenPattern(
      ctx,
      specimenId,
      phys.fovUm,
      stageXMm,
      stageYMm,
      SCREEN_W * 0.5,
      SCREEN_H * 0.5
    );
    ctx.restore();

    // Apply LED brightness / darkness overlay
    if (phys.brightnessFactor < 1) {
      const darkAlpha = Math.min(0.88, 1 - phys.brightnessFactor);
      ctx.fillStyle = `rgba(6, 10, 20, ${darkAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    } else if (phys.brightnessFactor > 1.02) {
      const brightAlpha = Math.min(0.28, (phys.brightnessFactor - 1) * 0.9);
      ctx.fillStyle = `rgba(255, 255, 240, ${brightAlpha.toFixed(3)})`;
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }

    // Subtle circular microscope vignette
    const vig = ctx.createRadialGradient(
      SCREEN_W * 0.5,
      SCREEN_H * 0.5,
      SCREEN_H * 0.36,
      SCREEN_W * 0.5,
      SCREEN_H * 0.5,
      SCREEN_W * 0.62
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(2,6,23,0.42)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Optional calibrated reticle & scale bar
    if (showReticle) {
      const isDarkBg = specimenId === 'chip' || ledPct < 35;
      const lineColor = isDarkBg ? 'rgba(103, 232, 249, 0.78)' : 'rgba(15, 23, 42, 0.52)';
      const cx = SCREEN_W * 0.5;
      const cy = SCREEN_H * 0.5;

      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(cx - 210, cy);
      ctx.lineTo(cx + 210, cy);
      ctx.moveTo(cx, cy - 160);
      ctx.lineTo(xClamp(cx), cy + 160);
      ctx.stroke();
      ctx.setLineDash([]);

      // Small center crosshair circle
      ctx.beginPath();
      ctx.arc(cx, cy, 18, 0, Math.PI * 2);
      ctx.stroke();

      // Scale bar bottom-right
      const barPx = Math.max(40, phys.scaleBarFraction * SCREEN_W);
      const bx = SCREEN_W - 44 - barPx;
      const by = SCREEN_H - 44;

      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.beginPath();
      ctx.roundRect(bx - 14, by - 34, barPx + 28, 46, 8);
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + barPx, by);
      ctx.moveTo(bx, by - 8);
      ctx.lineTo(bx, by + 6);
      ctx.moveTo(bx + barPx, by - 8);
      ctx.lineTo(bx + barPx, by + 6);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`${phys.scaleBarUm} μm`, bx + barPx * 0.5, by - 8);
    }

    // Top HUD bar on LCD
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, 0, SCREEN_W, 48);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const labelText = phys.specimen.isMystery ? '● LIVE  |  ? Mostra X' : `● LIVE  |  ${phys.specimen.name}`;
    ctx.fillText(labelText, 20, 24);

    ctx.fillStyle = phys.sharpnessPct >= 90 ? '#4ade80' : phys.sharpnessPct >= 60 ? '#fbbf24' : '#f87171';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(
      `M = ${phys.totalMag}×   FOV = ${phys.fovUm} μm   Mprehtësia = ${phys.sharpnessPct}%`,
      SCREEN_W - 20,
      24
    );

    texture.needsUpdate = true;
  }, [
    canvas,
    texture,
    phys,
    specimenId,
    stageXMm,
    stageYMm,
    ledPct,
    showReticle,
  ]);

  // Smooth mechanical animations in useFrame
  useFrame((_, delta) => {
    const s = useDigitalMicroscopeStore.getState();
    const dt = Math.min(delta, 0.05);

    if (turretRef.current) {
      const targetAngle = s.objectiveIndex * (Math.PI * 0.5);
      turretRef.current.rotation.y = THREE.MathUtils.lerp(
        turretRef.current.rotation.y,
        targetAngle,
        1 - Math.exp(-dt * 8)
      );
    }

    if (headGroupRef.current) {
      const focusY = 1.48 + (s.focusMm - 1.0) * 0.28 + s.explodeAmount * 0.55;
      headGroupRef.current.position.y = THREE.MathUtils.lerp(
        headGroupRef.current.position.y,
        focusY,
        1 - Math.exp(-dt * 12)
      );
    }

    const knobRot = (s.focusMm - 1.2) * 5.2;
    if (leftKnobRef.current) {
      leftKnobRef.current.rotation.x = THREE.MathUtils.lerp(
        leftKnobRef.current.rotation.x,
        knobRot,
        1 - Math.exp(-dt * 14)
      );
    }
    if (rightKnobRef.current) {
      rightKnobRef.current.rotation.x = THREE.MathUtils.lerp(
        rightKnobRef.current.rotation.x,
        knobRot,
        1 - Math.exp(-dt * 14)
      );
    }

    if (stageSlideRef.current) {
      const tx = s.stageXMm * 0.22;
      const tz = s.stageYMm * 0.22;
      stageSlideRef.current.position.x = THREE.MathUtils.lerp(
        stageSlideRef.current.position.x,
        tx,
        1 - Math.exp(-dt * 12)
      );
      stageSlideRef.current.position.z = THREE.MathUtils.lerp(
        stageSlideRef.current.position.z,
        tz,
        1 - Math.exp(-dt * 12)
      );
    }
  });

  const ledIntensity = 0.08 + (ledPct / 100) * 2.6;
  const ex = explodeAmount;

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
      {/* Bench front trim edge */}
      <mesh position={[0.25, -0.2, 2.61]}>
        <boxGeometry args={[10.5, 0.32, 0.04]} />
        <meshStandardMaterial color="#9c7a54" roughness={0.55} />
      </mesh>
      {/* Matte plaster physics lab wall backdrop */}
      <mesh position={[0.25, 2.8, -3.8]} receiveShadow>
        <planeGeometry args={[22, 9]} />
        <meshStandardMaterial map={wallTex} roughness={0.96} metalness={0.0} />
      </mesh>

      {/* ============ DIGITAL MICROSCOPE (Left side) ============ */}
      <group position={[-1.45, 0, 0]}>
        {/* Weighted Aluminum Base */}
        <group position={[0, -ex * 0.12, 0]}>
          <RoundedBox args={[1.68, 0.18, 2.1]} radius={0.04} smoothness={4} position={[0, 0.12, -0.12]} castShadow receiveShadow>
            <meshStandardMaterial color="#1e293b" metalness={0.62} roughness={0.32} />
          </RoundedBox>
          {/* Rubber feet */}
          {[
            [-0.7, -1.0],
            [0.7, -1.0],
            [-0.7, 0.78],
            [0.7, 0.78],
          ].map(([fx, fz], i) => (
            <mesh key={i} position={[fx, 0.025, fz]} castShadow>
              <cylinderGeometry args={[0.09, 0.1, 0.05, 16]} />
              <meshStandardMaterial color="#0f172a" roughness={0.85} />
            </mesh>
          ))}
          {/* Side LED dimmer wheel */}
          <mesh
            position={[0.86, 0.13, 0.4]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.085, 0.085, 0.08, 20]} />
            <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
          </mesh>
          <mesh
            position={[0.91, 0.13, 0.4]}
            rotation={[0, 0, Math.PI / 2]}
          >
            <torusGeometry args={[0.06, 0.012, 8, 20]} />
            <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.4 + ledPct * 0.015} />
          </mesh>
        </group>

        {/* Sub-stage LED Trans-Illuminator Ring */}
        <group position={[0, 0.24 + ex * 0.18, 0.18]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.31, 0.35, 0.14, 28]} />
            <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.075, 0]}>
            <cylinderGeometry args={[0.21, 0.21, 0.02, 28]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={ledIntensity}
              roughness={0.18}
            />
          </mesh>
          {ledPct > 5 && (
            <pointLight
              position={[0, 0.22, 0]}
              color="#fffbeb"
              intensity={ledIntensity * 0.9}
              distance={2.6}
              decay={2}
            />
          )}
        </group>

        {/* Brushed Steel Stand Pillar / Arm */}
        <group position={[0, 0, -0.78]}>
          <RoundedBox args={[0.42, 2.15, 0.44]} radius={0.04} smoothness={4} position={[0, 1.24, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#f1f5f9" metalness={0.28} roughness={0.32} />
          </RoundedBox>
          {/* Decorative dark recessed strip */}
          <mesh position={[0, 1.24, 0.225]}>
            <boxGeometry args={[0.16, 1.85, 0.02]} />
            <meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.4} />
          </mesh>
          {/* Top forward cantilever arm */}
          <RoundedBox args={[0.44, 0.34, 1.28]} radius={0.04} smoothness={4} position={[0, 2.18, 0.46]} castShadow>
            <meshStandardMaterial color="#e2e8f0" metalness={0.38} roughness={0.28} />
          </RoundedBox>

          {/* Twin Focus Knobs with visible rotation markers */}
          <group ref={leftKnobRef} position={[-0.3, 0.95, 0.06]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.21, 0.21, 0.16, 28]} />
              <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
            </mesh>
            <mesh position={[-0.085, 0.13, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, 0.02, 12]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.4} />
            </mesh>
          </group>
          <group ref={rightKnobRef} position={[0.3, 0.95, 0.06]}>
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.21, 0.21, 0.16, 28]} />
              <meshStandardMaterial color="#1e293b" metalness={0.65} roughness={0.35} />
            </mesh>
            <mesh position={[0.085, 0.13, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.022, 0.022, 0.02, 12]} />
              <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.4} />
            </mesh>
          </group>
        </group>

        {/* X-Y Coaxial Mechanical Stage */}
        <group position={[0, 0.86 + ex * 0.28, 0.18]}>
          {/* Main matte black stage plate */}
          <RoundedBox args={[1.28, 0.08, 1.18]} radius={0.02} smoothness={3} castShadow receiveShadow>
            <meshStandardMaterial color="#0f172a" metalness={0.55} roughness={0.38} />
          </RoundedBox>
          {/* Central optical light aperture */}
          <mesh position={[0, 0.043, 0]}>
            <cylinderGeometry args={[0.22, 0.22, 0.015, 28]} />
            <meshStandardMaterial
              color="#fef9c3"
              emissive="#fef08a"
              emissiveIntensity={ledIntensity * 0.55}
              transparent
              opacity={0.78}
            />
          </mesh>
          {/* Coaxial X-Y drop knobs */}
          <mesh position={[0.52, -0.18, 0.42]} castShadow>
            <cylinderGeometry args={[0.055, 0.055, 0.28, 18]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.82} roughness={0.22} />
          </mesh>
          <mesh position={[0.52, -0.34, 0.42]} castShadow>
            <cylinderGeometry args={[0.072, 0.072, 0.09, 18]} />
            <meshStandardMaterial color="#1e293b" metalness={0.55} roughness={0.4} />
          </mesh>

          {/* Moving glass slide + specimen */}
          <group ref={stageSlideRef} position={[0, 0.065, 0]}>
            {/* Glass microscope slide */}
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.92, 0.022, 0.34]} />
              <meshPhysicalMaterial
                color="#e0f2fe"
                transmission={0.62}
                transparent
                opacity={0.78}
                roughness={0.08}
                thickness={0.05}
              />
            </mesh>
            {/* Specimen cover slip */}
            <mesh position={[0, 0.016, 0]}>
              <boxGeometry args={[0.24, 0.012, 0.24]} />
              <meshStandardMaterial
                color={phys.specimen.accentColor}
                roughness={0.25}
                transparent
                opacity={0.82}
              />
            </mesh>
            {/* Spring clips */}
            <mesh position={[-0.36, 0.026, 0]}>
              <boxGeometry args={[0.06, 0.025, 0.28]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
            </mesh>
            <mesh position={[0.36, 0.026, 0]}>
              <boxGeometry args={[0.06, 0.025, 0.28]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
            </mesh>
          </group>
        </group>

        {/* Moving Optical Head: Revolving 4-Objective Turret + Optical Tube + CMOS Camera */}
        <group ref={headGroupRef} position={[0, 1.56, 0.18]}>
          {/* Rack mount sleeve */}
          <mesh position={[0, 0.42, -0.34]} castShadow>
            <boxGeometry args={[0.26, 0.44, 0.26]} />
            <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.28} />
          </mesh>

          {/* 4-Objective Revolving Turret */}
          <group ref={turretRef} position={[0, 0.16, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.36, 0.31, 0.12, 32]} />
              <meshStandardMaterial color="#334155" metalness={0.78} roughness={0.24} />
            </mesh>
            {DIGITAL_OBJECTIVES.map((obj, idx) => {
              const angle = idx * (Math.PI * 0.5);
              // Position objective so index `i` aligns along front (+Z) or straight under optical axis
              const ox = Math.sin(angle) * 0.19;
              const oz = Math.cos(angle) * 0.19;
              return (
                <group key={obj.label} position={[ox, -obj.barrelLen * 0.5 - 0.04, oz]}>
                  {/* Silver barrel */}
                  <mesh castShadow>
                    <cylinderGeometry args={[0.068, 0.056, obj.barrelLen, 20]} />
                    <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
                  </mesh>
                  {/* Color-coded magnification band */}
                  <mesh position={[0, -obj.barrelLen * 0.24, 0]}>
                    <cylinderGeometry args={[0.064, 0.064, 0.036, 20]} />
                    <meshStandardMaterial color={obj.bandColor} roughness={0.28} metalness={0.2} />
                  </mesh>
                  {/* Dark front lens rim */}
                  <mesh position={[0, -obj.barrelLen * 0.5, 0]}>
                    <cylinderGeometry args={[0.042, 0.038, 0.025, 16]} />
                    <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.25} />
                  </mesh>
                </group>
              );
            })}
          </group>

          {/* Optical Tube */}
          <mesh position={[0, 0.42 + ex * 0.25, 0]} castShadow>
            <cylinderGeometry args={[0.2, 0.24, 0.44, 28]} />
            <meshStandardMaterial color="#f8fafc" metalness={0.22} roughness={0.32} />
          </mesh>

          {/* CMOS Digital Camera Head */}
          <group position={[0, 0.78 + ex * 0.58, 0]}>
            <RoundedBox args={[0.52, 0.34, 0.52]} radius={0.05} smoothness={4} castShadow>
              <meshStandardMaterial color="#0f172a" metalness={0.68} roughness={0.28} />
            </RoundedBox>
            {/* Top brushed ring */}
            <mesh position={[0, 0.18, 0]} castShadow>
              <cylinderGeometry args={[0.17, 0.19, 0.06, 24]} />
              <meshStandardMaterial color="#38bdf8" metalness={0.6} roughness={0.3} />
            </mesh>
            {/* Green live status LED */}
            <mesh position={[0.18, 0.04, 0.265]}>
              <sphereGeometry args={[0.028, 12, 12]} />
              <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.6} />
            </mesh>
          </group>
        </group>

        <LabLabel position={[0, 2.82 + ex * 1.15, 0.18]} visible={showLabels}>
          Kamera CMOS
        </LabLabel>
        <LabLabel position={[0, 1.32 + ex * 0.5, 0.65]} visible={showLabels}>
          Revolveri (4×–100×)
        </LabLabel>
        <LabLabel position={[-0.78, 0.88 + ex * 0.28, 0.52]} visible={showLabels}>
          Tavolina X-Y
        </LabLabel>
        <LabLabel position={[0.72, 0.24 + ex * 0.18, 0.62]} visible={showLabels}>
          Ndriçimi LED
        </LabLabel>
      </group>

      {/* USB-C Signal Cable */}
      <mesh geometry={cableGeometry} castShadow>
        <meshStandardMaterial color="#1e293b" roughness={0.55} metalness={0.2} />
      </mesh>

      {/* ============ 10-INCH LIVE LCD MONITOR (Right side) ============ */}
      <group position={[1.85, 0, 0.05]} rotation={[0, -0.22, 0]}>
        {/* Weighted base */}
        <RoundedBox args={[1.3, 0.08, 0.85]} radius={0.03} smoothness={3} position={[0, 0.04, 0]} castShadow receiveShadow>
          <meshStandardMaterial color="#334155" metalness={0.72} roughness={0.3} />
        </RoundedBox>
        {/* Neck */}
        <mesh position={[0, 0.72, -0.18]} rotation={[0.14, 0, 0]} castShadow>
          <boxGeometry args={[0.24, 1.32, 0.12]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.25} />
        </mesh>

        {/* Monitor Screen Chassis */}
        <group position={[0, 1.72 + ex * 0.2, 0]}>
          {/* Outer Aluminum Frame */}
          <RoundedBox args={[3.16, 2.04, 0.14]} radius={0.05} smoothness={4} castShadow receiveShadow>
            <meshStandardMaterial color="#1e293b" metalness={0.62} roughness={0.28} />
          </RoundedBox>

          {/* Explodable Front Bezel Frame */}
          <mesh position={[0, 0, 0.075 + ex * 0.35]}>
            <boxGeometry args={[2.98, 1.88, 0.015]} />
            <meshStandardMaterial color="#0f172a" roughness={0.35} />
          </mesh>

          {/* Live Specimen Micrograph Screen */}
          <mesh position={[0, 0, 0.086 + ex * 0.38]}>
            <planeGeometry args={[2.86, 1.79]} />
            <meshBasicMaterial map={texture} toneMapped={false} />
          </mesh>

          {/* Power LED on lower bezel */}
          <mesh position={[1.32, -0.94, 0.085]}>
            <sphereGeometry args={[0.024, 10, 10]} />
            <meshStandardMaterial color="#22c55e" emissive="#22c55e" emissiveIntensity={1.4} />
          </mesh>
        </group>

        <LabLabel position={[0, 2.98 + ex * 0.2, 0]} visible={showLabels}>
          Ekrani LCD Live (10″)
        </LabLabel>
      </group>
    </group>
  );
}

function xClamp(v: number) {
  return Math.round(v) + 0.5;
}

export function DigitalMicroscopeScene() {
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
        <DigitalMicroscopeRig />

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
