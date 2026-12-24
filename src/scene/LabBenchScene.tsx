import { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useLabStore, type CameraPreset } from '../store/useLabStore';
import { computePhotoelectric, formatDecimalSq, getMaterialById } from '../physics/photoelectric';
import { DigitalDisplay } from './DigitalDisplay';
import { ParticleStreams } from './ParticleStreams';
import { BananaTerminal, RotaryKnob } from './RealisticLabInstruments';
import { createLabWallTexture, createOakBenchTextureSet } from './labTextures';

const CAMERA_PRESETS: Record<
  CameraPreset,
  { position: [number, number, number]; target: [number, number, number] }
> = {
  overview: { position: [-0.25, 2.8, 9.0], target: [-0.15, 0.72, 0.0] },
  tube: { position: [-0.1, 1.35, 3.85], target: [-0.05, 0.78, 0.0] },
  instruments: { position: [2.35, 1.85, 4.2], target: [2.4, 0.8, 0.0] },
  top: { position: [-0.2, 8.2, 1.6], target: [-0.2, 0.4, 0.0] },
};

function CameraRig() {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const cameraPreset = useLabStore((s) => s.cameraPreset);
  const cameraTrigger = useLabStore((s) => s.cameraTrigger);

  const animatingRef = useRef(false);
  const goalPos = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.position));
  const goalTarget = useRef(new THREE.Vector3(...CAMERA_PRESETS.overview.target));

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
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
      minDistance={2.2}
      maxDistance={12}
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
    <Html position={position} center distanceFactor={8.5} zIndexRange={[10, 0]}>
      <div className="pointer-events-none select-none whitespace-nowrap rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-sm backdrop-blur-sm">
        {text}
      </div>
    </Html>
  );
}

function Wire({
  points,
  color,
  radius = 0.024,
}: {
  points: [number, number, number][];
  color: string;
  radius?: number;
}) {
  const geometry = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, 36, radius, 10, false);
  }, [points, radius]);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  return (
    <mesh geometry={geometry} castShadow>
      <meshStandardMaterial color={color} roughness={0.45} metalness={0.15} />
    </mesh>
  );
}

