import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import {
  computeBatteryTelemetry,
  formatSimDuration,
} from '../physics/lithiumBattery';
import {
  useLithiumBatteryStore,
  type BatteryCameraPreset,
} from '../store/useLithiumBatteryStore';

function getCameraConfig(preset: BatteryCameraPreset): {
  pos: [number, number, number];
  target: [number, number, number];
} {
  switch (preset) {
    case 'pcb':
      return { pos: [-0.25, 2.2, 2.35], target: [0.0, 0.25, -0.05] };
    case 'cell':
      return { pos: [0.0, 1.85, 2.85], target: [0.0, 0.35, 1.0] };
    case 'top':
      return { pos: [0.0, 7.2, 0.35], target: [0.0, 0.2, 0.1] };
    case 'overview':
    default:
      return { pos: [0.15, 3.65, 5.75], target: [0.15, 0.42, 0.1] };
  }
}

function CameraController() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const preset = useLithiumBatteryStore((s) => s.cameraPreset);
  const trigger = useLithiumBatteryStore((s) => s.cameraTrigger);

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
      enableDamping
      dampingFactor={0.07}
      minDistance={1.6}
      maxDistance={11}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        isLerping.current = false;
      }}
    />
  );
}

/** Advances the continuous battery physics simulation at 60 fps */
function BatterySimTicker() {
  const acc = useRef(0);
  useFrame((_, rawDelta) => {
    acc.current += Math.min(rawDelta, 0.05);
    if (acc.current >= 0.045) {
      useLithiumBatteryStore.getState().advanceSim(acc.current);
      acc.current = 0;
    }
  });
  return null;
}

/** Wooden Lab Bench & Backdrop */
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
      ctx.fillStyle = `rgb(${Math.round(190 * shade)},${Math.round(158 * shade)},${Math.round(120 * shade)})`;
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
      <mesh position={[0, -0.1, -0.1]} receiveShadow>
        <boxGeometry args={[8.8, 0.2, 4.4]} />
        <meshStandardMaterial map={woodTex} roughness={0.62} metalness={0.04} />
      </mesh>
      <mesh position={[0, -0.1, 2.11]}>
        <boxGeometry args={[8.8, 0.19, 0.03]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>
      {[
        [-3.9, -1.35, -1.8],
        [3.9, -1.35, -1.8],
        [-3.9, -1.35, 1.65],
        [3.9, -1.35, 1.65],
      ].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]}>
          <boxGeometry args={[0.16, 2.3, 0.16]} />
          <meshStandardMaterial color="#334155" metalness={0.65} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[0, 2.4, -2.55]} receiveShadow>
        <planeGeometry args={[15, 7]} />
        <meshStandardMaterial color="#e8edf5" roughness={0.95} />
      </mesh>
    </group>
  );
}

