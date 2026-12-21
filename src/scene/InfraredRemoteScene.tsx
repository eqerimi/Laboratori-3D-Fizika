import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { ContactShadows, Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import * as THREE from 'three';
import {
  buildPulseTrain,
  computeInfraredRemote,
  getRemoteCommand,
  type BarrierId,
  type RemoteCommandId,
} from '../physics/infraredRemote';
import {
  useInfraredRemoteStore,
  type IrCameraPreset,
} from '../store/useInfraredRemoteStore';
import { BananaTerminal, RotaryKnob } from './RealisticLabInstruments';

const RECEIVER_X = 1.95;
const BARRIER_X = 1.52;
const BEAM_Y = 0.72;

function getRemoteTipX(distanceCm: number): number {
  const t = Math.max(0, Math.min(1, (distanceCm - 15) / 105));
  return 1.28 - t * 3.05; // 15cm -> 1.28, 120cm -> -1.77
}

function getCameraConfig(preset: IrCameraPreset): {
  pos: [number, number, number];
  target: [number, number, number];
} {
  switch (preset) {
    case 'remote':
      return { pos: [-0.85, 2.05, 2.35], target: [-0.25, 0.72, 0.0] };
    case 'receiver':
      return { pos: [0.55, 1.85, 2.15], target: [1.78, 0.8, -0.08] };
    case 'top':
      return { pos: [0.1, 6.2, 0.35], target: [0.1, 0.4, -0.25] };
    case 'overview':
    default:
      return { pos: [0.25, 3.05, 5.25], target: [0.15, 0.72, -0.25] };
  }
}

function CameraController() {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const { camera } = useThree();
  const preset = useInfraredRemoteStore((s) => s.cameraPreset);
  const trigger = useInfraredRemoteStore((s) => s.cameraTrigger);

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
      minDistance={1.4}
      maxDistance={10}
      maxPolarAngle={Math.PI / 2 - 0.04}
      onStart={() => {
        isLerping.current = false;
      }}
    />
  );
}

/** Lab Wooden Bench & Background */
function LabBench() {
  const woodTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#c8a986';
    ctx.fillRect(0, 0, 512, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 0.92 + 0.08 * Math.sin(y * 0.19) + 0.04 * Math.cos(y * 0.07);
      const r = Math.round(198 * shade);
      const g = Math.round(166 * shade);
      const b = Math.round(129 * shade);
      ctx.fillStyle = `rgb(${r},${g},${b})`;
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
      {/* Bench surface */}
      <mesh position={[0, -0.1, -0.25]} receiveShadow>
        <boxGeometry args={[7.4, 0.2, 4.2]} />
        <meshStandardMaterial map={woodTex} roughness={0.62} metalness={0.04} />
      </mesh>
      {/* Dark rubberized trim */}
      <mesh position={[0, -0.11, 1.855]}>
        <boxGeometry args={[7.4, 0.18, 0.025]} />
        <meshStandardMaterial color="#334155" roughness={0.5} />
      </mesh>
      {/* Subtle lab wall backdrop */}
      <mesh position={[0, 2.2, -2.55]} receiveShadow>
        <planeGeometry args={[14, 6]} />
        <meshStandardMaterial color="#e8edf5" roughness={0.95} />
      </mesh>
    </group>
  );
}

/** Optical Bench Rail with Millimeter/Centimeter Ruler Texture */
function OpticalRail() {
  const rulerTex = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 96;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 1024, 96);

    ctx.strokeStyle = '#334155';
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';

    for (let cm = 15; cm <= 120; cm += 5) {
      const t = (cm - 15) / 105;
      const x = 96 + (1 - t) * 832;
      const isMajor = cm % 15 === 0;
      ctx.lineWidth = isMajor ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, isMajor ? 40 : 24);
      ctx.stroke();
      if (isMajor) {
        ctx.fillText(`${cm} cm`, x, 72);
      }
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, []);

  useEffect(() => () => rulerTex.dispose(), [rulerTex]);

  return (
    <group position={[0.05, 0, 0]}>
      {/* Main extruded aluminum rail */}
      <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.75, 0.14, 0.52]} />
        <meshStandardMaterial color="#64748b" metalness={0.72} roughness={0.32} />
      </mesh>
      {/* Top guide bevel */}
      <mesh position={[0, 0.17, 0]} castShadow receiveShadow>
        <boxGeometry args={[4.75, 0.04, 0.34]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.28} />
      </mesh>
      {/* Front ruler strip */}
      <mesh position={[-0.29, 0.12, 0.264]}>
        <planeGeometry args={[3.72, 0.12]} />
        <meshStandardMaterial map={rulerTex} roughness={0.4} />
      </mesh>
      {/* Left & right end caps */}
      {[-2.39, 2.39].map((ex, i) => (
        <mesh key={i} position={[ex, 0.095, 0]} castShadow>
          <boxGeometry args={[0.08, 0.17, 0.58]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.2} />
        </mesh>
      ))}
    </group>
  );
}

const REMOTE_SCALE = 0.072;

const POWER_PARTS = new Set(['part_7672', 'part_7844']);
const VOL_ROCKER_PARTS = new Set(['part_48794', 'part_50654']);
const MUTE_PARTS = new Set(['part_50706', 'part_50878']);
const CH_ROCKER_PARTS = new Set(['part_51110', 'part_52970']);
const BACK_INTERNAL_PARTS = new Set(['part_3580', 'part_3805']);

