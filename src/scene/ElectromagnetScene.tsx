import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useElectromagnetStore, type EmCameraPreset } from '../store/useElectromagnetStore';
import {
  computeElectromagnet,
  getCoreById,
  MAX_TRAY_CLIPS,
} from '../physics/electromagnet';
import {
  BananaTerminal,
  BenchPowerSupply3D,
  DetailedCompass3D,
  DigitalTeslameter3D,
  SlopedBenchAmmeter3D,
} from './RealisticLabInstruments';
import { createLabWallTexture, createOakBenchTextureSet } from './labTextures';

const COIL_X = -0.52;
const COIL_CENTER_Y = 1.58;
const CORE_BOTTOM_Y = 0.88;
const TRAY_REST_Y = 0.075;

const EM_CAMERA_PRESETS: Record<
  EmCameraPreset,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  overview: { position: [0.02, 2.95, 9.25], target: [0.02, 0.82, 0.08] },
  coil: { position: [-0.52, 1.48, 3.65], target: [-0.52, 0.92, 0.0] },
  compass: { position: [0.68, 1.65, 2.45], target: [0.42, 0.28, 0.42] },
  instruments: { position: [2.48, 1.55, 3.25], target: [2.45, 0.52, 0.1] },
  top: { position: [0.0, 8.4, 1.65], target: [0.0, 0.5, 0.05] },
};

function EmCameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraPreset = useElectromagnetStore((s) => s.cameraPreset);
  const cameraTrigger = useElectromagnetStore((s) => s.cameraTrigger);

  const animatingRef = useRef(false);
  const goalPos = useRef(new THREE.Vector3(...EM_CAMERA_PRESETS.overview.position));
  const goalTarget = useRef(new THREE.Vector3(...EM_CAMERA_PRESETS.overview.target));

  useEffect(() => {
    const preset = EM_CAMERA_PRESETS[cameraPreset];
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
      minDistance={1.9}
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

function Wire({
  points,
  color,
  radius = 0.022,
}: {
  points: [number, number, number][];
  color: string;
  radius?: number;
}) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 40, radius, 10, false);
  }, [points, radius]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial color={color} roughness={0.42} metalness={0.12} />
    </mesh>
  );
}