/** USB 5V 1A Adapter with Animated Plug */
function UsbAdapter() {
  const plugRef = useRef<THREE.Group>(null);
  const showLabels = useLithiumBatteryStore((s) => s.showLabels);
  const setMode = useLithiumBatteryStore((s) => s.setMode);
  const plugX = useRef(-1.62);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const charging = useLithiumBatteryStore.getState().mode === 'charge';
    const target = charging ? -1.16 : -1.58;
    plugX.current += (target - plugX.current) * (1 - Math.exp(-8 * dt));
    if (plugRef.current) {
      plugRef.current.position.x = plugX.current;
    }
  });

  return (
    <group>
      {/* Adapter body */}
      <group
        position={[-2.65, 0.34, -0.05]}
        onClick={(e) => {
          e.stopPropagation();
          const cur = useLithiumBatteryStore.getState().mode;
          setMode(cur === 'charge' ? 'idle' : 'charge');
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.92, 0.68, 0.96]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.32} metalness={0.08} />
        </mesh>
        {/* Front dark trim */}
        <mesh position={[0.465, 0, 0]}>
          <boxGeometry args={[0.02, 0.56, 0.84]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.4} />
        </mesh>
        {/* USB port cutout */}
        <mesh position={[0.48, -0.1, 0]}>
          <boxGeometry args={[0.03, 0.14, 0.34]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
        {showLabels && (
          <Html position={[0, 0.64, 0]} center distanceFactor={8}>
            <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-slate-300 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
              USB 5 V / 1 A
            </div>
          </Html>
        )}
      </group>

      {/* Flexible white cable */}
      <mesh position={[-1.92, 0.24, -0.05]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.04, 0.04, 0.68, 12]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.55} />
      </mesh>

      {/* Animated Micro-USB / USB-C plug sliding into TP4056 */}
      <group ref={plugRef} position={[-1.58, 0.24, -0.05]}>
        <mesh castShadow>
          <boxGeometry args={[0.28, 0.14, 0.26]} />
          <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.25} />
        </mesh>
        <mesh position={[0.2, 0, 0]}>
          <boxGeometry args={[0.16, 0.08, 0.18]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

/** Realistic Blue TP4056 Charger + DW01 Protection PCB */
function Tp4056Pcb() {
  const showLabels = useLithiumBatteryStore((s) => s.showLabels);
  const setMode = useLithiumBatteryStore((s) => s.setMode);
  const redLedRef = useRef<THREE.MeshStandardMaterial>(null);
  const blueLedRef = useRef<THREE.MeshStandardMaterial>(null);

  const pcbTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 384;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#0f4c81';
    ctx.fillRect(0, 0, 512, 384);

    // Copper trace accents
    ctx.strokeStyle = 'rgba(125,211,252,0.28)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(40, 192);
    ctx.lineTo(470, 192);
    ctx.moveTo(180, 40);
    ctx.lineTo(180, 340);
    ctx.stroke();

    // Silkscreen border
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 484, 356);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('TP4056 · 1A', 120, 58);

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#fde68a';
    ctx.fillText('CHRG', 80, 336);
    ctx.fillStyle = '#93c5fd';
    ctx.fillText('STBY', 80, 118);

    ctx.fillStyle = '#ffffff';
    ctx.fillText('DW01 + MOSFET', 290, 58);
    ctx.fillText('OUT+', 432, 86);
    ctx.fillText('OUT-', 432, 326);
    ctx.fillText('B+', 330, 354);
    ctx.fillText('B-', 190, 354);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }, []);

  useEffect(() => () => pcbTex.dispose(), [pcbTex]);

  useFrame(() => {
    const s = useLithiumBatteryStore.getState();
    const tel = computeBatteryTelemetry(
      s.mode,
      s.chargeMa,
      s.loadKind,
      s.protectionEnabled,
      s
    );
    if (redLedRef.current) {
      redLedRef.current.emissiveIntensity = tel.ledRedOn ? 2.4 : 0.05;
    }
    if (blueLedRef.current) {
      blueLedRef.current.emissiveIntensity = tel.ledBlueOn ? 2.4 : 0.05;
    }
  });

  return (
    <group
      position={[-0.08, 0.16, -0.05]}
      onClick={(e) => {
        e.stopPropagation();
        const cur = useLithiumBatteryStore.getState().mode;
        setMode(cur === 'charge' ? 'idle' : 'charge');
      }}
    >
      {/* Blue PCB substrate */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[1.95, 0.08, 1.38]} />
        <meshStandardMaterial color="#0f4c81" roughness={0.38} metalness={0.22} />
      </mesh>
      {/* Silkscreen top face */}
      <mesh position={[0, 0.042, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.9, 1.34]} />
        <meshBasicMaterial map={pcbTex} />
      </mesh>
      {/* Metallic USB receptacle on left edge */}
      <mesh position={[-0.86, 0.11, 0]} castShadow>
        <boxGeometry args={[0.28, 0.14, 0.32]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.24} />
      </mesh>
      {/* TP4056 IC */}
      <mesh position={[-0.18, 0.08, -0.05]} castShadow>
        <boxGeometry args={[0.36, 0.08, 0.34]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.2} />
      </mesh>
      {/* DW01 protection IC */}
      <mesh position={[0.42, 0.075, -0.22]} castShadow>
        <boxGeometry args={[0.2, 0.07, 0.16]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.2} />
      </mesh>
      {/* Dual MOSFET IC */}
      <mesh position={[0.42, 0.075, 0.22]} castShadow>
        <boxGeometry args={[0.26, 0.07, 0.22]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.2} />
      </mesh>

      {/* Red CHRG LED */}
      <mesh position={[-0.58, 0.08, 0.42]}>
        <sphereGeometry args={[0.045, 16, 16]} />
        <meshStandardMaterial
          ref={redLedRef}
          color="#ef4444"
          emissive="#ef4444"
          emissiveIntensity={0.05}
        />
      </mesh>
      {/* Blue STBY (Full) LED */}
      <mesh position={[-0.58, 0.08, -0.42]}>
        <sphereGeometry args={[0.045, 16, 16]} />
        <meshStandardMaterial
          ref={blueLedRef}
          color="#3b82f6"
          emissive="#3b82f6"
          emissiveIntensity={0.05}
        />
      </mesh>

      {/* Brass solder pads */}
      {[
        [0.88, 0.05, -0.48],
        [0.88, 0.05, 0.48],
        [0.34, 0.05, 0.62],
        [-0.22, 0.05, 0.62],
      ].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]}>
          <cylinderGeometry args={[0.06, 0.06, 0.03, 14]} />
          <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
        </mesh>
      ))}

      {showLabels && (
        <Html position={[0, 0.46, -0.35]} center distanceFactor={8}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-sky-200 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-sky-900 shadow-xs">
            TP4056 + Mbrojtja DW01
          </div>
        </Html>
      )}
    </group>
  );
}