function Apparatus() {
  const materialId = useLabStore((s) => s.materialId);
  const wavelengthNm = useLabStore((s) => s.wavelengthNm);
  const intensityPct = useLabStore((s) => s.intensityPct);
  const anodeVoltageV = useLabStore((s) => s.anodeVoltageV);
  const showLabels = useLabStore((s) => s.showLabels);

  const mat = getMaterialById(materialId);
  const phys = computePhotoelectric(materialId, wavelengthNm, intensityPct, anodeVoltageV);

  const beamOpacity = (intensityPct / 100) * 0.26;
  const voltageDisplay = `${formatDecimalSq(anodeVoltageV, 2)} V`;
  const currentDisplay = `${formatDecimalSq(phys.photocurrentNa, 2)} nA`;

  const waveKnobAngle = -2.0 + ((wavelengthNm - 150) / 600) * 4.0;
  const intensityKnobAngle = -2.0 + (intensityPct / 100) * 4.0;
  const voltageKnobAngle = ((anodeVoltageV + 5) / 10) * 4.0 - 2.0;

  const oakBenchTex = useMemo(() => createOakBenchTextureSet({ repeat: [2.5, 1.0], seed: 42 }), []);
  const wallTex = useMemo(() => createLabWallTexture({ repeat: [2.0, 1] }), []);
  useEffect(() => {
    return () => {
      oakBenchTex.dispose();
      wallTex.dispose();
    };
  }, [oakBenchTex, wallTex]);

  return (
    <group>
      {/* Wooden Lab Bench */}
      <group position={[0, -0.1, 0]}>
        <mesh position={[0, 0, 0]} receiveShadow castShadow>
          <boxGeometry args={[8.8, 0.2, 3.4]} />
          <meshStandardMaterial
            map={oakBenchTex.map}
            bumpMap={oakBenchTex.bumpMap}
            bumpScale={0.012}
            roughnessMap={oakBenchTex.roughnessMap}
            roughness={0.82}
            metalness={0.04}
          />
        </mesh>
        <mesh position={[0, 0, 1.705]}>
          <boxGeometry args={[8.82, 0.205, 0.025]} />
          <meshStandardMaterial color="#4a4035" roughness={0.6} />
        </mesh>
        {[
          [-3.9, -1.35, -1.25],
          [3.9, -1.35, -1.25],
          [-3.9, -1.35, 1.25],
          [3.9, -1.35, 1.25],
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

      {/* Optical Bench Rail under Lamp & Vacuum Tube */}
      <mesh position={[-1.45, 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[5.4, 0.06, 0.42]} />
        <meshStandardMaterial color="#475569" metalness={0.65} roughness={0.35} />
      </mesh>

      {/* 1. Realistic Monochromator Lamp Housing (Left) */}
      <group position={[-3.05, 0.72, 0]}>
        {/* Main dark anodized optical housing */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.34, 1.32, 1.16]} />
          <meshStandardMaterial color="#273043" roughness={0.48} metalness={0.38} />
        </mesh>
        {/* Brushed aluminum front bezel */}
        <mesh position={[0, 0, 0.585]}>
          <boxGeometry args={[1.28, 1.24, 0.03]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.38} metalness={0.35} />
        </mesh>
        {/* Top heat-sink fins */}
        {[-0.44, -0.26, -0.08, 0.1, 0.28, 0.46].map((x, idx) => (
          <mesh key={idx} position={[x, 0.68, 0]}>
            <boxGeometry args={[0.06, 0.05, 0.88]} />
            <meshStandardMaterial color="#0f172a" roughness={0.7} metalness={0.3} />
          </mesh>
        ))}
        {/* Stepped Optical Collimator Barrel + Focus Ring */}
        <mesh position={[0.78, 0.08, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.26, 0.3, 0.26, 28]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.55} />
        </mesh>
        <mesh position={[0.92, 0.08, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.23, 0.23, 0.1, 28]} />
          <meshStandardMaterial color="#64748b" roughness={0.35} metalness={0.75} />
        </mesh>
        {/* Glowing Monochromator Exit Aperture Lens */}
        <mesh position={[0.975, 0.08, 0]} rotation={[0, Math.PI / 2, 0]}>
          <circleGeometry args={[0.19, 28]} />
          <meshStandardMaterial
            color={phys.wavelengthColor}
            emissive={phys.wavelengthColor}
            emissiveIntensity={intensityPct > 0 ? 1.5 + (intensityPct / 100) * 1.5 : 0.05}
            toneMapped={false}
          />
        </mesh>

        {/* Front LCD Screen */}
        <DigitalDisplay
          position={[-0.14, 0.24, 0.605]}
          width={0.82}
          height={0.44}
          mainText={`${wavelengthNm} nm`}
          subText={`I  ${intensityPct} %`}
        />
        {/* Wavelength Grating Dial & Intensity Knob */}
        <RotaryKnob position={[0.44, 0.34, 0.6]} angleRad={waveKnobAngle} radius={0.075} />
        <RotaryKnob position={[0.44, 0.06, 0.6]} angleRad={intensityKnobAngle} radius={0.075} />

        {/* Illuminated Lamp Power Switch */}
        <mesh position={[-0.44, -0.34, 0.605]}>
          <boxGeometry args={[0.13, 0.16, 0.03]} />
          <meshStandardMaterial
            color="#ef4444"
            emissive="#dc2626"
            emissiveIntensity={intensityPct > 0 ? 0.9 : 0.08}
          />
        </mesh>

        <Label3D position={[0, 1.02, 0]} text="Llamba me monokromator" visible={showLabels} />
      </group>

      {/* Light Beam from Lamp to Cathode */}
      {intensityPct > 0 && (
        <mesh position={[-0.72, 0.78, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.21, 0.17, 2.9, 24, 1, true]} />
          <meshBasicMaterial
            color={phys.wavelengthColor}
            transparent
            opacity={beamOpacity}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* 2. Glass Vacuum Phototube on Optical Saddle Mounts (Center) */}
      <group position={[-0.1, 0.78, 0]}>
        {/* Left & Right Optical Rail Saddle Riders */}
        {[-0.95, 0.95].map((rx, idx) => (
          <group key={idx} position={[rx, -0.62, 0]}>
            <mesh castShadow receiveShadow>
              <boxGeometry args={[0.34, 0.28, 0.52]} />
              <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.45} />
            </mesh>
            {/* Brass locking thumbscrew */}
            <mesh position={[0, -0.04, 0.29]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.04, 0.04, 0.06, 16]} />
              <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
            </mesh>
          </group>
        ))}

        {/* Bakelite End Caps with Chrome Trim Rings */}
        <mesh position={[-1.22, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.52, 0.52, 0.16, 36]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.35} />
        </mesh>
        <mesh position={[-1.13, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.5, 0.02, 12, 36]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
        <mesh position={[-1.305, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <circleGeometry args={[0.32, 24]} />
          <meshPhysicalMaterial
            color="#dbeafe"
            transparent
            opacity={0.35}
            roughness={0.1}
            metalness={0.1}
          />
        </mesh>

        <mesh position={[1.22, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.52, 0.52, 0.16, 36]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.35} />
        </mesh>
        <mesh position={[1.13, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[0.5, 0.02, 12, 36]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.2} />
        </mesh>
        {/* Cathode 4mm Banana Terminal on Right Cap */}
        <BananaTerminal
          position={[1.3, 0, 0]}
          rotation={[0, 0, -Math.PI / 2]}
          socketColor="#0f172a"
          plugColor="#1e293b"
        />

        {/* Borosilicate Glass Cylinder */}
        <mesh rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.48, 0.48, 2.34, 36, 1, true]} />
          <meshPhysicalMaterial
            color="#eef6ff"
            transparent
            opacity={0.24}
            roughness={0.06}
            metalness={0.05}
            clearcoat={1}
            clearcoatRoughness={0.04}
            side={THREE.DoubleSide}
            depthWrite={false}
          />
        </mesh>

        {/* Anode Collector Ring */}
        <group position={[-0.72, 0, 0]}>
          <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
            <torusGeometry args={[0.24, 0.032, 16, 32]} />
            <meshStandardMaterial color="#eab308" metalness={0.88} roughness={0.2} />
          </mesh>
          <mesh position={[0, -0.36, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.28, 12]} />
            <meshStandardMaterial color="#ca8a04" metalness={0.85} roughness={0.25} />
          </mesh>
          <BananaTerminal
            position={[0, -0.5, 0]}
            rotation={[Math.PI, 0, 0]}
            socketColor="#dc2626"
            plugColor="#dc2626"
          />
          <Label3D position={[0, 0.44, 0]} text="Anoda" visible={showLabels} />
        </group>

        {/* Cathode Metal Plate */}
        <group position={[0.84, 0, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.31, 0.31, 0.06, 28]} />
            <meshStandardMaterial
              color={mat.color}
              metalness={mat.metalness}
              roughness={mat.roughness}
              emissive={phys.emitsElectrons ? phys.wavelengthColor : '#000000'}
              emissiveIntensity={phys.emitsElectrons ? 0.22 : 0}
            />
          </mesh>
          <mesh position={[0.2, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.025, 0.025, 0.38, 12]} />
            <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
          </mesh>
          <Label3D
            position={[0.15, 0.72, 0]}
            text={`Katoda (${mat.symbol})`}
            visible={showLabels}
          />
        </group>

        <Label3D position={[0, -0.64, 0.38]} text="Tub me vakum" visible={showLabels} />
      </group>

      {/* 3. Realistic Bench DC Voltage Supply (Bottom Right) */}
      <group position={[2.46, 0.42, 0.1]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.5, 0.8, 1.15]} />
          <meshStandardMaterial color="#1e3a5f" roughness={0.48} metalness={0.35} />
        </mesh>
        {/* Molded light-grey front bezel */}
        <mesh position={[0, 0, 0.58]}>
          <boxGeometry args={[1.46, 0.76, 0.04]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.38} metalness={0.15} />
        </mesh>
        <DigitalDisplay
          position={[-0.18, 0.08, 0.605]}
          width={0.92}
          height={0.42}
          mainText={voltageDisplay}
          subText="U  ANODË"
        />
        <RotaryKnob position={[0.48, 0.14, 0.6]} angleRad={voltageKnobAngle} radius={0.08} />
        <BananaTerminal
          position={[-0.46, -0.24, 0.6]}
          socketColor="#dc2626"
          plugColor="#dc2626"
        />
        <BananaTerminal
          position={[0.46, -0.24, 0.6]}
          socketColor="#1e293b"
          plugColor="#1e293b"
        />
        <Label3D position={[0, -0.54, 0.68]} text="Burimi i tensionit" visible={showLabels} />
      </group>

      {/* 4. Realistic Benchtop Pico/Microammeter (Top Right) */}
      <group position={[2.46, 1.18, -0.02]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[1.4, 0.7, 1.04]} />
          <meshStandardMaterial color="#334155" roughness={0.46} metalness={0.3} />
        </mesh>
        <mesh position={[0, 0, 0.525]}>
          <boxGeometry args={[1.36, 0.66, 0.04]} />
          <meshStandardMaterial color="#dbe2ec" roughness={0.36} metalness={0.2} />
        </mesh>
        <DigitalDisplay
          position={[-0.14, 0.04, 0.55]}
          width={0.92}
          height={0.4}
          mainText={currentDisplay}
          subText="MIKROAMPERMETRI"
        />
        <BananaTerminal
          position={[0.48, 0.12, 0.545]}
          socketColor="#0f172a"
          plugColor="#1e293b"
        />
        <BananaTerminal
          position={[0.48, -0.14, 0.545]}
          socketColor="#dc2626"
          plugColor="#1e293b"
        />
        <Label3D position={[0, 0.62, 0]} text="Mikroampermetri" visible={showLabels} />
      </group>

      {/* 5. Connecting Lab Leads */}
      <Wire
        color="#dc2626"
        points={[
          [-0.82, 0.16, 0.0],
          [-0.82, 0.05, 0.55],
          [0.45, 0.05, 0.82],
          [1.65, 0.08, 0.82],
          [2.0, 0.18, 0.82],
        ]}
      />
      <Wire
        color="#1e293b"
        points={[
          [1.32, 0.78, 0.0],
          [1.68, 0.92, 0.35],
          [2.94, 1.3, 0.66],
        ]}
      />
      <Wire
        color="#1e293b"
        points={[
          [2.94, 1.04, 0.66],
          [3.18, 0.65, 0.78],
          [2.92, 0.18, 0.82],
        ]}
      />

      {/* 6. Animated Photons & Emitted Electrons */}
      <ParticleStreams />
    </group>
  );
}

export function LabBenchScene() {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: CAMERA_PRESETS.overview.position, fov: 38, near: 0.1, far: 60 }}
      className="h-full w-full"
    >
      <color attach="background" args={['#eceef6']} />
      <fog attach="fog" args={['#eceef6', 14, 28]} />

      <hemisphereLight args={['#ffffff', '#cbd5e1', 0.95]} />
      <directionalLight
        position={[4.5, 7.5, 5.5]}
        intensity={1.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-6}
        shadow-camera-right={6}
        shadow-camera-top={5}
        shadow-camera-bottom={-5}
      />
      <directionalLight position={[-5, 4, -3]} intensity={0.35} color="#dbeafe" />

      <Apparatus />
      <CameraRig />
    </Canvas>
  );
}