interface ButtonLegendSpec {
  id: string;
  cmd: RemoteCommandId;
  pos: [number, number, number];
  size: [number, number];
}

const BUTTON_LEGENDS: ButtonLegendSpec[] = [
  { id: 'power', cmd: 'power', pos: [-1.18, 8.5, 2.205], size: [0.64, 0.64] },
  { id: 'vol_up', cmd: 'vol_up', pos: [-1.26, -0.95, 2.226], size: [0.76, 0.72] },
  { id: 'vol_down', cmd: 'vol_down', pos: [-1.26, -2.05, 2.226], size: [0.76, 0.72] },
  { id: 'mute', cmd: 'mute', pos: [0, -0.92, 2.212], size: [0.58, 0.58] },
  { id: 'ch_up', cmd: 'ch_up', pos: [1.26, -0.95, 2.226], size: [0.76, 0.72] },
];

function createButtonLegendTexture(id: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  if (id === 'power') {
    // Classic IEC power symbol
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(64, 68, 30, -Math.PI * 0.3, Math.PI * 1.3, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(64, 28);
    ctx.lineTo(64, 62);
    ctx.stroke();
  } else if (id === 'vol_up') {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VOL', 64, 96);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(42, 46);
    ctx.lineTo(86, 46);
    ctx.moveTo(64, 24);
    ctx.lineTo(64, 68);
    ctx.stroke();
  } else if (id === 'vol_down') {
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VOL', 64, 96);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(42, 48);
    ctx.lineTo(86, 48);
    ctx.stroke();
  } else if (id === 'ch_up') {
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CH+', 64, 96);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(64, 22);
    ctx.lineTo(94, 66);
    ctx.lineTo(34, 66);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'mute') {
    // Muted speaker icon
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(28, 48);
    ctx.lineTo(48, 48);
    ctx.lineTo(72, 28);
    ctx.lineTo(72, 100);
    ctx.lineTo(48, 80);
    ctx.lineTo(28, 80);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fca5a5';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(84, 48);
    ctx.lineTo(108, 76);
    ctx.moveTo(108, 48);
    ctx.lineTo(84, 76);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Loaded Hisense VIDAA Remote OBJ Model with Interactive Functional Buttons */
function HisenseRemoteModel() {
  const [objGroup, setObjGroup] = useState<THREE.Group | null>(null);
  const [failed, setFailed] = useState(false);
  const [hoveredCmd, setHoveredCmd] = useState<RemoteCommandId | null>(null);
  const [hoverObjPos, setHoverObjPos] = useState<[number, number, number] | null>(null);

  const setCommandId = useInfraredRemoteStore((s) => s.setCommandId);

  const legendTextures = useMemo(() => {
    const map: Record<string, THREE.CanvasTexture> = {};
    for (const spec of BUTTON_LEGENDS) {
      map[spec.id] = createButtonLegendTexture(spec.id);
    }
    return map;
  }, []);

  useEffect(() => {
    return () => {
      Object.values(legendTextures).forEach((t) => t.dispose());
    };
  }, [legendTextures]);

  useEffect(() => {
    document.body.style.cursor = hoveredCmd ? 'pointer' : 'auto';
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, [hoveredCmd]);

  const partRefs = useRef<{
    powerMeshes: THREE.Mesh[];
    volMeshes: THREE.Mesh[];
    muteMeshes: THREE.Mesh[];
    chMeshes: THREE.Mesh[];
    powerMat: THREE.MeshStandardMaterial | null;
    volMat: THREE.MeshStandardMaterial | null;
    muteMat: THREE.MeshStandardMaterial | null;
    chMat: THREE.MeshStandardMaterial | null;
  }>({
    powerMeshes: [],
    volMeshes: [],
    muteMeshes: [],
    chMeshes: [],
    powerMat: null,
    volMat: null,
    muteMat: null,
    chMat: null,
  });

  const legendMeshRefs = useRef<Record<string, THREE.Mesh | null>>({});
  const lastPulseSeq = useRef(useInfraredRemoteStore.getState().pulseSeq);
  const pressTimer = useRef(0);
  const activePressCmd = useRef<RemoteCommandId | null>(null);

  useEffect(() => {
    let active = true;
    const loader = new OBJLoader();

    loader.load(
      '/models/hisense_vidaa_remote.obj',
      (loaded) => {
        if (!active) return;
        const bodyMat = new THREE.MeshStandardMaterial({
          color: '#1b2028',
          roughness: 0.48,
          metalness: 0.18,
        });
        const buttonMat = new THREE.MeshStandardMaterial({
          color: '#2f3744',
          roughness: 0.58,
          metalness: 0.12,
        });
        const accentMat = new THREE.MeshStandardMaterial({
          color: '#5a6678',
          roughness: 0.35,
          metalness: 0.55,
        });
        const powerMat = new THREE.MeshStandardMaterial({
          color: '#dc2626',
          emissive: '#ef4444',
          emissiveIntensity: 0.15,
          roughness: 0.38,
          metalness: 0.12,
        });
        const volMat = new THREE.MeshStandardMaterial({
          color: '#3b4658',
          emissive: '#6366f1',
          emissiveIntensity: 0,
          roughness: 0.46,
          metalness: 0.18,
        });
        const muteMat = new THREE.MeshStandardMaterial({
          color: '#3b4658',
          emissive: '#f59e0b',
          emissiveIntensity: 0,
          roughness: 0.46,
          metalness: 0.18,
        });
        const chMat = new THREE.MeshStandardMaterial({
          color: '#3b4658',
          emissive: '#6366f1',
          emissiveIntensity: 0,
          roughness: 0.46,
          metalness: 0.18,
        });

        const powerMeshes: THREE.Mesh[] = [];
        const volMeshes: THREE.Mesh[] = [];
        const muteMeshes: THREE.Mesh[] = [];
        const chMeshes: THREE.Mesh[] = [];

        let partIdx = 0;
        loaded.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.computeVertexNormals();
            child.castShadow = true;
            child.receiveShadow = true;
            if (child.name === 'part_1' || partIdx === 0 || BACK_INTERNAL_PARTS.has(child.name)) {
              child.material = bodyMat;
            } else if (POWER_PARTS.has(child.name)) {
              child.material = powerMat;
              child.userData.buttonGroup = 'power';
              powerMeshes.push(child);
            } else if (VOL_ROCKER_PARTS.has(child.name)) {
              child.material = volMat;
              child.userData.buttonGroup = 'vol';
              volMeshes.push(child);
            } else if (MUTE_PARTS.has(child.name)) {
              child.material = muteMat;
              child.userData.buttonGroup = 'mute';
              muteMeshes.push(child);
            } else if (CH_ROCKER_PARTS.has(child.name)) {
              child.material = chMat;
              child.userData.buttonGroup = 'ch';
              chMeshes.push(child);
            } else if (partIdx % 9 === 0) {
              child.material = accentMat;
            } else {
              child.material = buttonMat;
            }
            partIdx++;
          }
        });

        partRefs.current = {
          powerMeshes,
          volMeshes,
          muteMeshes,
          chMeshes,
          powerMat,
          volMat,
          muteMat,
          chMat,
        };
        setObjGroup(loaded);
      },
      undefined,
      () => {
        if (active) setFailed(true);
      }
    );

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (!objGroup) return;
      const mats = new Set<THREE.Material>();
      objGroup.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => mats.add(m));
          } else if (child.material) {
            mats.add(child.material);
          }
        }
      });
      mats.forEach((m) => m.dispose());
    };
  }, [objGroup]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useInfraredRemoteStore.getState();

    if (s.pulseSeq !== lastPulseSeq.current) {
      lastPulseSeq.current = s.pulseSeq;
      activePressCmd.current = s.commandId;
      pressTimer.current = 0.24;
    }
    if (pressTimer.current > 0) {
      pressTimer.current = Math.max(0, pressTimer.current - dt);
    }

    // Smooth press-down curve (0 -> 1 -> 0)
    const p = pressTimer.current > 0 ? Math.sin((pressTimer.current / 0.24) * Math.PI) : 0;
    const cmd = activePressCmd.current;
    const powerDip = cmd === 'power' ? -0.14 * p : 0;
    const volDip = cmd === 'vol_up' || cmd === 'vol_down' ? -0.14 * p : 0;
    const muteDip = cmd === 'mute' ? -0.14 * p : 0;
    const chDip = cmd === 'ch_up' ? -0.14 * p : 0;

    const refs = partRefs.current;
    refs.powerMeshes.forEach((m) => {
      m.position.z = powerDip;
    });
    refs.volMeshes.forEach((m) => {
      m.position.z = volDip;
    });
    refs.muteMeshes.forEach((m) => {
      m.position.z = muteDip;
    });
    refs.chMeshes.forEach((m) => {
      m.position.z = chDip;
    });

    // Move printed button legends together with the physical buttons
    for (const spec of BUTTON_LEGENDS) {
      const lm = legendMeshRefs.current[spec.id];
      if (!lm) continue;
      const dip =
        spec.cmd === 'power'
          ? powerDip
          : spec.cmd === 'mute'
            ? muteDip
            : spec.cmd === 'ch_up'
              ? chDip
              : volDip;
      lm.position.z = spec.pos[2] + dip;
    }

    // Subtle active & hover emissive highlights
    const activeCmd = s.commandId;
    if (refs.powerMat) {
      const isActive = activeCmd === 'power';
      const isHover = hoveredCmd === 'power';
      refs.powerMat.emissiveIntensity = isHover ? 0.65 : isActive ? 0.35 + powerDip * -1.8 : 0.14;
    }
    if (refs.volMat) {
      const isActive = activeCmd === 'vol_up' || activeCmd === 'vol_down';
      const isHover = hoveredCmd === 'vol_up' || hoveredCmd === 'vol_down';
      refs.volMat.emissiveIntensity = isHover ? 0.55 : isActive ? 0.28 + volDip * -1.5 : 0;
    }
    if (refs.muteMat) {
      const isActive = activeCmd === 'mute';
      const isHover = hoveredCmd === 'mute';
      refs.muteMat.emissiveIntensity = isHover ? 0.6 : isActive ? 0.32 + muteDip * -1.5 : 0;
    }
    if (refs.chMat) {
      const isActive = activeCmd === 'ch_up';
      const isHover = hoveredCmd === 'ch_up';
      refs.chMat.emissiveIntensity = isHover ? 0.55 : isActive ? 0.28 + chDip * -1.5 : 0;
    }
  });

  const resolveCommand = (
    object: THREE.Object3D,
    worldPoint: THREE.Vector3
  ): { cmd: RemoteCommandId; pos: [number, number, number] } | null => {
    const directCmd = object.userData.cmd as RemoteCommandId | undefined;
    if (directCmd) {
      const spec = BUTTON_LEGENDS.find((l) => l.cmd === directCmd);
      return spec ? { cmd: directCmd, pos: [spec.pos[0], spec.pos[1], 2.55] } : null;
    }
    const group = object.userData.buttonGroup as string | undefined;
    if (!group || !objGroup) return null;
    if (group === 'power') return { cmd: 'power', pos: [-1.18, 8.5, 2.55] };
    if (group === 'mute') return { cmd: 'mute', pos: [0, -0.92, 2.55] };
    if (group === 'ch') return { cmd: 'ch_up', pos: [1.26, -0.95, 2.55] };
    if (group === 'vol') {
      const localPt = objGroup.worldToLocal(worldPoint.clone());
      if (localPt.y >= -1.5) {
        return { cmd: 'vol_up', pos: [-1.26, -0.95, 2.55] };
      }
      return { cmd: 'vol_down', pos: [-1.26, -2.05, 2.55] };
    }
    return null;
  };

  if (failed || !objGroup) {
    // Sleek placeholder remote silhouette while loading
    return (
      <mesh position={[-0.72, -0.02, 0]} castShadow>
        <boxGeometry args={[1.44, 0.14, 0.34]} />
        <meshStandardMaterial color="#1e242e" roughness={0.5} metalness={0.2} />
      </mesh>
    );
  }

  // OBJ dimensions: X=4.4 (width), Y=20.04 (length, +Y = top IR end), Z=thickness (+Z = buttons face)
  // Scale 0.072 => length ~1.44, width ~0.32.
  // Align so the remote sits flat with buttons facing +Y and top IR tip pointing +X near x = 0.
  return (
    <group position={[-0.71, -0.01, 0]} rotation={[0, 0, -Math.PI / 2]}>
      <group
        rotation={[0, -Math.PI / 2, 0]}
        scale={[REMOTE_SCALE, REMOTE_SCALE, REMOTE_SCALE]}
        onPointerMove={(e) => {
          const hit = resolveCommand(e.object, e.point);
          if (hit) {
            e.stopPropagation();
            if (hoveredCmd !== hit.cmd) {
              setHoveredCmd(hit.cmd);
              setHoverObjPos(hit.pos);
            }
          } else if (hoveredCmd) {
            setHoveredCmd(null);
            setHoverObjPos(null);
          }
        }}
        onPointerOut={() => {
          setHoveredCmd(null);
          setHoverObjPos(null);
        }}
        onClick={(e) => {
          if (e.delta > 5) return; // Ignore camera orbit drags
          const hit = resolveCommand(e.object, e.point);
          if (!hit) return;
          e.stopPropagation();
          setCommandId(hit.cmd);
        }}
      >
        <primitive object={objGroup} />

        {/* Flush printed legends on the interactive buttons */}
        {BUTTON_LEGENDS.map((spec) => (
          <mesh
            key={spec.id}
            ref={(el) => {
              legendMeshRefs.current[spec.id] = el;
            }}
            position={spec.pos}
            rotation={[0, 0, Math.PI / 2]}
            userData={{ cmd: spec.cmd }}
          >
            <planeGeometry args={spec.size} />
            <meshBasicMaterial
              map={legendTextures[spec.id]}
              transparent
              alphaTest={0.05}
              depthWrite={false}
              polygonOffset
              polygonOffsetFactor={-1}
            />
          </mesh>
        ))}

        {/* Compact tooltip shown only while hovering an interactive 3D button */}
        {hoveredCmd && hoverObjPos && (
          <Html position={hoverObjPos} center distanceFactor={5}>
            <div className="pointer-events-none whitespace-nowrap rounded-md border border-indigo-300 bg-slate-900/95 px-2 py-0.5 text-[10px] font-bold text-white shadow-md">
              {getRemoteCommand(hoveredCmd).label}
            </div>
          </Html>
        )}
      </group>
    </group>
  );
}

