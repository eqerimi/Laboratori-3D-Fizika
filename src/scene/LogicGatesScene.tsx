import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  COMPONENT_SPECS,
  computeAdder4,
  type CircuitNode,
  type CircuitWire,
  type ComponentKind,
} from '../physics/logicGates';
import {
  useLogicGatesStore,
  type LogicCameraPreset,
} from '../store/useLogicGatesStore';
import { BananaTerminal } from './RealisticLabInstruments';

const BOARD_Y = 0.24; // Top surface height of breadboard plate
const BOARD_W = 6.2;
const BOARD_D = 3.1;

function getCameraConfig(preset: LogicCameraPreset): {
  pos: [number, number, number];
  target: [number, number, number];
} {
  switch (preset) {
    case 'close':
      return { pos: [0.0, 2.3, 3.2], target: [0.0, 0.35, 0.0] };
    case 'top':
      return { pos: [0.0, 7.6, 0.45], target: [0.0, 0.25, 0.0] };
    case 'side':
      return { pos: [4.6, 2.0, 4.2], target: [-0.2, 0.35, 0.0] };
    case 'overview':
    default:
      return { pos: [-0.1, 4.25, 6.25], target: [-0.1, 0.3, -0.05] };
  }
}

function getInputPinOffset(kind: ComponentKind, pin: number): [number, number, number] {
  const spec = COMPONENT_SPECS[kind];
  if (kind === 'lamp') return [-0.27, 0.11, 0];
  if (spec.inputs === 1) return [-0.36, 0.12, 0];
  return [-0.36, 0.12, pin === 0 ? -0.15 : 0.15];
}

function getOutputPinOffset(kind: ComponentKind): [number, number, number] {
  if (kind === 'switch') return [0.27, 0.11, 0];
  return [0.36, 0.12, 0];
}

function CameraController({ disabled }: { disabled: boolean }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const preset = useLogicGatesStore((s) => s.cameraPreset);
  const trigger = useLogicGatesStore((s) => s.cameraTrigger);

  const targetPos = useRef(new THREE.Vector3(...getCameraConfig('overview').pos));
  const targetLook = useRef(new THREE.Vector3(...getCameraConfig('overview').target));
  const isLerping = useRef(false);

  useEffect(() => {
    const cfg = getCameraConfig(preset);
    targetPos.current.set(...cfg.pos);
    targetLook.current.set(...cfg.target);
    isLerping.current = true;
  }, [preset, trigger]);

  useFrame((_, rawDelta) => {
    if (!isLerping.current || !controlsRef.current) return;
    const dt = Math.min(rawDelta, 0.05);
    const k = 1 - Math.exp(-5.5 * dt);
    camera.position.lerp(targetPos.current, k);
    controlsRef.current.target.lerp(targetLook.current, k);
    controlsRef.current.update();
    if (
      camera.position.distanceTo(targetPos.current) < 0.02 &&
      controlsRef.current.target.distanceTo(targetLook.current) < 0.02
    ) {
      isLerping.current = false;
    }
  });

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enabled={!disabled}
      enableDamping
      dampingFactor={0.07}
      minDistance={1.8}
      maxDistance={12}
      maxPolarAngle={Math.PI / 2 - 0.05}
      onStart={() => {
        isLerping.current = false;
      }}
    />
  );
}

/** Propagation Clock & Live Timing Diagram Sampler */
function SimulationClock() {
  const lastStep = useRef(0);
  const lastSample = useRef(0);

  useFrame((state) => {
    const s = useLogicGatesStore.getState();
    const nowMs = state.clock.elapsedTime * 1000;
    if (s.mode === 'breadboard') {
      if (nowMs - lastStep.current >= s.gateDelayMs) {
        lastStep.current = nowMs;
        s.tickPropagation();
      }
      if (nowMs - lastSample.current >= 90) {
        lastSample.current = nowMs;
        s.pushSignalSample({ t: nowMs, values: { ...s.liveValues } });
      }
    } else {
      if (nowMs - lastSample.current >= 90) {
        lastSample.current = nowMs;
        const adder = computeAdder4(s.adderA, s.adderB, s.adderCin);
        const elapsed = performance.now() - s.rippleStartedAt;
        const values: Record<string, 0 | 1> = { Cin: s.adderCin };
        adder.stages.forEach((st) => {
          const settled = elapsed >= st.delaySteps * s.gateDelayMs;
          values[`S${st.index}`] = settled ? st.sum : 0;
          values[`C${st.index + 1}`] = settled ? st.cout : 0;
        });
        s.pushSignalSample({ t: nowMs, values });
      }
    }
  });

  return null;
}