/** Realistic 18650 Lithium-Ion Cell with Live Label & Overheat Smoke */
function LithiumCell18650() {
  const showLabels = useLithiumBatteryStore((s) => s.showLabels);
  const cellMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const smokeRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 192;
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [canvas]);
  const lastDraw = useRef(0);

  useEffect(() => () => tex.dispose(), [tex]);

  useFrame((state) => {
    const s = useLithiumBatteryStore.getState();
    const isHot = s.tempC > 65;

    if (cellMatRef.current) {
      if (isHot) {
        const glow = Math.min(1, (s.tempC - 65) / 60);
        cellMatRef.current.emissive.set('#dc2626');
        cellMatRef.current.emissiveIntensity = glow * 0.65;
      } else {
        cellMatRef.current.emissiveIntensity = 0;
      }
    }

    if (state.clock.elapsedTime - lastDraw.current > 0.1) {
      lastDraw.current = state.clock.elapsedTime;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = isHot ? '#7f1d1d' : '#1d4ed8';
      ctx.fillRect(0, 0, 512, 192);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('18650 Li-ion', 30, 58);
      ctx.font = 'bold 26px monospace';
      ctx.fillStyle = '#fde68a';
      ctx.fillText(`3 000 mAh · ${(s.soc * 100).toFixed(0)}%`, 30, 108);
      ctx.fillStyle = isHot ? '#fca5a5' : '#bae6fd';
      ctx.fillText(`T = ${s.tempC.toFixed(0)} °C`, 30, 154);
      tex.needsUpdate = true;
    }

    // Smoke/heat particles when overheating (> 65 °C)
    if (smokeRef.current) {
      const count = 16;
      const intensity = isHot ? Math.min(1, (s.tempC - 65) / 50) : 0;
      for (let i = 0; i < count; i++) {
        if (intensity <= 0.02) {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
        } else {
          const cycle = (state.clock.elapsedTime * 0.8 + i / count) % 1;
          dummy.position.set(
            Math.sin(i * 2.1 + state.clock.elapsedTime) * 0.25 * cycle,
            0.35 + cycle * 1.45,
            Math.cos(i * 1.7) * 0.12
          );
          const sc = (0.08 + cycle * 0.22) * intensity;
          dummy.scale.setScalar(sc);
        }
        dummy.updateMatrix();
        smokeRef.current.setMatrixAt(i, dummy.matrix);
      }
      smokeRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group position={[-0.08, 0.24, 1.24]}>
      {/* Black snap-in battery holder */}
      <mesh position={[0, -0.1, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.16, 0.14, 0.72]} />
        <meshStandardMaterial color="#1e293b" roughness={0.55} />
      </mesh>
      {/* Positive & Negative nickel end clips */}
      <mesh position={[1.03, 0.08, 0]}>
        <boxGeometry args={[0.06, 0.36, 0.34]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[-1.03, 0.08, 0]}>
        <boxGeometry args={[0.06, 0.36, 0.34]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.22} />
      </mesh>

      {/* Cylindrical 18650 cell */}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.27, 0.27, 1.88, 28]} />
        <meshStandardMaterial
          ref={cellMatRef}
          map={tex}
          roughness={0.3}
          metalness={0.22}
        />
      </mesh>
      {/* Positive button cap */}
      <mesh rotation={[0, 0, Math.PI / 2]} position={[0.96, 0.08, 0]}>
        <cylinderGeometry args={[0.12, 0.12, 0.06, 20]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
      </mesh>

      {/* Battery lead wires to TP4056 B+ / B- */}
      <mesh position={[0.42, -0.02, -0.44]} rotation={[Math.PI / 2, 0, 0.3]}>
        <cylinderGeometry args={[0.028, 0.028, 0.48, 10]} />
        <meshStandardMaterial color="#dc2626" roughness={0.4} />
      </mesh>
      <mesh position={[-0.42, -0.02, -0.44]} rotation={[Math.PI / 2, 0, -0.3]}>
        <cylinderGeometry args={[0.028, 0.028, 0.48, 10]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} />
      </mesh>

      {/* Overheat smoke particles */}
      <instancedMesh ref={smokeRef} args={[undefined, undefined, 16]} frustumCulled={false}>
        <sphereGeometry args={[0.5, 10, 10]} />
        <meshBasicMaterial color="#94a3b8" transparent opacity={0.42} />
      </instancedMesh>

      {showLabels && (
        <Html position={[0, 0.56, 0]} center distanceFactor={8}>
          <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-blue-200 bg-white/95 px-2.5 py-0.5 text-[10px] font-bold text-blue-900 shadow-xs">
            Qeliza 18650 (3 000 mAh)
          </div>
        </Html>
      )}
    </group>
  );
}