/** Sliding Rotating Carriage + Hisense VIDAA Remote */
function RemoteCarriage() {
  const groupRef = useRef<THREE.Group>(null);
  const ledRef = useRef<THREE.MeshStandardMaterial>(null);
  const distanceCm = useInfraredRemoteStore((s) => s.distanceCm);
  const angleDeg = useInfraredRemoteStore((s) => s.angleDeg);
  const wavelengthId = useInfraredRemoteStore((s) => s.wavelengthId);
  const powerPct = useInfraredRemoteStore((s) => s.powerPct);
  const showLabels = useInfraredRemoteStore((s) => s.showLabels);

  const curX = useRef(getRemoteTipX(distanceCm));
  const curAngle = useRef((angleDeg * Math.PI) / 180);
  const lastPulseSeq = useRef(useInfraredRemoteStore.getState().pulseSeq);
  const pulseTimer = useRef(0);

  useFrame((state, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useInfraredRemoteStore.getState();
    const targetX = getRemoteTipX(s.distanceCm);
    const targetAngle = (-s.angleDeg * Math.PI) / 180;
    const k = 1 - Math.exp(-8 * dt);
    curX.current += (targetX - curX.current) * k;
    curAngle.current += (targetAngle - curAngle.current) * k;

    if (groupRef.current) {
      groupRef.current.position.set(curX.current, 0, 0);
      groupRef.current.rotation.set(0, curAngle.current, 0);
    }

    if (s.pulseSeq !== lastPulseSeq.current) {
      lastPulseSeq.current = s.pulseSeq;
      pulseTimer.current = 0.9;
    }
    if (pulseTimer.current > 0) {
      pulseTimer.current = Math.max(0, pulseTimer.current - dt);
    }

    if (ledRef.current) {
      const phys = computeInfraredRemote(
        s.wavelengthId,
        s.barrierId,
        s.commandId,
        s.distanceCm,
        s.angleDeg,
        s.powerPct
      );
      const wave = 0.55 + 0.45 * Math.sin(state.clock.elapsedTime * 18);
      const boost = pulseTimer.current > 0 ? 1.8 : 1.0;
      ledRef.current.emissive.set(phys.wavelength.beamColor);
      ledRef.current.emissiveIntensity =
        (s.powerPct / 100) * (phys.wavelength.isInfrared ? 0.65 : 1.5) * wave * boost;
    }
  });

  const isIr = wavelengthId === 'ir940' || wavelengthId === 'ir850';

  return (
    <group ref={groupRef}>
      {/* Sliding rail clamp base */}
      <mesh position={[-0.65, 0.24, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.46, 0.14, 0.48]} />
        <meshStandardMaterial color="#1e293b" roughness={0.46} metalness={0.35} />
      </mesh>
      {/* Locking thumb screw */}
      <mesh position={[-0.65, 0.24, 0.28]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.045, 0.045, 0.1, 16]} />
        <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.28} />
      </mesh>
      {/* Vertical anodized pedestal */}
      <mesh position={[-0.65, 0.48, 0]} castShadow>
        <cylinderGeometry args={[0.055, 0.068, 0.36, 20]} />
        <meshStandardMaterial color="#94a3b8" metalness={0.78} roughness={0.26} />
      </mesh>
      {/* Cradle tray supporting remote */}
      <mesh position={[-0.65, 0.635, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.72, 0.03, 0.42]} />
        <meshStandardMaterial color="#334155" roughness={0.5} metalness={0.3} />
      </mesh>
      {/* Rubber side grips */}
      {[-0.195, 0.195].map((gz, i) => (
        <mesh key={i} position={[-0.65, 0.675, gz]}>
          <boxGeometry args={[0.38, 0.055, 0.025]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
      ))}

      {/* The User's Hisense VIDAA Remote 3D Model */}
      <group position={[0, BEAM_Y + 0.02, 0]}>
        <HisenseRemoteModel />
        {/* Front 5mm IR Emitter Diode Tip */}
        <mesh position={[0.02, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.036, 0.036, 0.06, 16]} />
          <meshStandardMaterial
            ref={ledRef}
            color={isIr ? '#450a0a' : '#fca5a5'}
            emissive={isIr ? '#ef4444' : '#ef4444'}
            emissiveIntensity={powerPct > 0 ? 0.9 : 0}
            roughness={0.2}
            metalness={0.1}
          />
        </mesh>
      </group>

      {showLabels && (
        <Html position={[-0.68, 1.12, 0]} center distanceFactor={6}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-indigo-200 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-900 shadow-xs">
            Telekomanda Hisense VIDAA
          </div>
        </Html>
      )}
    </group>
  );
}