/** Wooden Lab Bench with Dark Trim & Steel Legs */
function LabBench() {
  const woodTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#c4a47e';
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 0.92 + 0.08 * Math.sin(y * 0.17) + 0.04 * Math.cos(y * 0.09);
      ctx.fillStyle = `rgb(${Math.round(188 * shade)},${Math.round(156 * shade)},${Math.round(118 * shade)})`;
      ctx.fillRect(0, y, 512, 2);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    return tex;
  }, []);

  useEffect(() => () => woodTex.dispose(), [woodTex]);

  return (
    <group>
      {/* Tabletop */}
      <mesh position={[0, -0.1, -0.15]} receiveShadow>
        <boxGeometry args={[9.4, 0.2, 4.4]} />
        <meshStandardMaterial map={woodTex} roughness={0.62} metalness={0.04} />
      </mesh>
      {/* PVC front trim */}
      <mesh position={[0, -0.1, 2.06]}>
        <boxGeometry args={[9.4, 0.19, 0.03]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>
      {/* Steel legs */}
      {[
        [-4.2, -1.35, -1.9],
        [4.2, -1.35, -1.9],
        [-4.2, -1.35, 1.6],
        [4.2, -1.35, 1.6],
      ].map((pos, i) => (
        <mesh key={i} position={pos as [number, number, number]}>
          <boxGeometry args={[0.16, 2.3, 0.16]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
        </mesh>
      ))}
      {/* Lab wall backdrop */}
      <mesh position={[0, 2.4, -2.55]} receiveShadow>
        <planeGeometry args={[16, 7]} />
        <meshStandardMaterial color="#e8edf5" roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Realistic Breadboard Mounting Board + +5V DC Supply Module */
function BreadboardBase() {
  const boardTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#edf2f7';
    ctx.fillRect(0, 0, 1024, 512);

    // Top red (+5V) rail stripe
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(28, 22, 968, 8);
    ctx.fillStyle = '#991b1b';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('+5V', 34, 52);

    // Bottom blue (GND) rail stripe
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(28, 482, 968, 8);
    ctx.fillStyle = '#1e40af';
    ctx.fillText('GND', 34, 472);

    // Breadboard grid holes
    ctx.fillStyle = '#cbd5e1';
    for (let x = 48; x < 984; x += 24) {
      for (let y = 76; y < 444; y += 24) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Subtle mounting plate center line
    ctx.strokeStyle = 'rgba(100,116,139,0.22)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(40, 256);
    ctx.lineTo(984, 256);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);

  useEffect(() => () => boardTex.dispose(), [boardTex]);

  return (
    <group>
      {/* Recessed dark chassis base */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[BOARD_W + 0.28, 0.14, BOARD_D + 0.28]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.25} />
      </mesh>
      {/* Corner rubber feet */}
      {[
        [-3.05, 0.015, -1.45],
        [3.05, 0.015, -1.45],
        [-3.05, 0.015, 1.45],
        [3.05, 0.015, 1.45],
      ].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]}>
          <cylinderGeometry args={[0.09, 0.1, 0.03, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.9} />
        </mesh>
      ))}
      {/* Main breadboard mounting surface */}
      <mesh position={[0, 0.19, 0]} castShadow receiveShadow>
        <boxGeometry args={[BOARD_W, 0.1, BOARD_D]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.45} metalness={0.08} />
      </mesh>
      {/* Calibrated hole-grid & rails texture */}
      <mesh position={[0, BOARD_Y + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[BOARD_W - 0.06, BOARD_D - 0.06]} />
        <meshStandardMaterial map={boardTex} roughness={0.4} />
      </mesh>

      {/* Benchtop +5V DC Supply Module on the left */}
      <group position={[-3.75, 0.26, -0.35]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.52, 1.6]} />
          <meshStandardMaterial color="#334155" roughness={0.45} metalness={0.3} />
        </mesh>
        <mesh position={[0.465, 0, 0]}>
          <boxGeometry args={[0.02, 0.44, 1.46]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.2} />
        </mesh>
        {/* Glowing green power LED */}
        <mesh position={[0.48, 0.14, -0.52]}>
          <sphereGeometry args={[0.032, 16, 16]} />
          <meshStandardMaterial color="#16a34a" emissive="#22c55e" emissiveIntensity={1.6} />
        </mesh>
        <BananaTerminal
          position={[0.48, 0.0, -0.36]}
          socketColor="#dc2626"
          plugColor="#dc2626"
        />
        <BananaTerminal
          position={[0.48, 0.0, 0.36]}
          socketColor="#2563eb"
          plugColor="#2563eb"
        />
      </group>
    </group>
  );
}