/** Interactive Knife Switch + Swappable Load (Lamp / Motor / Short Circuit) */
function LoadAssembly() {
  const showLabels = useLithiumBatteryStore((s) => s.showLabels);
  const loadKind = useLithiumBatteryStore((s) => s.loadKind);
  const setMode = useLithiumBatteryStore((s) => s.setMode);

  const leverRef = useRef<THREE.Group>(null);
  const fanRef = useRef<THREE.Group>(null);
  const bulbMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sparkMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const leverAngle = useRef(0.75);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useLithiumBatteryStore.getState();
    const tel = computeBatteryTelemetry(
      s.mode,
      s.chargeMa,
      s.loadKind,
      s.protectionEnabled,
      s
    );
    const closed = s.mode === 'discharge';
    const targetAngle = closed ? 0.0 : 0.85;
    leverAngle.current += (targetAngle - leverAngle.current) * (1 - Math.exp(-12 * dt));
    if (leverRef.current) {
      leverRef.current.rotation.z = leverAngle.current;
    }

    if (fanRef.current && s.loadKind === 'motor') {
      fanRef.current.rotation.z -= tel.absCurrentA * dt * 16;
    }
    if (bulbMatRef.current && s.loadKind === 'lamp') {
      bulbMatRef.current.emissiveIntensity = Math.min(2.6, tel.absCurrentA * 6.5);
    }
    if (sparkMatRef.current && s.loadKind === 'short') {
      const activeShort = closed && tel.absCurrentA > 3;
      const flicker = 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * 42);
      sparkMatRef.current.emissiveIntensity = activeShort ? 3.2 * flicker : 0;
      sparkMatRef.current.opacity = activeShort ? 0.85 * flicker : 0;
    }
  });

  return (
    <group>
      {/* Knife Switch */}
      <group
        position={[1.75, 0.14, -0.58]}
        onClick={(e) => {
          e.stopPropagation();
          const cur = useLithiumBatteryStore.getState().mode;
          setMode(cur === 'discharge' ? 'idle' : 'discharge');
        }}
      >
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.96, 0.12, 0.42]} />
          <meshStandardMaterial color="#334155" roughness={0.5} />
        </mesh>
        {/* Brass contacts */}
        <mesh position={[-0.3, 0.12, 0]}>
          <boxGeometry args={[0.08, 0.16, 0.1]} />
          <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0.3, 0.12, 0]}>
          <boxGeometry args={[0.08, 0.16, 0.1]} />
          <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* Animated blade */}
        <group ref={leverRef} position={[-0.3, 0.16, 0]}>
          <mesh position={[0.32, 0, 0]} castShadow>
            <boxGeometry args={[0.66, 0.05, 0.05]} />
            <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0.7, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.045, 0.045, 0.18, 12]} />
            <meshStandardMaterial color="#dc2626" roughness={0.4} />
          </mesh>
        </group>
        {showLabels && (
          <Html position={[0, 0.56, 0]} center distanceFactor={8}>
            <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-slate-300 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
              Ndërprerësi
            </div>
          </Html>
        )}
      </group>

      {/* Wires connecting OUT+ -> switch -> load -> OUT- */}
      <mesh position={[1.15, 0.18, -0.53]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 0.72, 10]} />
        <meshStandardMaterial color="#dc2626" roughness={0.4} />
      </mesh>
      <mesh position={[2.22, 0.18, -0.08]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 1.0, 10]} />
        <meshStandardMaterial color="#dc2626" roughness={0.4} />
      </mesh>
      <mesh position={[1.55, 0.18, 0.43]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.025, 0.025, 1.48, 10]} />
        <meshStandardMaterial color="#0f172a" roughness={0.45} />
      </mesh>

      {/* Load Base */}
      <group position={[2.35, 0.14, 0.45]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.88, 0.14, 0.78]} />
          <meshStandardMaterial color="#1e293b" roughness={0.48} metalness={0.28} />
        </mesh>

        {loadKind === 'lamp' && (
          <group position={[0, 0.12, 0]}>
            <mesh position={[0, 0.08, 0]}>
              <cylinderGeometry args={[0.18, 0.2, 0.16, 20]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.24} />
            </mesh>
            <mesh position={[0, 0.34, 0]}>
              <sphereGeometry args={[0.24, 24, 20]} />
              <meshStandardMaterial
                ref={bulbMatRef}
                color="#fef08a"
                emissive="#facc15"
                emissiveIntensity={0}
                roughness={0.18}
              />
            </mesh>
          </group>
        )}

        {loadKind === 'motor' && (
          <group position={[0, 0.34, 0]}>
            <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.24, 0.46, 24]} />
              <meshStandardMaterial color="#64748b" metalness={0.78} roughness={0.28} />
            </mesh>
            <group ref={fanRef} position={[0, 0, 0.28]}>
              {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a, i) => (
                <mesh key={i} rotation={[0, 0, a]} position={[0, 0, 0]}>
                  <boxGeometry args={[0.09, 0.54, 0.03]} />
                  <meshStandardMaterial color="#38bdf8" roughness={0.35} />
                </mesh>
              ))}
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.08, 14]} />
                <meshStandardMaterial color="#0f172a" />
              </mesh>
            </group>
          </group>
        )}

        {loadKind === 'short' && (
          <group position={[0, 0.2, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.64, 0.08, 0.14]} />
              <meshStandardMaterial color="#b45309" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.08, 0]}>
              <sphereGeometry args={[0.24, 16, 16]} />
              <meshStandardMaterial
                ref={sparkMatRef}
                color="#fdba74"
                emissive="#f97316"
                emissiveIntensity={0}
                transparent
                opacity={0}
              />
            </mesh>
          </group>
        )}

        {showLabels && (
          <Html position={[0, 0.78, 0]} center distanceFactor={8}>
            <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-amber-300 bg-white/95 px-2 py-0.5 text-[10px] font-bold text-slate-800 shadow-xs">
              {loadKind === 'lamp'
                ? 'Llamba (12 Ω)'
                : loadKind === 'motor'
                  ? 'Motori (3,5 Ω)'
                  : 'Lidhje e shkurtër'}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

/** Sloped Digital Telemetry Console */
function TelemetryConsole() {
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 200;
    return c;
  }, []);
  const tex = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [canvas]);
  const lastDraw = useRef(0);

  useEffect(() => () => tex.dispose(), [tex]);

  useFrame((state) => {
    if (state.clock.elapsedTime - lastDraw.current < 0.09) return;
    lastDraw.current = state.clock.elapsedTime;
    const s = useLithiumBatteryStore.getState();
    const tel = computeBatteryTelemetry(
      s.mode,
      s.chargeMa,
      s.loadKind,
      s.protectionEnabled,
      s
    );
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, 0, 512, 200);
    ctx.strokeStyle =
      tel.phase === 'thermal_warning' || tel.phase === 'ocp_trip'
        ? '#ef4444'
        : tel.ledBlueOn
          ? '#3b82f6'
          : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.strokeRect(6, 6, 500, 188);

    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`TELEMETRIA · koha ×${s.timeScale} · ${formatSimDuration(s.simHours)}`, 18, 32);

    ctx.fillStyle = '#c4b5fd';
    ctx.font = 'bold 34px monospace';
    ctx.fillText(`U=${tel.terminalV.toFixed(2)}V`, 20, 86);

    ctx.fillStyle = '#fdba74';
    ctx.fillText(`I=${tel.absCurrentA.toFixed(2)}A`, 272, 86);

    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(`SoC: ${(s.soc * 100).toFixed(0)}%`, 20, 134);

    ctx.fillStyle = s.tempC > 65 ? '#f87171' : '#e2e8f0';
    ctx.fillText(`T: ${s.tempC.toFixed(1)}°C`, 200, 134);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(tel.statusLabel.toUpperCase(), 20, 174);

    tex.needsUpdate = true;
  });

  return (
    <group position={[0.1, 0.92, -1.72]} rotation={[-0.22, 0, 0]}>
      <mesh castShadow>
        <boxGeometry args={[3.2, 1.24, 0.2]} />
        <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0.105]}>
        <planeGeometry args={[2.98, 1.12]} />
        <meshBasicMaterial map={tex} />
      </mesh>
    </group>
  );
}

export function LithiumBatteryScene() {
  return (
    <div className="h-full w-full bg-[#e8edf5]">
      <Canvas shadows camera={{ position: [0.15, 3.65, 5.75], fov: 38 }}>
        <color attach="background" args={['#e8edf5']} />
        <ambientLight intensity={0.65} />
        <directionalLight
          position={[4.5, 8.0, 5.5]}
          intensity={1.32}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        <directionalLight position={[-4, 4, -2]} intensity={0.45} color="#dbeafe" />

        <BatterySimTicker />
        <LabBench />
        <UsbAdapter />
        <Tp4056Pcb />
        <LithiumCell18650 />
        <LoadAssembly />
        <TelemetryConsole />

        <ContactShadows
          position={[0, 0.01, 0.1]}
          opacity={0.3}
          scale={9.5}
          blur={1.8}
          far={3}
        />
        <CameraController />
      </Canvas>
    </div>
  );
}