/** Animated Barrier / Filter Holder */
function BarrierHolder() {
  const barrierId = useInfraredRemoteStore((s) => s.barrierId);
  const showLabels = useInfraredRemoteStore((s) => s.showLabels);
  const panelRef = useRef<THREE.Mesh>(null);
  const liftY = useRef(0.75);

  const spec = useMemo(() => {
    const map: Record<
      BarrierId,
      { color: string; opacity: number; label: string; metal: number; rough: number }
    > = {
      none: { color: '#e2e8f0', opacity: 0, label: '', metal: 0, rough: 0.4 },
      glass: {
        color: '#93c5fd',
        opacity: 0.34,
        label: 'Xham',
        metal: 0.05,
        rough: 0.08,
      },
      ir_acrylic: {
        color: '#1e1b2e',
        opacity: 0.92,
        label: 'Plastikë IR',
        metal: 0.15,
        rough: 0.18,
      },
      paper: {
        color: '#f8fafc',
        opacity: 0.94,
        label: 'Letër e bardhë',
        metal: 0,
        rough: 0.92,
      },
      cardboard: {
        color: '#b08968',
        opacity: 0.98,
        label: 'Karton',
        metal: 0,
        rough: 0.95,
      },
      aluminum: {
        color: '#cbd5e1',
        opacity: 1,
        label: 'Fletë alumini',
        metal: 0.92,
        rough: 0.22,
      },
      mystery: {
        color: '#6366f1',
        opacity: 0.72,
        label: '? Filtri X',
        metal: 0.2,
        rough: 0.35,
      },
    };
    return map[barrierId];
  }, [barrierId]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const target = barrierId === 'none' ? 1.55 : BEAM_Y;
    liftY.current += (target - liftY.current) * (1 - Math.exp(-8 * dt));
    if (panelRef.current) {
      panelRef.current.position.y = liftY.current;
      panelRef.current.visible = barrierId !== 'none' || liftY.current < 1.48;
    }
  });

  return (
    <group position={[BARRIER_X, 0, 0]}>
      {/* Base clamp */}
      <mesh position={[0, 0.24, 0]} castShadow>
        <boxGeometry args={[0.2, 0.14, 0.56]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.3} />
      </mesh>
      {/* U-frame side posts */}
      {[-0.36, 0.36].map((pz, i) => (
        <mesh key={i} position={[0, 0.62, pz]} castShadow>
          <boxGeometry args={[0.045, 0.68, 0.045]} />
          <meshStandardMaterial color="#475569" metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {/* Inserted barrier plate */}
      <mesh ref={panelRef} position={[0, BEAM_Y, 0]} castShadow>
        <boxGeometry args={[0.032, 0.64, 0.68]} />
        <meshStandardMaterial
          color={spec.color}
          transparent={spec.opacity < 0.99}
          opacity={spec.opacity}
          metalness={spec.metal}
          roughness={spec.rough}
        />
      </mesh>
      {showLabels && barrierId !== 'none' && (
        <Html position={[0, 1.24, 0]} center distanceFactor={6}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-slate-300 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-slate-800 shadow-xs">
            {spec.label}
          </div>
        </Html>
      )}
    </group>
  );
}

/** Animated IR Beam + Pulse Wave Packets */
function InfraredBeam() {
  const showBeam = useInfraredRemoteStore((s) => s.showBeam);
  const preRef = useRef<THREE.Mesh>(null);
  const postRef = useRef<THREE.Mesh>(null);
  const packetsRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const phase = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const s = useInfraredRemoteStore.getState();
    const phys = computeInfraredRemote(
      s.wavelengthId,
      s.barrierId,
      s.commandId,
      s.distanceCm,
      s.angleDeg,
      s.powerPct
    );
    phase.current = (phase.current + dt * 1.45) % 1;

    const tipX = getRemoteTipX(s.distanceCm);
    const angleRad = (-s.angleDeg * Math.PI) / 180;
    const dirX = Math.cos(angleRad);
    const dirZ = Math.sin(angleRad);
    const color = phys.wavelength.beamColor;

    // Distance along ray to barrier plane x = BARRIER_X and receiver x = RECEIVER_X
    const dToBarrier = dirX > 0.1 ? (BARRIER_X - tipX) / dirX : 3.2;
    const dToReceiver = dirX > 0.1 ? (RECEIVER_X - tipX) / dirX : 3.6;

    const hasBarrier = s.barrierId !== 'none';
    const preLen = Math.max(0.05, hasBarrier ? dToBarrier : dToReceiver);
    const postLen = Math.max(0.05, dToReceiver - dToBarrier);

    if (preRef.current) {
      preRef.current.visible = s.showBeam && s.powerPct > 0;
      preRef.current.position.set(
        tipX + dirX * (preLen / 2),
        BEAM_Y,
        dirZ * (preLen / 2)
      );
      preRef.current.rotation.set(0, -angleRad, Math.PI / 2);
      preRef.current.scale.set(1, preLen, 1);
      const mat = preRef.current.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity =
        (phys.wavelength.isInfrared ? 0.24 : 0.42) *
        Math.min(1, s.powerPct / 100);
    }

    if (postRef.current) {
      const showPost = s.showBeam && hasBarrier && phys.transmittance > 0.02 && s.powerPct > 0;
      postRef.current.visible = showPost;
      postRef.current.position.set(
        tipX + dirX * (dToBarrier + postLen / 2),
        BEAM_Y,
        dirZ * (dToBarrier + postLen / 2)
      );
      postRef.current.rotation.set(0, -angleRad, Math.PI / 2);
      postRef.current.scale.set(1, postLen, 1);
      const mat = postRef.current.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
      mat.opacity =
        (phys.wavelength.isInfrared ? 0.22 : 0.38) *
        phys.transmittance *
        Math.min(1, s.powerPct / 100);
    }

    // Pulse rings traveling along the beam
    if (packetsRef.current) {
      const count = 8;
      const maxDist = hasBarrier && phys.transmittance <= 0.02 ? dToBarrier : dToReceiver;
      for (let i = 0; i < count; i++) {
        const u = (phase.current + i / count) % 1;
        const dist = u * maxDist;
        const afterBarrier = hasBarrier && dist > dToBarrier;
        const scale =
          !s.showBeam || s.powerPct <= 0
            ? 0
            : (0.65 + u * 1.15) * (afterBarrier ? Math.max(0.25, phys.transmittance) : 1);
        dummy.position.set(tipX + dirX * dist, BEAM_Y, dirZ * dist);
        dummy.rotation.set(0, -angleRad, Math.PI / 2);
        dummy.scale.set(scale, 0.03, scale);
        dummy.updateMatrix();
        packetsRef.current.setMatrixAt(i, dummy.matrix);
      }
      packetsRef.current.instanceMatrix.needsUpdate = true;
      const mat = packetsRef.current.material as THREE.MeshBasicMaterial;
      mat.color.set(color);
    }
  });

  if (!showBeam) return null;

  return (
    <group>
      <mesh ref={preRef}>
        <cylinderGeometry args={[0.14, 0.03, 1, 20, 1, true]} />
        <meshBasicMaterial
          color="#ef4444"
          transparent
          opacity={0.25}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <mesh ref={postRef}>
        <cylinderGeometry args={[0.18, 0.14, 1, 20, 1, true]} />
        <meshBasicMaterial
          color="#ef4444"
          transparent
          opacity={0.2}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <instancedMesh ref={packetsRef} args={[undefined, undefined, 8]} frustumCulled={false}>
        <torusGeometry args={[0.07, 0.012, 8, 24]} />
        <meshBasicMaterial color="#ef4444" transparent opacity={0.7} />
      </instancedMesh>
    </group>
  );
}