/** Crisp top CanvasTexture for DIP Gate IC modules */
function createGateTopTexture(kind: ComponentKind, label: string): THREE.CanvasTexture {
  const spec = COMPONENT_SPECS[kind];
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(0, 0, 256, 192);

  // Subtle IC border
  ctx.strokeStyle = spec.accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 172);

  // Simplified ANSI gate symbol
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (kind === 'and' || kind === 'nand') {
    ctx.moveTo(76, 48);
    ctx.lineTo(126, 48);
    ctx.arc(126, 86, 38, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(76, 124);
    ctx.closePath();
    ctx.stroke();
    if (kind === 'nand') {
      ctx.beginPath();
      ctx.arc(174, 86, 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (kind === 'or' || kind === 'xor') {
    if (kind === 'xor') {
      ctx.moveTo(64, 48);
      ctx.quadraticCurveTo(84, 86, 64, 124);
      ctx.stroke();
      ctx.beginPath();
    }
    ctx.moveTo(78, 48);
    ctx.quadraticCurveTo(98, 86, 78, 124);
    ctx.quadraticCurveTo(148, 124, 176, 86);
    ctx.quadraticCurveTo(148, 48, 78, 48);
    ctx.stroke();
  } else if (kind === 'not') {
    ctx.moveTo(86, 48);
    ctx.lineTo(156, 86);
    ctx.lineTo(86, 124);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(166, 86, 9, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = spec.accent;
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(label, 128, 166);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function GateChipMesh({
  node,
  value,
  isSelected,
  isWireSource,
  pendingWire,
  showLabels,
  onStartDrag,
  onPinOutClick,
  onPinInClick,
}: {
  node: CircuitNode;
  value: 0 | 1;
  isSelected: boolean;
  isWireSource: boolean;
  pendingWire: boolean;
  showLabels: boolean;
  onStartDrag: (id: string) => void;
  onPinOutClick: (id: string) => void;
  onPinInClick: (id: string, pin: number) => void;
}) {
  const spec = COMPONENT_SPECS[node.kind];
  const topTex = useMemo(
    () => createGateTopTexture(node.kind, node.label),
    [node.kind, node.label]
  );
  useEffect(() => () => topTex.dispose(), [topTex]);

  return (
    <group
      position={[node.x, BOARD_Y, node.z]}
      onPointerDown={(e) => {
        e.stopPropagation();
        onStartDrag(node.id);
      }}
    >
      {/* DIP IC housing */}
      <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.64, 0.2, 0.48]} />
        <meshStandardMaterial
          color={isSelected ? '#334155' : '#1f2937'}
          emissive={isSelected ? '#4f46e5' : '#000000'}
          emissiveIntensity={isSelected ? 0.25 : 0}
          roughness={0.42}
          metalness={0.22}
        />
      </mesh>
      {/* Crisp gate symbol face */}
      <mesh position={[0, 0.212, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.58, 0.42]} />
        <meshBasicMaterial map={topTex} />
      </mesh>
      {/* Output status LED on top-right corner */}
      <mesh position={[0.21, 0.22, -0.14]}>
        <sphereGeometry args={[0.028, 12, 12]} />
        <meshStandardMaterial
          color={value === 1 ? '#4ade80' : '#334155'}
          emissive={value === 1 ? '#22c55e' : '#000000'}
          emissiveIntensity={value === 1 ? 1.8 : 0}
        />
      </mesh>
      {/* Metallic gull-wing IC pins */}
      {[-0.18, 0, 0.18].map((px, i) => (
        <group key={i}>
          <mesh position={[px, 0.03, -0.26]}>
            <boxGeometry args={[0.04, 0.06, 0.05]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
          </mesh>
          <mesh position={[px, 0.03, 0.26]}>
            <boxGeometry args={[0.04, 0.06, 0.05]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
          </mesh>
        </group>
      ))}
      {/* Clickable Input Pins */}
      {Array.from({ length: spec.inputs }).map((_, pinIdx) => {
        const [px, py, pz] = getInputPinOffset(node.kind, pinIdx);
        return (
          <mesh
            key={pinIdx}
            position={[px, py, pz]}
            onPointerDown={(e) => {
              e.stopPropagation();
            }}
            onClick={(e) => {
              e.stopPropagation();
              onPinInClick(node.id, pinIdx);
            }}
          >
            <cylinderGeometry args={[0.055, 0.055, 0.09, 14]} />
            <meshStandardMaterial
              color={pendingWire ? '#38bdf8' : '#d4af37'}
              emissive={pendingWire ? '#0ea5e9' : '#000000'}
              emissiveIntensity={pendingWire ? 0.9 : 0}
              metalness={0.75}
              roughness={0.25}
            />
          </mesh>
        );
      })}
      {/* Clickable Output Pin */}
      <mesh
        position={getOutputPinOffset(node.kind)}
        onPointerDown={(e) => {
          e.stopPropagation();
        }}
        onClick={(e) => {
          e.stopPropagation();
          onPinOutClick(node.id);
        }}
      >
        <cylinderGeometry args={[0.055, 0.055, 0.09, 14]} />
        <meshStandardMaterial
          color={isWireSource ? '#22c55e' : value === 1 ? '#4ade80' : '#eab308'}
          emissive={isWireSource || value === 1 ? '#22c55e' : '#000000'}
          emissiveIntensity={isWireSource ? 1.6 : value === 1 ? 0.7 : 0}
          metalness={0.6}
          roughness={0.28}
        />
      </mesh>
      {showLabels && (
        <Html position={[0, 0.44, 0]} center distanceFactor={8}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-slate-300 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
            {node.label}: {value}
          </div>
        </Html>
      )}
    </group>
  );
}

function SwitchMesh({
  node,
  value,
  isSelected,
  isWireSource,
  showLabels,
  onStartDrag,
  onToggle,
  onPinOutClick,
}: {
  node: CircuitNode;
  value: 0 | 1;
  isSelected: boolean;
  isWireSource: boolean;
  showLabels: boolean;
  onStartDrag: (id: string) => void;
  onToggle: (id: string) => void;
  onPinOutClick: (id: string) => void;
}) {
  const leverRef = useRef<THREE.Group>(null);
  const curTilt = useRef(value === 1 ? -0.45 : 0.45);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const target = value === 1 ? -0.45 : 0.45;
    curTilt.current += (target - curTilt.current) * (1 - Math.exp(-16 * dt));
    if (leverRef.current) {
      leverRef.current.rotation.z = curTilt.current;
    }
  });

  return (
    <group
      position={[node.x, BOARD_Y, node.z]}
      onPointerDown={(e) => {
        e.stopPropagation();
        onStartDrag(node.id);
      }}
      onClick={(e) => {
        if (e.delta > 5) return;
        e.stopPropagation();
        onToggle(node.id);
      }}
    >
      {/* Switch housing */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.16, 0.42]} />
        <meshStandardMaterial
          color={isSelected ? '#334155' : '#1e293b'}
          roughness={0.45}
          metalness={0.25}
        />
      </mesh>
      {/* Toggle collar */}
      <mesh position={[-0.03, 0.18, 0]}>
        <cylinderGeometry args={[0.07, 0.08, 0.04, 16]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Animated toggle lever */}
      <group ref={leverRef} position={[-0.03, 0.19, 0]}>
        <mesh position={[0, 0.12, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.03, 0.24, 12]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
        </mesh>
        <mesh position={[0, 0.24, 0]}>
          <sphereGeometry args={[0.042, 12, 12]} />
          <meshStandardMaterial
            color={value === 1 ? '#22c55e' : '#ef4444'}
            emissive={value === 1 ? '#16a34a' : '#7f1d1d'}
            emissiveIntensity={value === 1 ? 0.9 : 0.2}
          />
        </mesh>
      </group>
      {/* Status LED */}
      <mesh position={[-0.14, 0.18, -0.12]}>
        <sphereGeometry args={[0.028, 12, 12]} />
        <meshStandardMaterial
          color={value === 1 ? '#4ade80' : '#334155'}
          emissive={value === 1 ? '#22c55e' : '#000000'}
          emissiveIntensity={value === 1 ? 1.8 : 0}
        />
      </mesh>
      {/* Output pin */}
      <mesh
        position={getOutputPinOffset('switch')}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onPinOutClick(node.id);
        }}
      >
        <cylinderGeometry args={[0.055, 0.055, 0.09, 14]} />
        <meshStandardMaterial
          color={isWireSource ? '#22c55e' : value === 1 ? '#4ade80' : '#eab308'}
          emissive={isWireSource || value === 1 ? '#22c55e' : '#000000'}
          emissiveIntensity={isWireSource ? 1.6 : value === 1 ? 0.7 : 0}
          metalness={0.6}
          roughness={0.28}
        />
      </mesh>
      {showLabels && (
        <Html position={[0, 0.56, 0]} center distanceFactor={8}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-emerald-200 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
            {node.label} = {value}
          </div>
        </Html>
      )}
    </group>
  );
}

function LampMesh({
  node,
  value,
  isSelected,
  pendingWire,
  showLabels,
  onStartDrag,
  onPinInClick,
}: {
  node: CircuitNode;
  value: 0 | 1;
  isSelected: boolean;
  pendingWire: boolean;
  showLabels: boolean;
  onStartDrag: (id: string) => void;
  onPinInClick: (id: string, pin: number) => void;
}) {
  return (
    <group
      position={[node.x, BOARD_Y, node.z]}
      onPointerDown={(e) => {
        e.stopPropagation();
        onStartDrag(node.id);
      }}
    >
      {/* Socket base */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.16, 0.44]} />
        <meshStandardMaterial
          color={isSelected ? '#334155' : '#1e293b'}
          roughness={0.45}
          metalness={0.25}
        />
      </mesh>
      {/* Chrome bezel */}
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.145, 0.16, 0.05, 20]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
      </mesh>
      {/* Glowing LED dome */}
      <mesh position={[0, 0.25, 0]}>
        <sphereGeometry args={[0.12, 20, 16]} />
        <meshStandardMaterial
          color={value === 1 ? '#fef08a' : '#475569'}
          emissive={value === 1 ? '#facc15' : '#000000'}
          emissiveIntensity={value === 1 ? 2.1 : 0}
          roughness={0.18}
          metalness={0.05}
        />
      </mesh>
      {/* Input pin */}
      <mesh
        position={getInputPinOffset('lamp', 0)}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onPinInClick(node.id, 0);
        }}
      >
        <cylinderGeometry args={[0.055, 0.055, 0.09, 14]} />
        <meshStandardMaterial
          color={pendingWire ? '#38bdf8' : '#d4af37'}
          emissive={pendingWire ? '#0ea5e9' : '#000000'}
          emissiveIntensity={pendingWire ? 0.9 : 0}
          metalness={0.75}
          roughness={0.25}
        />
      </mesh>
      {showLabels && (
        <Html position={[0, 0.54, 0]} center distanceFactor={8}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-amber-300 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
            {node.label} = {value}
          </div>
        </Html>
      )}
    </group>
  );
}