/** Die-cast laboratory Bosshead Cross-Clamp with two T-bar thumbscrews */
function BossheadClamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      {/* Die-cast aluminum block */}
      <mesh castShadow>
        <boxGeometry args={[0.13, 0.14, 0.13]} />
        <meshStandardMaterial color="#64748b" metalness={0.68} roughness={0.35} />
      </mesh>
      {/* Vertical rod thumbscrew (back) */}
      <group position={[0, 0, -0.09]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <cylinderGeometry args={[0.016, 0.016, 0.08, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, -0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.11, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
      </group>
      {/* Horizontal arm thumbscrew (top) */}
      <group position={[0.03, 0.1, 0]}>
        <mesh>
          <cylinderGeometry args={[0.016, 0.016, 0.08, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        <mesh position={[0, 0.04, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.012, 0.012, 0.11, 10]} />
          <meshStandardMaterial color="#0f172a" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

/** Realistic Multi-Layer Enameled Copper Winding + Animated Current Dots */
function HelicalCoilAndCurrent({ turns }: { turns: number }) {
  const currentMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const phaseRef = useRef(0);

  const visualLoops = Math.round(5 + (turns / 100) * 23);
  const coilHeight = 0.98;
  const coilRadius = 0.218;

  const { curve, tubeGeo } = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    const steps = visualLoops * 18;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * visualLoops * Math.PI * 2;
      const y = COIL_CENTER_Y - coilHeight / 2 + t * coilHeight;
      const x = COIL_X + Math.cos(angle) * coilRadius;
      const z = Math.sin(angle) * coilRadius;
      pts.push(new THREE.Vector3(x, y, z));
    }
    const c = new THREE.CatmullRomCurve3(pts);
    const wireThickness = turns > 60 ? 0.017 : 0.021;
    const g = new THREE.TubeGeometry(c, visualLoops * 16, wireThickness, 8, false);
    return { curve: c, tubeGeo: g };
  }, [visualLoops, turns]);

  useEffect(() => {
    return () => tubeGeo.dispose();
  }, [tubeGeo]);

  const PARTICLE_COUNT = 28;

  useFrame((_, rawDelta) => {
    const mesh = currentMeshRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05);
    const { currentA, polarity } = useElectromagnetStore.getState();

    if (currentA <= 0.01) {
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
      return;
    }

    const speed = (0.12 + (currentA / 5) * 0.42) * polarity;
    phaseRef.current = (phaseRef.current + dt * speed + 10) % 1;

    const pt = new THREE.Vector3();
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const u = (phaseRef.current + i / PARTICLE_COUNT) % 1;
      curve.getPointAt(u, pt);
      dummy.position.copy(pt);
      dummy.scale.setScalar(1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* Dense inner copper winding bed so the spool looks authentically multi-layered */}
      <mesh position={[COIL_X, COIL_CENTER_Y, 0]} castShadow>
        <cylinderGeometry args={[0.2, 0.2, coilHeight + 0.02, 32]} />
        <meshStandardMaterial color="#b45309" metalness={0.86} roughness={0.28} />
      </mesh>

      {/* Outer helical enameled copper turns */}
      <mesh geometry={tubeGeo} castShadow>
        <meshStandardMaterial color="#d97736" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Animated current carriers */}
      <instancedMesh
        ref={currentMeshRef}
        args={[undefined, undefined, PARTICLE_COUNT]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.031, 10, 10]} />
        <meshStandardMaterial
          color="#fde047"
          emissive="#facc15"
          emissiveIntensity={2.1}
          toneMapped={false}
        />
      </instancedMesh>
    </group>
  );
}