/** Realistic TV IR Receiver Module with live decoded status screen */
function IrReceiverModule() {
  const showLabels = useInfraredRemoteStore((s) => s.showLabels);
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 384;
    c.height = 216;
    return c;
  }, []);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [canvas]);
  const lastDraw = useRef(0);
  const ledMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((state) => {
    if (state.clock.elapsedTime - lastDraw.current < 0.08) return;
    lastDraw.current = state.clock.elapsedTime;
    const s = useInfraredRemoteStore.getState();
    const phys = computeInfraredRemote(
      s.wavelengthId,
      s.barrierId,
      s.commandId,
      s.distanceCm,
      s.angleDeg,
      s.powerPct
    );

    if (ledMatRef.current) {
      if (!s.tvPoweredOn) {
        ledMatRef.current.emissive.set('#ef4444');
        ledMatRef.current.emissiveIntensity = 0.85;
      } else {
        ledMatRef.current.emissive.set(
          phys.tvDecoded ? '#10b981' : phys.receiverTriggered ? '#f59e0b' : '#475569'
        );
        ledMatRef.current.emissiveIntensity = phys.tvDecoded ? 1.8 : phys.receiverTriggered ? 1.1 : 0.1;
      }
    }

    const ctx = canvas.getContext('2d')!;
    if (!s.tvPoweredOn) {
      // Dark standby screen
      ctx.fillStyle = '#05070d';
      ctx.fillRect(0, 0, 384, 216);

      ctx.strokeStyle = '#3f1d28';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, 368, 200);

      // Red standby dot
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(36, 36, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 18px monospace';
      ctx.fillText('HISENSE VIDAA · STANDBY', 54, 42);

      ctx.fillStyle = '#e11d48';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('TV I FIKUR', 24, 108);

      ctx.fillStyle = '#64748b';
      ctx.font = '18px monospace';
      ctx.fillText('Shtyp POWER për ta ndezur', 24, 148);
      ctx.fillText(`E = ${phys.measuredIrradianceMwM2.toFixed(1)} mW/m²`, 24, 182);

      texture.needsUpdate = true;
      return;
    }

    ctx.fillStyle = phys.tvDecoded ? '#0f172a' : '#111827';
    ctx.fillRect(0, 0, 384, 216);

    ctx.strokeStyle = phys.tvDecoded ? '#10b981' : '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 368, 200);

    ctx.fillStyle = phys.tvDecoded ? '#34d399' : '#94a3b8';
    ctx.font = 'bold 19px monospace';
    ctx.fillText('HISENSE VIDAA · TV NDEZUR', 24, 38);

    ctx.fillStyle = phys.tvDecoded
      ? '#f8fafc'
      : phys.receiverTriggered
        ? '#fcd34d'
        : '#64748b';
    ctx.font = 'bold 30px sans-serif';
    ctx.fillText(
      phys.tvDecoded
        ? `OK: ${phys.command.label}`
        : phys.receiverTriggered
          ? 'JO IR (E DUKSHME)'
          : 'PA SINJAL',
      24,
      86
    );

    // Live Channel & Volume bar
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 18px monospace';
    ctx.fillText(`CH ${s.tvChannel}`, 24, 122);
    ctx.fillStyle = s.tvMuted ? '#f59e0b' : '#38bdf8';
    ctx.fillText(s.tvMuted ? 'MUTE' : `VOL ${s.tvVolume}%`, 128, 122);

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(24, 134, 336, 12);
    if (!s.tvMuted) {
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(24, 134, Math.round((s.tvVolume / 100) * 336), 12);
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '18px monospace';
    ctx.fillText(`E = ${phys.measuredIrradianceMwM2.toFixed(1)} mW/m²`, 24, 174);
    ctx.fillText(
      phys.tvDecoded ? `KODI: ${phys.command.hexCode}` : `Pragu: 45 mW/m²`,
      24,
      198
    );

    texture.needsUpdate = true;
  });

  return (
    <group position={[RECEIVER_X + 0.18, 0, 0]}>
      {/* Rail base clamp */}
      <mesh position={[0, 0.24, 0]} castShadow>
        <boxGeometry args={[0.38, 0.14, 0.54]} />
        <meshStandardMaterial color="#1e293b" roughness={0.48} metalness={0.32} />
      </mesh>
      {/* Housing body */}
      <mesh position={[0.04, 0.72, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.34, 0.86, 0.74]} />
        <meshStandardMaterial color="#27303f" roughness={0.42} metalness={0.28} />
      </mesh>
      {/* Front IR filter dome facing -X */}
      <mesh position={[-0.14, BEAM_Y, 0]} rotation={[0, 0, Math.PI / 2]}>
        <sphereGeometry args={[0.11, 20, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#0b0f19" roughness={0.14} metalness={0.4} />
      </mesh>
      {/* Status LED */}
      <mesh position={[-0.135, 1.0, 0.24]}>
        <sphereGeometry args={[0.032, 16, 16]} />
        <meshStandardMaterial
          ref={ledMatRef}
          color="#1e293b"
          emissive="#10b981"
          emissiveIntensity={1.4}
        />
      </mesh>
      {/* TV status screen mounted on top-front facing camera */}
      <group position={[0.04, 1.38, -0.02]} rotation={[-0.18, -0.22, 0]}>
        <mesh castShadow>
          <boxGeometry args={[1.08, 0.64, 0.06]} />
          <meshStandardMaterial color="#0f172a" roughness={0.35} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.034]}>
          <planeGeometry args={[0.98, 0.55]} />
          <meshBasicMaterial map={texture} />
        </mesh>
      </group>
      {/* Stand neck */}
      <mesh position={[0.04, 1.12, -0.02]}>
        <cylinderGeometry args={[0.04, 0.05, 0.16, 16]} />
        <meshStandardMaterial color="#475569" metalness={0.7} roughness={0.3} />
      </mesh>

      {showLabels && (
        <Html position={[0.06, 1.88, 0]} center distanceFactor={6}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-emerald-200 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900 shadow-xs">
            Marrësi IR &amp; TV
          </div>
        </Html>
      )}
    </group>
  );
}