/** Smooth 3D Arched Jumper Wire */
function JumperWire({
  start,
  end,
  active,
  onClick,
  colorHigh = '#22c55e',
  colorLow = '#475569',
}: {
  start: [number, number, number];
  end: [number, number, number];
  active: boolean;
  onClick?: () => void;
  colorHigh?: string;
  colorLow?: string;
}) {
  const geometry = useMemo(() => {
    const p0 = new THREE.Vector3(...start);
    const p2 = new THREE.Vector3(...end);
    const mid = p0.clone().lerp(p2, 0.5);
    const dist = p0.distanceTo(p2);
    mid.y = Math.max(p0.y, p2.y) + 0.18 + dist * 0.14;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    return new THREE.TubeGeometry(curve, 24, active ? 0.022 : 0.018, 8, false);
  }, [start, end, active]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  return (
    <mesh
      geometry={geometry}
      onClick={(e) => {
        if (!onClick) return;
        e.stopPropagation();
        onClick();
      }}
    >
      <meshStandardMaterial
        color={active ? colorHigh : colorLow}
        emissive={active ? colorHigh : '#000000'}
        emissiveIntensity={active ? 0.85 : 0}
        roughness={0.35}
        metalness={0.15}
      />
    </mesh>
  );
}

/** Breadboard Interactive Mode */
function BreadboardCircuit({
  onDragChange,
}: {
  onDragChange: (dragging: boolean) => void;
}) {
  const nodes = useLogicGatesStore((s) => s.nodes);
  const wires = useLogicGatesStore((s) => s.wires);
  const liveValues = useLogicGatesStore((s) => s.liveValues);
  const selectedNodeId = useLogicGatesStore((s) => s.selectedNodeId);
  const pendingWireFrom = useLogicGatesStore((s) => s.pendingWireFrom);
  const showLabels = useLogicGatesStore((s) => s.showLabels);

  const selectNode = useLogicGatesStore((s) => s.selectNode);
  const moveNode = useLogicGatesStore((s) => s.moveNode);
  const toggleSwitch = useLogicGatesStore((s) => s.toggleSwitch);
  const startWireFrom = useLogicGatesStore((s) => s.startWireFrom);
  const finishWireTo = useLogicGatesStore((s) => s.finishWireTo);
  const cancelWire = useLogicGatesStore((s) => s.cancelWire);
  const removeWire = useLogicGatesStore((s) => s.removeWire);

  const [draggingId, setDraggingId] = useState<string | null>(null);

  const handleStartDrag = (id: string) => {
    selectNode(id);
    setDraggingId(id);
    onDragChange(true);
  };

  const handleStopDrag = () => {
    if (draggingId) {
      setDraggingId(null);
      onDragChange(false);
    }
  };

  const wireEndpoints = (w: CircuitWire): {
    start: [number, number, number];
    end: [number, number, number];
    active: boolean;
  } | null => {
    const from = nodes.find((n) => n.id === w.fromNodeId);
    const to = nodes.find((n) => n.id === w.toNodeId);
    if (!from || !to) return null;
    const o = getOutputPinOffset(from.kind);
    const i = getInputPinOffset(to.kind, w.toPin);
    return {
      start: [from.x + o[0], BOARD_Y + o[1] + 0.03, from.z + o[2]],
      end: [to.x + i[0], BOARD_Y + i[1] + 0.03, to.z + i[2]],
      active: (liveValues[from.id] ?? 0) === 1,
    };
  };

  return (
    <group>
      {/* Invisible drag plane right on breadboard surface */}
      <mesh
        position={[0, BOARD_Y + 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onPointerMove={(e) => {
          if (!draggingId) return;
          e.stopPropagation();
          moveNode(draggingId, e.point.x, e.point.z);
        }}
        onPointerUp={handleStopDrag}
        onClick={() => {
          if (pendingWireFrom) cancelWire();
        }}
      >
        <planeGeometry args={[BOARD_W, BOARD_D]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>

      {/* Nodes */}
      {nodes.map((node) => {
        const val = liveValues[node.id] ?? 0;
        const isSelected = selectedNodeId === node.id;
        const isWireSource = pendingWireFrom === node.id;
        if (node.kind === 'switch') {
          return (
            <SwitchMesh
              key={node.id}
              node={node}
              value={val}
              isSelected={isSelected}
              isWireSource={isWireSource}
              showLabels={showLabels}
              onStartDrag={handleStartDrag}
              onToggle={toggleSwitch}
              onPinOutClick={startWireFrom}
            />
          );
        }
        if (node.kind === 'lamp') {
          return (
            <LampMesh
              key={node.id}
              node={node}
              value={val}
              isSelected={isSelected}
              pendingWire={Boolean(pendingWireFrom)}
              showLabels={showLabels}
              onStartDrag={handleStartDrag}
              onPinInClick={finishWireTo}
            />
          );
        }
        return (
          <GateChipMesh
            key={node.id}
            node={node}
            value={val}
            isSelected={isSelected}
            isWireSource={isWireSource}
            pendingWire={Boolean(pendingWireFrom)}
            showLabels={showLabels}
            onStartDrag={handleStartDrag}
            onPinOutClick={startWireFrom}
            onPinInClick={finishWireTo}
          />
        );
      })}

      {/* Wires */}
      {wires.map((w) => {
        const ep = wireEndpoints(w);
        if (!ep) return null;
        return (
          <JumperWire
            key={w.id}
            start={ep.start}
            end={ep.end}
            active={ep.active}
            onClick={() => removeWire(w.id)}
          />
        );
      })}
    </group>
  );
}

/** 4-Bit Ripple-Carry Adder 3D Visualization */
function Adder4Scene() {
  const adderA = useLogicGatesStore((s) => s.adderA);
  const adderB = useLogicGatesStore((s) => s.adderB);
  const adderCin = useLogicGatesStore((s) => s.adderCin);
  const gateDelayMs = useLogicGatesStore((s) => s.gateDelayMs);
  const rippleStartedAt = useLogicGatesStore((s) => s.rippleStartedAt);
  const showLabels = useLogicGatesStore((s) => s.showLabels);
  const setAdderBitA = useLogicGatesStore((s) => s.setAdderBitA);
  const setAdderBitB = useLogicGatesStore((s) => s.setAdderBitB);
  const toggleAdderCin = useLogicGatesStore((s) => s.toggleAdderCin);

  const [nowMs, setNowMs] = useState(performance.now());
  const consoleCanvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 480;
    c.height = 180;
    return c;
  }, []);
  const consoleTex = useMemo(() => {
    const t = new THREE.CanvasTexture(consoleCanvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [consoleCanvas]);

  useEffect(() => () => consoleTex.dispose(), [consoleTex]);

  const result = computeAdder4(adderA, adderB, adderCin);

  useFrame(() => {
    const t = performance.now();
    if (t - rippleStartedAt < 8 * gateDelayMs + 200) {
      setNowMs(t);
    }
    const ctx = consoleCanvas.getContext('2d')!;
    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, 0, 480, 180);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 468, 168);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('MBLEDHËSI 4-BITËSH (RIPPLE-CARRY)', 20, 34);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(`${result.binaryA} + ${result.binaryB}${result.cin ? ' +1' : ''}`, 24, 88);

    ctx.fillStyle = result.cout === 1 ? '#fbbf24' : '#34d399';
    ctx.font = 'bold 38px monospace';
    ctx.fillText(`= ${result.binarySum} (${result.total})`, 24, 138);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '18px monospace';
    ctx.fillText(`8×t_p = ${8 * gateDelayMs} ms`, 300, 162);

    consoleTex.needsUpdate = true;
  });

  const elapsed = nowMs - rippleStartedAt;
  // FA0 on the right (+1.95), FA3 on the left (-1.35) so carry ripples RIGHT -> LEFT
  const stageX = (i: number) => 1.95 - i * 1.1;

  return (
    <group>
      {/* 4 Full-Adder IC Stages */}
      {result.stages.map((st) => {
        const x = stageX(st.index);
        const settled = elapsed >= st.delaySteps * gateDelayMs;
        const sumOn = settled && st.sum === 1;
        const coutOn = settled && st.cout === 1;
        return (
          <group key={st.index}>
            {/* Input A_i toggle button */}
            <mesh
              position={[x - 0.18, BOARD_Y + 0.08, -0.88]}
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                setAdderBitA(st.index);
              }}
            >
              <boxGeometry args={[0.3, 0.14, 0.3]} />
              <meshStandardMaterial
                color={st.a === 1 ? '#16a34a' : '#334155'}
                emissive={st.a === 1 ? '#22c55e' : '#000000'}
                emissiveIntensity={st.a === 1 ? 0.8 : 0}
              />
            </mesh>
            {/* Input B_i toggle button */}
            <mesh
              position={[x + 0.18, BOARD_Y + 0.08, -0.88]}
              castShadow
              onClick={(e) => {
                e.stopPropagation();
                setAdderBitB(st.index);
              }}
            >
              <boxGeometry args={[0.3, 0.14, 0.3]} />
              <meshStandardMaterial
                color={st.b === 1 ? '#0284c7' : '#334155'}
                emissive={st.b === 1 ? '#38bdf8' : '#000000'}
                emissiveIntensity={st.b === 1 ? 0.8 : 0}
              />
            </mesh>
            {/* Wires A_i and B_i into FA_i */}
            <JumperWire
              start={[x - 0.18, BOARD_Y + 0.15, -0.73]}
              end={[x - 0.18, BOARD_Y + 0.18, -0.22]}
              active={st.a === 1}
              colorHigh="#22c55e"
            />
            <JumperWire
              start={[x + 0.18, BOARD_Y + 0.15, -0.73]}
              end={[x + 0.18, BOARD_Y + 0.18, -0.22]}
              active={st.b === 1}
              colorHigh="#38bdf8"
            />

            {/* Full-Adder IC Block */}
            <mesh position={[x, BOARD_Y + 0.12, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.76, 0.22, 0.52]} />
              <meshStandardMaterial
                color="#1e293b"
                emissive={coutOn ? '#f59e0b' : '#000000'}
                emissiveIntensity={coutOn ? 0.2 : 0}
                roughness={0.4}
                metalness={0.28}
              />
            </mesh>
            {/* Stage Carry LED */}
            <mesh position={[x - 0.26, BOARD_Y + 0.24, 0]}>
              <sphereGeometry args={[0.045, 14, 14]} />
              <meshStandardMaterial
                color={coutOn ? '#fbbf24' : '#334155'}
                emissive={coutOn ? '#f59e0b' : '#000000'}
                emissiveIntensity={coutOn ? 1.8 : 0}
              />
            </mesh>

            {/* Carry-Out wire rippling to next stage on the left */}
            {st.index < 3 && (
              <JumperWire
                start={[x - 0.38, BOARD_Y + 0.15, 0.0]}
                end={[stageX(st.index + 1) + 0.38, BOARD_Y + 0.15, 0.0]}
                active={coutOn}
                colorHigh="#f59e0b"
              />
            )}

            {/* Output Sum LED S_i */}
            <JumperWire
              start={[x, BOARD_Y + 0.14, 0.26]}
              end={[x, BOARD_Y + 0.12, 0.72]}
              active={sumOn}
              colorHigh="#facc15"
            />
            <mesh position={[x, BOARD_Y + 0.08, 0.86]} castShadow>
              <cylinderGeometry args={[0.16, 0.18, 0.12, 20]} />
              <meshStandardMaterial color="#334155" metalness={0.4} roughness={0.4} />
            </mesh>
            <mesh position={[x, BOARD_Y + 0.18, 0.86]}>
              <sphereGeometry args={[0.12, 20, 16]} />
              <meshStandardMaterial
                color={sumOn ? '#fef08a' : '#475569'}
                emissive={sumOn ? '#facc15' : '#000000'}
                emissiveIntensity={sumOn ? 2.1 : 0}
              />
            </mesh>

            {showLabels && (
              <>
                <Html position={[x, BOARD_Y + 0.42, 0]} center distanceFactor={8}>
                  <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-slate-300 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
                    FA{st.index}
                  </div>
                </Html>
                <Html position={[x, BOARD_Y + 0.44, 0.86]} center distanceFactor={8}>
                  <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-amber-300 bg-white/95 px-1.5 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
                    S{st.index}={sumOn ? 1 : 0}
                  </div>
                </Html>
              </>
            )}
          </group>
        );
      })}

      {/* Carry-In (Cin) switch on far right */}
      <mesh
        position={[2.72, BOARD_Y + 0.09, 0]}
        castShadow
        onClick={(e) => {
          e.stopPropagation();
          toggleAdderCin();
        }}
      >
        <boxGeometry args={[0.32, 0.16, 0.36]} />
        <meshStandardMaterial
          color={adderCin === 1 ? '#f59e0b' : '#334155'}
          emissive={adderCin === 1 ? '#f59e0b' : '#000000'}
          emissiveIntensity={adderCin === 1 ? 0.9 : 0}
        />
      </mesh>
      <JumperWire
        start={[2.56, BOARD_Y + 0.15, 0]}
        end={[stageX(0) + 0.38, BOARD_Y + 0.15, 0]}
        active={adderCin === 1}
        colorHigh="#f59e0b"
      />

      {/* Overflow Carry-Out Lamp (C4) on far left */}
      <JumperWire
        start={[stageX(3) - 0.38, BOARD_Y + 0.15, 0]}
        end={[-2.25, BOARD_Y + 0.14, 0.86]}
        active={elapsed >= 8 * gateDelayMs && result.cout === 1}
        colorHigh="#f97316"
      />
      <mesh position={[-2.25, BOARD_Y + 0.09, 0.86]} castShadow>
        <cylinderGeometry args={[0.18, 0.2, 0.14, 20]} />
        <meshStandardMaterial color="#1e293b" metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh position={[-2.25, BOARD_Y + 0.2, 0.86]}>
        <sphereGeometry args={[0.135, 20, 16]} />
        <meshStandardMaterial
          color={elapsed >= 8 * gateDelayMs && result.cout === 1 ? '#fdba74' : '#475569'}
          emissive={elapsed >= 8 * gateDelayMs && result.cout === 1 ? '#f97316' : '#000000'}
          emissiveIntensity={elapsed >= 8 * gateDelayMs && result.cout === 1 ? 2.2 : 0}
        />
      </mesh>
      {showLabels && (
        <Html position={[-2.25, BOARD_Y + 0.48, 0.86]} center distanceFactor={8}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-orange-300 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-orange-800 shadow-xs">
            C4 = {elapsed >= 8 * gateDelayMs ? result.cout : 0}
          </div>
        </Html>
      )}

      {/* Benchtop Digital Binary Display behind the breadboard */}
      <group position={[0, 0.9, -2.02]} rotation={[-0.22, 0, 0]}>
        <mesh castShadow>
          <boxGeometry args={[2.9, 1.12, 0.18]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.35} />
        </mesh>
        <mesh position={[0, 0, 0.095]}>
          <planeGeometry args={[2.68, 1.0]} />
          <meshBasicMaterial map={consoleTex} />
        </mesh>
      </group>
    </group>
  );
}

export function LogicGatesScene() {
  const mode = useLogicGatesStore((s) => s.mode);
  const [draggingNode, setDraggingNode] = useState(false);

  return (
    <div className="h-full w-full bg-[#e8edf5]">
      <Canvas shadows camera={{ position: [-0.1, 4.25, 6.25], fov: 38 }}>
        <color attach="background" args={['#e8edf5']} />
        <ambientLight intensity={0.65} />
        <directionalLight
          position={[4.5, 8.5, 5.5]}
          intensity={1.3}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        <directionalLight position={[-4, 4, -2]} intensity={0.42} color="#dbeafe" />

        <SimulationClock />
        <LabBench />
        <BreadboardBase />
        {mode === 'breadboard' ? (
          <BreadboardCircuit onDragChange={setDraggingNode} />
        ) : (
          <Adder4Scene />
        )}

        <ContactShadows
          position={[0, 0.01, -0.1]}
          opacity={0.3}
          scale={10}
          blur={1.8}
          far={3}
        />
        <CameraController disabled={draggingNode} />
      </Canvas>
    </div>
  );
}