/** 3D Dipole Magnetic Field Loops + Animated Directional Flux Beads */
function MagneticFieldLines() {
  const groupRef = useRef<THREE.Group>(null);
  const beadsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const fluxPhase = useRef(0);

  const angles = useMemo(
    () => [0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI, (4 * Math.PI) / 3, (5 * Math.PI) / 3],
    []
  );

  const { loops, geometries } = useMemo(() => {
    const builtLoops: THREE.CatmullRomCurve3[] = [];
    const builtGeos: THREE.TubeGeometry[] = [];

    for (const az of angles) {
      for (const scaleR of [0.52, 0.92]) {
        const pts: THREE.Vector3[] = [];
        const samples = 32;
        for (let i = 0; i <= samples; i++) {
          const phi = (i / samples) * Math.PI;
          const localR = 0.15 + scaleR * Math.sin(phi);
          const y = COIL_CENTER_Y - Math.cos(phi) * (0.66 + scaleR * 0.08);
          const x = COIL_X + Math.cos(az) * localR;
          const z = Math.sin(az) * localR;
          pts.push(new THREE.Vector3(x, y, z));
        }
        const curve = new THREE.CatmullRomCurve3(pts, false);
        builtLoops.push(curve);
        builtGeos.push(new THREE.TubeGeometry(curve, 36, 0.01, 6, false));
      }
    }
    return { loops: builtLoops, geometries: builtGeos };
  }, [angles]);

  useEffect(() => {
    return () => {
      geometries.forEach((g) => g.dispose());
    };
  }, [geometries]);

  const BEADS_PER_LOOP = 2;
  const TOTAL_BEADS = loops.length * BEADS_PER_LOOP;

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const { coreId, turns, currentA, polarity, showFieldLines } = useElectromagnetStore.getState();
    const em = computeElectromagnet(coreId, turns, currentA, polarity);

    const visible = showFieldLines && em.magneticFieldMt > 0.01;
    const norm = Math.min(1, em.magneticFieldMt / 24);
    const sXZ = 0.82 + norm * 0.36;
    const sY = 0.92 + norm * 0.16;

    if (groupRef.current) {
      groupRef.current.visible = visible;
      groupRef.current.position.set(COIL_X, COIL_CENTER_Y, 0);
      groupRef.current.scale.set(sXZ, sY, sXZ);
    }

    const bMesh = beadsRef.current;
    if (!bMesh) return;
    if (!visible) {
      for (let i = 0; i < TOTAL_BEADS; i++) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.0001);
        dummy.updateMatrix();
        bMesh.setMatrixAt(i, dummy.matrix);
      }
      bMesh.instanceMatrix.needsUpdate = true;
      return;
    }

    const dir = polarity === 1 ? 1 : -1;
    const speed = (0.18 + Math.min(1, em.magneticFieldMt / 20) * 0.35) * dir;
    fluxPhase.current = (fluxPhase.current + dt * speed + 10) % 1;

    const pt = new THREE.Vector3();
    let idx = 0;
    for (let l = 0; l < loops.length; l++) {
      for (let b = 0; b < BEADS_PER_LOOP; b++) {
        const u = (fluxPhase.current + b / BEADS_PER_LOOP + l * 0.07) % 1;
        loops[l].getPointAt(u, pt);
        dummy.position.set(
          COIL_X + (pt.x - COIL_X) * sXZ,
          COIL_CENTER_Y + (pt.y - COIL_CENTER_Y) * sY,
          pt.z * sXZ
        );
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bMesh.setMatrixAt(idx++, dummy.matrix);
      }
    }
    bMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <group ref={groupRef}>
        <group position={[-COIL_X, -COIL_CENTER_Y, 0]}>
          {geometries.map((geo, i) => (
            <mesh key={i} geometry={geo}>
              <meshBasicMaterial color="#38bdf8" transparent opacity={0.28} depthWrite={false} />
            </mesh>
          ))}
        </group>
      </group>

      <instancedMesh
        ref={beadsRef}
        args={[undefined, undefined, TOTAL_BEADS]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.026, 10, 10]} />
        <meshBasicMaterial color="#0284c7" />
      </instancedMesh>
    </>
  );
}