/** Benchtop Digital Oscilloscope showing 38 kHz NEC Pulse Waveform */
function OscilloscopeConsole() {
  const showLabels = useInfraredRemoteStore((s) => s.showLabels);
  const canvas = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 440;
    c.height = 240;
    return c;
  }, []);
  const texture = useMemo(() => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [canvas]);
  const lastDraw = useRef(0);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((state) => {
    if (state.clock.elapsedTime - lastDraw.current < 0.06) return;
    lastDraw.current = state.clock.elapsedTime;
    const s = useInfraredRemoteStore.getState();
    const phys = computeInfraredRemote(
      s.wavelengthId,
      s.barrierId,
      s.commandId,
      s.distanceCm,
      s.angleDeg,
      s.powerPct
    );
    const pulses = buildPulseTrain(phys.command);

    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#07131d';
    ctx.fillRect(0, 0, 440, 240);

    // Grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 20; x < 440; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 240);
      ctx.stroke();
    }
    for (let y = 20; y < 240; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(440, y);
      ctx.stroke();
    }

    // Header
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 16px monospace';
    ctx.fillText(`OSKILOSKOPI · 38 kHz · ${phys.wavelength.shortLabel}`, 16, 26);

    // Waveform scaled by signal amplitude
    const amp = Math.min(1, phys.measuredIrradianceMwM2 / 600);
    const baseY = 178;
    const highY = baseY - Math.max(4, amp * 112);
    const offset = Math.floor(state.clock.elapsedTime * 5) % pulses.length;

    ctx.strokeStyle = phys.tvDecoded ? '#22d3ee' : '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    const stepW = 408 / 28;
    for (let i = 0; i < 28; i++) {
      const v = pulses[(i + offset) % pulses.length];
      const x0 = 16 + i * stepW;
      const x1 = x0 + stepW;
      const y = v ? highY : baseY;
      if (i === 0) ctx.moveTo(x0, y);
      else ctx.lineTo(x0, y);
      ctx.lineTo(x1, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`E = ${phys.measuredIrradianceMwM2.toFixed(1)} mW/m²`, 16, 218);
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(
      `T = ${phys.barrier.isMystery ? '?' : `${(phys.transmittance * 100).toFixed(0)}%`}`,
      280,
      218
    );
    texture.needsUpdate = true;
  });

  return (
    <group position={[-0.35, 0, -1.25]} rotation={[0, 0.14, 0]}>
      {/* Main sloped chassis */}
      <mesh position={[0, 0.56, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 1.05, 0.88]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.44} metalness={0.12} />
      </mesh>
      {/* Front bezel */}
      <mesh position={[0, 0.58, 0.445]}>
        <boxGeometry args={[1.56, 0.94, 0.04]} />
        <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.25} />
      </mesh>
      {/* Rubber bench feet */}
      {[
        [-0.7, 0.02, -0.34],
        [0.7, 0.02, -0.34],
        [-0.7, 0.02, 0.34],
        [0.7, 0.02, 0.34],
      ].map((fp, i) => (
        <mesh key={i} position={fp as [number, number, number]}>
          <cylinderGeometry args={[0.07, 0.08, 0.04, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.9} />
        </mesh>
      ))}
      {/* Oscilloscope CRT/LCD screen */}
      <mesh position={[-0.22, 0.62, 0.47]}>
        <planeGeometry args={[1.0, 0.56]} />
        <meshBasicMaterial map={texture} />
      </mesh>
      {/* Side rotary knobs */}
      <RotaryKnob position={[0.53, 0.72, 0.465]} radius={0.07} angleRad={0.6} />
      <RotaryKnob position={[0.53, 0.47, 0.465]} radius={0.06} angleRad={-0.3} />
      {/* Banana terminals */}
      <BananaTerminal
        position={[0.38, 0.24, 0.465]}
        socketColor="#dc2626"
        plugColor="#dc2626"
      />
      <BananaTerminal
        position={[0.56, 0.24, 0.465]}
        socketColor="#1e293b"
        plugColor="#1e293b"
      />

      {showLabels && (
        <Html position={[0, 1.28, 0]} center distanceFactor={6}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-sky-200 bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-sky-900 shadow-xs">
            Oskiloskopi 38 kHz
          </div>
        </Html>
      )}
    </group>
  );
}

export function InfraredRemoteScene() {
  return (
    <div className="h-full w-full bg-[#e8edf5]">
      <Canvas shadows camera={{ position: [0.25, 3.05, 5.25], fov: 38 }}>
        <color attach="background" args={['#e8edf5']} />
        <ambientLight intensity={0.65} />
        <directionalLight
          position={[4.5, 7.5, 5.5]}
          intensity={1.35}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-5}
          shadow-camera-right={5}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        <directionalLight position={[-4, 4, -2]} intensity={0.45} color="#dbeafe" />

        <LabBench />
        <OpticalRail />
        <Suspense fallback={null}>
          <RemoteCarriage />
        </Suspense>
        <BarrierHolder />
        <InfraredBeam />
        <IrReceiverModule />
        <OscilloscopeConsole />

        <ContactShadows
          position={[0, 0.01, -0.1]}
          opacity={0.32}
          scale={9}
          blur={1.8}
          far={3}
        />
        <CameraController />
      </Canvas>
    </div>
  );
}