/** 32 Authentic Bent-Wire "Gem" Steel Paperclips */
function PaperclipCluster() {
  const clipsMeshRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Build authentic double-loop bent-wire Gem paperclip geometry aligned along Y
  const gemClipGeo = useMemo(() => {
    const pts = [
      new THREE.Vector3(-0.014, -0.025, 0),
      new THREE.Vector3(-0.014, 0.055, 0),
      new THREE.Vector3(-0.008, 0.072, 0),
      new THREE.Vector3(0.012, 0.072, 0),
      new THREE.Vector3(0.022, 0.055, 0),
      new THREE.Vector3(0.022, -0.055, 0),
      new THREE.Vector3(0.01, -0.074, 0),
      new THREE.Vector3(-0.014, -0.074, 0),
      new THREE.Vector3(-0.025, -0.055, 0),
      new THREE.Vector3(-0.025, 0.036, 0),
      new THREE.Vector3(-0.014, 0.05, 0),
      new THREE.Vector3(0.006, 0.05, 0),
      new THREE.Vector3(0.009, -0.038, 0),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false);
    return new THREE.TubeGeometry(curve, 40, 0.0048, 6, false);
  }, []);

  useEffect(() => () => gemClipGeo.dispose(), [gemClipGeo]);

  const clipConfigs = useMemo(() => {
    return Array.from({ length: MAX_TRAY_CLIPS }, (_, i) => {
      const angle = i * 2.39996;
      const trayR = 0.06 + Math.sqrt(i / MAX_TRAY_CLIPS) * 0.36;
      const restX = COIL_X + Math.cos(angle) * trayR;
      const restZ = Math.sin(angle) * trayR;
      const restRotY = (i * 1.7) % (Math.PI * 2);

      const tier = Math.floor(i / 6);
      const tierAngle = ((i % 6) / 6) * Math.PI * 2 + tier * 0.5;
      const hangR = 0.032 + (i % 3) * 0.034;
      const hangX = COIL_X + Math.cos(tierAngle) * hangR;
      const hangZ = Math.sin(tierAngle) * hangR;
      const hangY = CORE_BOTTOM_Y - 0.055 - tier * 0.088 - (i % 2) * 0.022;

      return { restX, restZ, restRotY, hangX, hangZ, hangY };
    });
  }, []);

  const simState = useRef(
    clipConfigs.map((c) => ({
      x: c.restX,
      y: TRAY_REST_Y,
      z: c.restZ,
      vy: 0,
      tilt: 0,
    }))
  );

  const clockRef = useRef(0);

  useFrame((_, rawDelta) => {
    const mesh = clipsMeshRef.current;
    if (!mesh) return;
    const dt = Math.min(rawDelta, 0.05);
    clockRef.current += dt;

    const { coreId, turns, currentA, polarity } = useElectromagnetStore.getState();
    const em = computeElectromagnet(coreId, turns, currentA, polarity);
    const liftedCount = em.clipsLifted;

    for (let i = 0; i < MAX_TRAY_CLIPS; i++) {
      const cfg = clipConfigs[i];
      const st = simState.current[i];
      const isLifted = i < liftedCount;

      if (isLifted) {
        const pull = 1 - Math.exp(-dt * (7.5 - (i % 4) * 0.6));
        const swayX = Math.sin(clockRef.current * 2.6 + i) * 0.007;
        const swayZ = Math.cos(clockRef.current * 2.2 + i * 1.3) * 0.007;
        st.x += (cfg.hangX + swayX - st.x) * pull;
        st.z += (cfg.hangZ + swayZ - st.z) * pull;
        st.y += (cfg.hangY - st.y) * pull;
        st.vy = 0;
        st.tilt += (1 - st.tilt) * pull;
      } else {
        if (st.y > TRAY_REST_Y + 0.002 || Math.abs(st.vy) > 0.01) {
          st.vy -= 9.8 * dt;
          st.y += st.vy * dt;
          if (st.y <= TRAY_REST_Y) {
            st.y = TRAY_REST_Y;
            st.vy = Math.abs(st.vy) > 0.35 ? -st.vy * 0.25 : 0;
          }
        } else {
          st.y = TRAY_REST_Y;
          st.vy = 0;
        }
        const relax = 1 - Math.exp(-dt * 6);
        st.x += (cfg.restX - st.x) * relax;
        st.z += (cfg.restZ - st.z) * relax;
        st.tilt += (0 - st.tilt) * relax;
      }

      dummy.position.set(st.x, st.y, st.z);
      // When tilt=0 (resting in Petri dish), lie flat in XZ plane; when tilt=1, hang vertically along Y
      dummy.rotation.set(
        (1 - st.tilt) * (Math.PI / 2),
        cfg.restRotY,
        (1 - st.tilt) * 0.1
      );
      dummy.scale.setScalar(1.22);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={clipsMeshRef}
      args={[gemClipGeo, undefined, MAX_TRAY_CLIPS]}
      frustumCulled={false}
      castShadow
    >
      <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
    </instancedMesh>
  );
}

function ElectromagnetApparatus() {
  const coreId = useElectromagnetStore((s) => s.coreId);
  const turns = useElectromagnetStore((s) => s.turns);
  const currentA = useElectromagnetStore((s) => s.currentA);
  const polarity = useElectromagnetStore((s) => s.polarity);
  const showLabels = useElectromagnetStore((s) => s.showLabels);

  const core = getCoreById(coreId);
  const em = computeElectromagnet(coreId, turns, currentA, polarity);

  const bottomIsNorth = em.northPoleSide === 'bottom';
  const topIsNorth = em.northPoleSide === 'top';

  const oakBenchTex = useMemo(() => createOakBenchTextureSet({ repeat: [2.6, 1.0], seed: 42 }), []);
  const wallTex = useMemo(() => createLabWallTexture({ repeat: [2.0, 1] }), []);
  useEffect(() => {
    return () => {
      oakBenchTex.dispose();
      wallTex.dispose();
    };
  }, [oakBenchTex, wallTex]);

  return (
    <group>
      {/* Realistic Wooden Lab Bench with Dark Steel Frame */}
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
        {/* Front protective dark-PVC table edge trim */}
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

      {/* 1. Realistic Benchtop DC Power Supply (Left) */}
      <BenchPowerSupply3D
        position={[-3.05, 0, 0.04]}
        voltageV={em.supplyVoltageV}
        currentA={currentA}
        polarity={polarity}
      >
        <Label3D position={[0, 1.38, 0.1]} text="Burimi i rrymës DC" visible={showLabels} />
      </BenchPowerSupply3D>

      {/* 2. Cast-Iron Retort Stand, Bossheads, Clamped Hall Probe & Solenoid (Center) */}
      <group>
        {/* Heavy stepped cast-iron retort stand base */}
        <group position={[-1.42, 0, -0.36]}>
          <mesh position={[0, 0.035, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.07, 0.68]} />
            <meshStandardMaterial color="#27364b" metalness={0.55} roughness={0.48} />
          </mesh>
          <mesh position={[0, 0.08, -0.18]} castShadow>
            <cylinderGeometry args={[0.09, 0.11, 0.08, 20]} />
            <meshStandardMaterial color="#27364b" metalness={0.6} roughness={0.45} />
          </mesh>
          {/* Hex locknut */}
          <mesh position={[0, 0.13, -0.18]}>
            <cylinderGeometry args={[0.06, 0.06, 0.035, 6]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Brushed stainless vertical stand rod */}
          <mesh position={[0, 1.34, -0.18]} castShadow>
            <cylinderGeometry args={[0.034, 0.034, 2.52, 20]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.18} />
          </mesh>
        </group>

        {/* Upper Bosshead Cross-Clamp + Horizontal Solenoid Clamp Arm */}
        <BossheadClamp position={[-1.42, 2.02, -0.54]} />
        <mesh position={[-0.96, 2.02, -0.27]} rotation={[0.53, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.024, 0.024, 1.06, 14]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.2} />
        </mesh>
        {/* Rubber-lined C-ring clamp gripping solenoid upper body */}
        <mesh position={[COIL_X, 2.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.215, 0.026, 12, 28]} />
          <meshStandardMaterial color="#334155" metalness={0.55} roughness={0.45} />
        </mesh>

        {/* Lower Bosshead + Clamped Hall-Effect Sensor Probe Wand */}
        <BossheadClamp position={[-1.42, 0.92, -0.54]} />
        <mesh position={[-0.86, 0.92, -0.3]} rotation={[0.42, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.018, 0.018, 1.22, 12]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* Anodized Black Hall-Effect Probe Handle + Flat Epoxy Sensor Blade */}
        <group position={[COIL_X + 0.34, CORE_BOTTOM_Y + 0.01, -0.04]} rotation={[0, 0, 0.05]}>
          {/* Probe cylindrical handle */}
          <mesh position={[0.16, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.036, 0.036, 0.3, 18]} />
            <meshStandardMaterial color="#0f172a" roughness={0.42} metalness={0.3} />
          </mesh>
          {/* Knurled silver collar */}
          <mesh position={[0.0, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.039, 0.039, 0.04, 18]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
          </mesh>
          {/* Thin flat transverse Hall sensor blade reaching right next to the core pole */}
          <mesh position={[-0.1, 0, 0]}>
            <boxGeometry args={[0.18, 0.014, 0.046]} />
            <meshStandardMaterial color="#1e293b" roughness={0.35} />
          </mesh>
          {/* Tiny white active Hall IC dot */}
          <mesh position={[-0.16, 0.009, 0]}>
            <boxGeometry args={[0.024, 0.004, 0.024]} />
            <meshBasicMaterial color="#f8fafc" />
          </mesh>
        </group>

        {/* Molded Phenolic Solenoid Spool Flanges & 4mm Binding Posts */}
        <mesh position={[COIL_X, COIL_CENTER_Y + 0.52, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.048, 32]} />
          <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.15} />
        </mesh>
        <mesh position={[COIL_X, COIL_CENTER_Y - 0.52, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.048, 32]} />
          <meshStandardMaterial color="#1e293b" roughness={0.42} metalness={0.15} />
        </mesh>

        {/* Coil Terminal Posts mounted on top spool flange */}
        <BananaTerminal
          position={[COIL_X - 0.22, COIL_CENTER_Y + 0.54, 0.08]}
          rotation={[0, 0, 0]}
          socketColor="#dc2626"
          plugColor="#dc2626"
        />
        <BananaTerminal
          position={[COIL_X + 0.22, COIL_CENTER_Y + 0.54, -0.06]}
          rotation={[0, 0, 0]}
          socketColor="#0f172a"
          plugColor="#1e293b"
        />

        {/* Swappable Machined Core Rod + Knurled Brass Pull-Knob */}
        <mesh position={[COIL_X, COIL_CENTER_Y, 0]} castShadow>
          <cylinderGeometry args={[0.158, 0.158, 1.42, 32]} />
          {core.isHollow ? (
            <meshPhysicalMaterial
              color="#e2e8f0"
              transparent
              opacity={0.28}
              roughness={0.12}
              clearcoat={1}
              depthWrite={false}
            />
          ) : (
            <meshStandardMaterial
              color={core.color}
              metalness={core.metalness}
              roughness={core.roughness}
            />
          )}
        </mesh>

        {/* Top Knurled Brass Pull-Handle when a solid core rod is inserted */}
        {!core.isHollow && (
          <group position={[COIL_X, COIL_CENTER_Y + 0.76, 0]}>
            <mesh castShadow>
              <cylinderGeometry args={[0.055, 0.055, 0.09, 18]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.25} />
            </mesh>
            <mesh position={[0, 0.075, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.095, 0.09, 24]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
            </mesh>
          </group>
        )}

        {/* Glowing North / South Pole Indicator Bands */}
        {em.northPoleSide !== 'none' && (
          <>
            <mesh position={[COIL_X, CORE_BOTTOM_Y + 0.025, 0]}>
              <cylinderGeometry args={[0.163, 0.163, 0.052, 28]} />
              <meshStandardMaterial
                color={bottomIsNorth ? '#ef4444' : '#3b82f6'}
                emissive={bottomIsNorth ? '#ef4444' : '#3b82f6'}
                emissiveIntensity={0.8}
              />
            </mesh>
            <mesh position={[COIL_X, COIL_CENTER_Y + 0.68, 0]}>
              <cylinderGeometry args={[0.163, 0.163, 0.052, 28]} />
              <meshStandardMaterial
                color={topIsNorth ? '#ef4444' : '#3b82f6'}
                emissive={topIsNorth ? '#ef4444' : '#3b82f6'}
                emissiveIntensity={0.8}
              />
            </mesh>
          </>
        )}

        <HelicalCoilAndCurrent turns={turns} />
        <MagneticFieldLines />

        <Label3D
          position={[COIL_X, 2.66, 0]}
          text={`Bobina (${turns} spira · ${core.shortLabel})`}
          visible={showLabels}
        />
      </group>

      {/* 3. Glass & Stainless Laboratory Petri Dish + 32 Gem Paperclips */}
      <group position={[COIL_X, 0.02, 0]}>
        {/* Brushed stainless bottom plate */}
        <mesh receiveShadow>
          <cylinderGeometry args={[0.5, 0.52, 0.03, 36]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.65} roughness={0.3} />
        </mesh>
        {/* Translucent glass Petri dish wall */}
        <mesh position={[0, 0.055, 0]}>
          <cylinderGeometry args={[0.52, 0.52, 0.09, 36, 1, true]} />
          <meshPhysicalMaterial
            color="#e0f2fe"
            transparent
            opacity={0.36}
            roughness={0.08}
            clearcoat={1}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
        <Label3D
          position={[-0.78, 0.24, 0.45]}
          text={`Kapëse: ${em.clipsLifted} të ngritura`}
          visible={showLabels}
        />
      </group>
      <PaperclipCluster />

      {/* 4. Spun-Brass Magnetic Pocket Compass */}
      <DetailedCompass3D
        position={[0.55, 0, 0.56]}
        coilX={COIL_X}
        fieldMt={em.magneticFieldMt}
        polarity={polarity}
      >
        <Label3D position={[0, 0.44, 0]} text="Busulla (N / S)" visible={showLabels} />
      </DetailedCompass3D>

      {/* 5. Sloped-Front Moving-Coil & Digital Classroom Ammeter */}
      <SlopedBenchAmmeter3D position={[1.82, 0, 0.2]} currentA={currentA}>
        <Label3D position={[0, 0.98, -0.05]} text="Ampermetri (0–5 A)" visible={showLabels} />
      </SlopedBenchAmmeter3D>

      {/* 6. Tilted Benchtop Digital Teslameter (Gaussmeter) */}
      <DigitalTeslameter3D
        position={[3.14, 0, 0.04]}
        fieldMt={em.magneticFieldMt}
        polarity={polarity}
      >
        <Label3D position={[0, 1.24, 0]} text="Teslametri (Hall)" visible={showLabels} />
      </DigitalTeslameter3D>

      {/* 7. Realistic Flexible Lab Leads Connecting Every Banana Plug & BNC */}
      {/* Lead 1 (Red): Power Supply (+) -> Top Solenoid Left Terminal */}
      <Wire
        color="#dc2626"
        points={[
          [-2.97, 0.24, 0.74],
          [-2.6, 0.08, 0.84],
          [-1.8, 0.14, 0.55],
          [-1.12, 1.48, 0.28],
          [COIL_X - 0.22, COIL_CENTER_Y + 0.68, 0.08],
        ]}
      />
      {/* Lead 2 (Black): Top Solenoid Right Terminal -> Ammeter 5A Red Jack */}
      <Wire
        color="#1e293b"
        points={[
          [COIL_X + 0.22, COIL_CENTER_Y + 0.68, -0.06],
          [0.35, 1.45, -0.28],
          [1.22, 0.35, 0.12],
          [2.14, 0.2, 0.8],
        ]}
      />
      {/* Lead 3 (Black): Ammeter COM Jack -> Power Supply (−) */}
      <Wire
        color="#1e293b"
        points={[
          [1.5, 0.2, 0.8],
          [1.2, 0.06, 0.96],
          [-0.6, 0.05, 0.96],
          [-2.35, 0.08, 0.84],
          [-2.57, 0.24, 0.74],
        ]}
      />
      {/* Shielded Coaxial Cable (Blue): Clamped Hall Probe -> Top BNC of Teslameter */}
      <Wire
        color="#0284c7"
        radius={0.016}
        points={[
          [COIL_X + 0.65, CORE_BOTTOM_Y + 0.01, -0.04],
          [1.05, 0.88, -0.32],
          [2.35, 1.02, -0.35],
          [2.92, 1.15, -0.2],
        ]}
      />
    </group>
  );
}

export function ElectromagnetScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: EM_CAMERA_PRESETS.overview.position, fov: 39, near: 0.1, far: 60 }}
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

      <ElectromagnetApparatus />
      <EmCameraRig />
    </Canvas>
  );
}
