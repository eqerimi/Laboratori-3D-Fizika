import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

/** Single source of truth for universal turret-safe focus travel limits
 * (keeps ALL 3 objective lenses—including the longest 40×—above the glass slide top y = 0.424
 * and keeps the dovetail slide firmly overlapped inside the focus rack housing) */
export const OBJECTIVE_VERTICAL_DROP = [1.106, 1.185, 1.265] as const;
export const FOCUS_MIN = 0.04; // Universal lower limit (40× tip clearance >= 0.032 above slide, >= 0.046 above stage)
export const FOCUS_MAX = 0.24; // Keeps dovetail slide overlapped inside the focus rack housing

export interface VintageMicroscope3DProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number;
  /** Backwards tilt angle of the arm in degrees (0 = upright, ~18 = classic reading tilt) */
  tiltDeg?: number;
  /** Slow showcase rotation on turntable */
  autoRotate?: boolean;
  /** Optional interactive focus travel offset (-0.18 to +0.25) */
  focusOffset?: number;
  /** Active objective index (0 = 4x, 1 = 10x, 2 = 40x) */
  objectiveIndex?: 0 | 1 | 2;
  /** Exploded-view separation factor (0 = assembled, 1 = fully exploded) */
  explodeAmount?: number;
}

/** Smoothly knurled cylinder rim for focus wheels & thumbscrews */
function KnurledWheel({
  position,
  rotation = [0, 0, Math.PI / 2],
  radius = 0.22,
  thickness = 0.08,
  ribs = 28,
  color = '#c9a23f',
  showRotationMarker = false,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  radius?: number;
  thickness?: number;
  ribs?: number;
  color?: string;
  showRotationMarker?: boolean;
}) {
  return (
    <group position={position} rotation={rotation}>
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[radius, radius, thickness, ribs]} />
        <meshStandardMaterial color={color} metalness={0.88} roughness={0.22} />
      </mesh>
      {/* Inner machined recess */}
      <mesh position={[0, thickness * 0.51, 0]}>
        <cylinderGeometry args={[radius * 0.72, radius * 0.72, 0.008, 24]} />
        <meshStandardMaterial color="#8f6f22" metalness={0.82} roughness={0.32} />
      </mesh>
      <mesh position={[0, -thickness * 0.51, 0]}>
        <cylinderGeometry args={[radius * 0.72, radius * 0.72, 0.008, 24]} />
        <meshStandardMaterial color="#8f6f22" metalness={0.82} roughness={0.32} />
      </mesh>
      {/* Fine edge knurling ring */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, 0.011, 8, ribs]} />
        <meshStandardMaterial color="#b38b2e" metalness={0.9} roughness={0.28} />
      </mesh>
      {/* Visible machined cross-ribs & brass index dot so wheel rotation is unmistakably clear */}
      {showRotationMarker && (
        <>
          {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a, i) => (
            <mesh
              key={i}
              position={[Math.cos(a) * radius * 0.36, thickness * 0.54, Math.sin(a) * radius * 0.36]}
              rotation={[0, -a, 0]}
            >
              <boxGeometry args={[radius * 0.62, 0.012, 0.022]} />
              <meshStandardMaterial color="#4a3710" metalness={0.7} roughness={0.35} />
            </mesh>
          ))}
          {[0, Math.PI / 2, Math.PI, (3 * Math.PI) / 2].map((a, i) => (
            <mesh
              key={`b-${i}`}
              position={[Math.cos(a) * radius * 0.36, -thickness * 0.54, Math.sin(a) * radius * 0.36]}
              rotation={[0, -a, 0]}
            >
              <boxGeometry args={[radius * 0.62, 0.012, 0.022]} />
              <meshStandardMaterial color="#4a3710" metalness={0.7} roughness={0.35} />
            </mesh>
          ))}
          <mesh position={[radius * 0.58, thickness * 0.56, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.018, 16]} />
            <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.2} />
          </mesh>
          <mesh position={[radius * 0.58, -thickness * 0.56, 0]}>
            <cylinderGeometry args={[0.022, 0.022, 0.018, 16]} />
            <meshStandardMaterial color="#dc2626" roughness={0.35} metalness={0.2} />
          </mesh>
          {/* Center steel axle cap */}
          <mesh position={[0, thickness * 0.55, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.016, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, -thickness * 0.55, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.016, 20]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
          </mesh>
        </>
      )}
    </group>
  );
}

/** Brass objective lens barrel with colored magnification band & recessed front glass */
function ObjectiveLens({
  angleRad,
  length,
  bandColor,
  radius = 0.056,
}: {
  angleRad: number;
  length: number;
  bandColor: string;
  radius?: number;
}) {
  const offsetR = 0.095;
  return (
    <group
      position={[Math.sin(angleRad) * offsetR, -0.04, Math.cos(angleRad) * offsetR]}
      rotation={[Math.cos(angleRad) * 0.14, 0, -Math.sin(angleRad) * 0.14]}
    >
      {/* Threaded brass collar */}
      <mesh position={[0, -0.02, 0]} castShadow>
        <cylinderGeometry args={[radius * 1.12, radius * 1.06, 0.04, 24]} />
        <meshStandardMaterial color="#b89132" metalness={0.9} roughness={0.24} />
      </mesh>
      {/* Main polished brass barrel */}
      <mesh position={[0, -0.04 - length / 2, 0]} castShadow>
        <cylinderGeometry args={[radius, radius * 0.9, length, 24]} />
        <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.18} />
      </mesh>
      {/* Color-coded magnification ring */}
      <mesh position={[0, -0.04 - length * 0.35, 0]}>
        <cylinderGeometry args={[radius * 1.02, radius * 1.01, 0.028, 24]} />
        <meshStandardMaterial color={bandColor} roughness={0.35} metalness={0.25} />
      </mesh>
      {/* Tapered nosecone */}
      <mesh position={[0, -0.04 - length - 0.032, 0]} castShadow>
        <cylinderGeometry args={[radius * 0.88, radius * 0.42, 0.065, 24]} />
        <meshStandardMaterial color="#c69d34" metalness={0.9} roughness={0.2} />
      </mesh>
          {/* Front optical element */}
          <mesh position={[0, -0.04 - length - 0.066, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <circleGeometry args={[radius * 0.36, 20]} />
            <meshPhysicalMaterial
              color="#7dd3fc"
              metalness={0.18}
              roughness={0.04}
              clearcoat={1}
              ior={1.52}
            />
          </mesh>
    </group>
  );
}

/**
 * Detailed procedural vintage brass compound laboratory microscope
 * (early 20th-century monocular design with horseshoe foot, C-arm,
 * coarse/fine focus wheels, revolving 3-objective turret, mechanical stage,
 * specimen slide, condenser, and tilting mirror).
 */
export function VintageMicroscope3D({
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  tiltDeg = 12,
  autoRotate = false,
  focusOffset = 0,
  objectiveIndex = 0,
  explodeAmount = 0,
}: VintageMicroscope3DProps) {
  const rootRef = useRef<THREE.Group>(null);
  const turretRef = useRef<THREE.Group>(null);
  const upperTubeRef = useRef<THREE.Group>(null);
  const mirrorYokeRef = useRef<THREE.Group>(null);

  // Explode-mode assembly refs
  const baseGroupRef = useRef<THREE.Group>(null);
  const padsGroupRef = useRef<THREE.Group>(null);
  const leftTrunnionKnobRef = useRef<THREE.Group>(null);
  const rightTrunnionKnobRef = useRef<THREE.Group>(null);
  const cArmRef = useRef<THREE.Mesh>(null);
  const mirrorGroupRef = useRef<THREE.Group>(null);
  const stageRailRef = useRef<THREE.Group>(null);
  const stageGroupRef = useRef<THREE.Group>(null);
  const condenserGroupRef = useRef<THREE.Group>(null);
  const clipsGroupRef = useRef<THREE.Group>(null);
  const slideMeshRef = useRef<THREE.Mesh>(null);
  const focusHousingRef = useRef<THREE.Group>(null);
  const coarseLeftRef = useRef<THREE.Group>(null);
  const coarseRightRef = useRef<THREE.Group>(null);
  const tubeBracketRef = useRef<THREE.Group>(null);
  const drawtubeRef = useRef<THREE.Mesh>(null);
  const eyepieceGroupRef = useRef<THREE.Group>(null);
  const turretAssemblyRef = useRef<THREE.Group>(null);

  const turretAngleRef = useRef(0);
  const focusRef = useRef(focusOffset);
  const explodeRef = useRef(explodeAmount);

  // Build authentic black cast-iron horseshoe base foot
  const horseshoeGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.56, 0.56);
    s.quadraticCurveTo(-0.62, 0.1, -0.46, -0.32);
    s.quadraticCurveTo(0, -0.78, 0.46, -0.32);
    s.quadraticCurveTo(0.62, 0.1, 0.56, 0.56);
    s.lineTo(0.36, 0.56);
    s.quadraticCurveTo(0.4, 0.14, 0.24, -0.14);
    s.quadraticCurveTo(0, -0.38, -0.24, -0.14);
    s.quadraticCurveTo(-0.4, 0.14, -0.36, 0.56);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.032,
      bevelSize: 0.028,
      bevelSegments: 5,
      curveSegments: 24,
    });
    geo.rotateX(Math.PI / 2);
    geo.center();
    return geo;
  }, []);

  // Build classic sweeping curved brass C-arm
  const cArmGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0.0, 0.0);
    s.bezierCurveTo(0.48, 0.16, 0.72, 0.62, 0.68, 1.15);
    s.bezierCurveTo(0.64, 1.56, 0.42, 1.82, 0.08, 1.92);
    s.lineTo(0.08, 1.72);
    s.bezierCurveTo(0.3, 1.62, 0.46, 1.4, 0.48, 1.12);
    s.bezierCurveTo(0.5, 0.72, 0.3, 0.36, -0.04, 0.24);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.11,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.016,
      bevelSegments: 4,
      curveSegments: 24,
    });
    // Center thickness along Z and rotate so arm sweeps behind stage (+Z/-Z -> -Z is back)
    geo.translate(0, 0, -0.055);
    geo.rotateY(Math.PI / 2);
    return geo;
  }, []);

  // Stained circular specimen slide texture
  const slideTexture = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'rgba(224, 242, 254, 0.35)';
    ctx.fillRect(0, 0, 256, 128);

    // Classic paper specimen labels on left & right ends
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(8, 16, 56, 96);
    ctx.fillRect(192, 16, 56, 96);
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 3;
    ctx.strokeRect(12, 20, 48, 88);
    ctx.strokeRect(196, 20, 48, 88);

    // Tiny handwritten-style bars
    ctx.fillStyle = '#451a03';
    for (let y = 38; y <= 84; y += 16) {
      ctx.fillRect(18, y, 36, 4);
      ctx.fillRect(202, y, 34, 4);
    }

    // Center stained purple/pink coverslip ring
    ctx.fillStyle = 'rgba(192, 132, 252, 0.65)';
    ctx.beginPath();
    ctx.arc(128, 64, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7e22ce';
    ctx.lineWidth = 2;
    ctx.stroke();

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  // Curved brass tailpiece stem connecting C-arm base (0, -0.02, 0.04) directly to U-yoke pivot stud (0, -0.40, 0.34)
  const mirrorStemGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.02, 0.04),
      new THREE.Vector3(0, -0.22, 0.06),
      new THREE.Vector3(0, -0.39, 0.18),
      new THREE.Vector3(0, -0.4, 0.34),
    ]);
    return new THREE.TubeGeometry(curve, 24, 0.03, 12, false);
  }, []);

  useEffect(() => {
    return () => {
      horseshoeGeo.dispose();
      cArmGeo.dispose();
      mirrorStemGeo.dispose();
      slideTexture.dispose();
    };
  }, [horseshoeGeo, cArmGeo, mirrorStemGeo, slideTexture]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    if (autoRotate && rootRef.current) {
      rootRef.current.rotation.y += dt * 0.32;
    }

    if (turretRef.current) {
      const targetTurret = (objectiveIndex * Math.PI * 2) / 3;
      turretAngleRef.current += (targetTurret - turretAngleRef.current) * (1 - Math.exp(-dt * 7));
      turretRef.current.rotation.y = turretAngleRef.current;
    }

    // Moving-tube focusing: stage stays stationary; optical body tube + clamping collar move 1:1 together.
    // Universal turret-safe hard stop (FOCUS_MIN = +0.04) prevents ANY of the 3 objectives from hitting slide/stage.
    const TUBE_BASE_Y = 1.68;
    const clampedFocusTarget = Math.min(FOCUS_MAX, Math.max(FOCUS_MIN, focusOffset));

    focusRef.current += (clampedFocusTarget - focusRef.current) * (1 - Math.exp(-dt * 8));

    // Smoothly animate exploded-view separation
    explodeRef.current += (explodeAmount - explodeRef.current) * (1 - Math.exp(-dt * 7));
    const e = explodeRef.current;

    // Optical body tube & clamping collar move 1:1 together with focus (zero slip inside collar)
    if (upperTubeRef.current) {
      upperTubeRef.current.position.y = TUBE_BASE_Y + focusRef.current + e * 0.18;
      upperTubeRef.current.position.z = 0.34 + e * 0.26;
    }

    // Keep horseshoe base and rubber pads strictly above plinth top (y = 0)
    if (baseGroupRef.current) baseGroupRef.current.position.y = 0.095 + e * 0.16;
    if (padsGroupRef.current) padsGroupRef.current.position.y = -e * 0.04;
    if (leftTrunnionKnobRef.current) leftTrunnionKnobRef.current.position.x = -0.18 - e * 0.36;
    if (rightTrunnionKnobRef.current) rightTrunnionKnobRef.current.position.x = 0.18 + e * 0.36;
    if (cArmRef.current) cArmRef.current.position.z = 0.04 - e * 0.62;
    if (stageRailRef.current) stageRailRef.current.position.z = -0.22 - e * 0.2;
    if (mirrorGroupRef.current) {
      mirrorGroupRef.current.position.y = -e * 0.24;
      mirrorGroupRef.current.position.z = e * 0.38;
    }
    if (stageGroupRef.current) {
      // Stationary stage during focusing (translates forward only in Explode Mode)
      stageGroupRef.current.position.y = 0.38;
      stageGroupRef.current.position.z = 0.34 + e * 0.34;
    }
    if (condenserGroupRef.current) condenserGroupRef.current.position.y = -e * 0.3;
    if (clipsGroupRef.current) {
      clipsGroupRef.current.position.y = e * 0.1;
      clipsGroupRef.current.position.z = e * 0.2;
    }
    if (slideMeshRef.current) {
      slideMeshRef.current.position.y = 0.037 + e * 0.22;
      slideMeshRef.current.position.z = 0.02 + e * 0.56;
    }
    if (focusHousingRef.current) focusHousingRef.current.position.z = -0.32 - e * 0.34;
    // Spin coarse focus wheels smoothly as Fokusimi (tubi optik) changes
    const coarseSpin = focusRef.current * 14;
    if (coarseLeftRef.current) {
      coarseLeftRef.current.position.x = -0.29 - e * 0.5;
      coarseLeftRef.current.rotation.x = coarseSpin;
    }
    if (coarseRightRef.current) {
      coarseRightRef.current.position.x = 0.29 + e * 0.5;
      coarseRightRef.current.rotation.x = coarseSpin;
    }
    if (tubeBracketRef.current) {
      // Aligned with focusHousingRef (y = 1.62) and locked 1:1 with upperTubeRef focus travel
      tubeBracketRef.current.position.y = 1.62 + focusRef.current + e * 0.08;
      tubeBracketRef.current.position.z = -e * 0.04;
    }
    if (drawtubeRef.current) drawtubeRef.current.position.y = 0.72 + e * 0.24;
    if (eyepieceGroupRef.current) eyepieceGroupRef.current.position.y = e * 0.46;
    if (turretAssemblyRef.current) turretAssemblyRef.current.position.y = -e * 0.3;

    // Stationary mirror angle (no unwanted idle wobble when autoRotate is off)
    if (mirrorYokeRef.current) {
      mirrorYokeRef.current.rotation.x = 0.48;
    }
  });

  const tiltRad = -(tiltDeg * Math.PI) / 180;

  return (
    <group ref={rootRef} position={position} rotation={rotation} scale={scale}>
      {/* === 1. Black Cast-Iron Horseshoe Base & Leveling Pads === */}
      <group ref={baseGroupRef} position={[0, 0.095, 0.06]}>
        <mesh geometry={horseshoeGeo} castShadow receiveShadow>
          <meshStandardMaterial color="#1b2029" metalness={0.52} roughness={0.54} />
        </mesh>
        {/* 3 rubber leveling pads under the base */}
        <group ref={padsGroupRef}>
          {[
            [-0.44, -0.09, 0.48],
            [0.44, -0.09, 0.48],
            [0.0, -0.09, -0.44],
          ].map((p, i) => (
            <mesh key={i} position={p as [number, number, number]}>
              <cylinderGeometry args={[0.075, 0.082, 0.032, 16]} />
              <meshStandardMaterial color="#0f1116" roughness={0.88} />
            </mesh>
          ))}
        </group>
      </group>

      {/* === 2. Twin Upright Brass Pillar & Trunnion Pivot === */}
      <group position={[0, 0.16, -0.26]}>
        {/* Stepped brass mounting flange */}
        <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.24, 0.28, 0.08, 28]} />
          <meshStandardMaterial color="#c9a23f" metalness={0.88} roughness={0.24} />
        </mesh>
        {/* Main upright brass pillar */}
        <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.105, 0.13, 0.62, 24]} />
          <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* Trunnion pivot hinge at y = 0.66 */}
        <group position={[0, 0.66, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.095, 0.095, 0.28, 24]} />
            <meshStandardMaterial color="#b89132" metalness={0.88} roughness={0.24} />
          </mesh>
          <group ref={leftTrunnionKnobRef} position={[-0.18, 0, 0]}>
            <KnurledWheel position={[0, 0, 0]} radius={0.07} thickness={0.04} ribs={18} />
          </group>
          <group ref={rightTrunnionKnobRef} position={[0.18, 0, 0]}>
            <KnurledWheel position={[0, 0, 0]} radius={0.07} thickness={0.04} ribs={18} />
          </group>
        </group>
      </group>

      {/* === 3. Tilting Upper Assembly (C-Arm, Stage, Mirror, Body Tube, Turret) === */}
      <group position={[0, 0.82, -0.26]} rotation={[tiltRad, 0, 0]}>
        {/* Sweeping Curved Brass C-Arm */}
        <mesh ref={cArmRef} geometry={cArmGeo} position={[0, -0.06, 0.04]} castShadow receiveShadow>
          <meshStandardMaterial color="#d4af37" metalness={0.89} roughness={0.2} />
        </mesh>

        {/* === 3a. Sub-stage Illumination: C-Arm Tailpiece, Upright U-Yoke & Double-Sided Gimbal Mirror === */}
        <group ref={mirrorGroupRef} position={[0, 0, 0]}>
          {/* Anchor collar bolted flush to C-arm bottom */}
          <mesh position={[0, -0.02, 0.04]} castShadow>
            <boxGeometry args={[0.14, 0.12, 0.12]} />
            <meshStandardMaterial color="#b89132" metalness={0.88} roughness={0.24} />
          </mesh>

          {/* Curved brass tailpiece running solidly from C-arm (z=0.04) to optical axis (z=0.34) */}
          <mesh geometry={mirrorStemGeo} castShadow receiveShadow>
            <meshStandardMaterial color="#b89132" metalness={0.88} roughness={0.24} />
          </mesh>

          {/* Vertical pivot stud seated directly into bottom of upright U-yoke */}
          <mesh position={[0, -0.39, 0.34]} castShadow>
            <cylinderGeometry args={[0.03, 0.036, 0.06, 18]} />
            <meshStandardMaterial color="#c9a23f" metalness={0.9} roughness={0.22} />
          </mesh>

          {/* Upright U-Yoke centered strictly on the optical axis (x=0, y=-0.18, z=0.34) */}
          <group position={[0, -0.18, 0.34]}>
            {/* Half-torus brass fork cradle (bottom sits at y = -0.205, docked straight onto pivot stud) */}
            <mesh rotation={[0, 0, Math.PI]} castShadow>
              <torusGeometry args={[0.205, 0.018, 12, 32, Math.PI]} />
              <meshStandardMaterial color="#c9a23f" metalness={0.9} roughness={0.2} />
            </mesh>

            {/* Left & right gimbal pivot pins bridging fork tips (±0.205) to mirror rim (±0.180) */}
            {[-1, 1].map((side) => (
              <group key={side} position={[side * 0.195, 0, 0]}>
                <mesh rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.016, 0.016, 0.055, 16]} />
                  <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.18} />
                </mesh>
                <mesh position={[side * 0.03, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
                  <cylinderGeometry args={[0.026, 0.026, 0.016, 16]} />
                  <meshStandardMaterial color="#a68028" metalness={0.9} roughness={0.22} />
                </mesh>
              </group>
            ))}

            {/* Double-sided Plano / Concave Mirror Disc (tilts inside the fixed U-yoke on side pins) */}
            <group ref={mirrorYokeRef} rotation={[0.48, 0, 0]}>
              <mesh castShadow receiveShadow>
                <cylinderGeometry args={[0.18, 0.18, 0.032, 36]} />
                <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
              </mesh>
              {/* Top face: Plano silvered glass mirror */}
              <mesh position={[0, 0.018, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.165, 36]} />
                <meshStandardMaterial color="#e2e8f0" metalness={0.96} roughness={0.05} />
              </mesh>
              {/* Bottom face: Concave silvered glass mirror (subtle cool tint) */}
              <mesh position={[0, -0.018, 0]} rotation={[Math.PI / 2, 0, 0]}>
                <circleGeometry args={[0.165, 36]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.96} roughness={0.08} />
              </mesh>
            </group>
          </group>
        </group>

        {/* === 3b. Fixed Structural Stage Support Bracket mounted to C-Arm === */}
        <group ref={stageRailRef} position={[0, 0.36, -0.22]}>
          {/* Solid vertical brass gusset plate supporting stationary stage */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.42, 0.08]} />
            <meshStandardMaterial color="#a68028" metalness={0.88} roughness={0.26} />
          </mesh>
          {/* Rear anchor web connecting bracket solidly into C-arm */}
          <mesh position={[0, 0.02, -0.09]} castShadow>
            <boxGeometry args={[0.14, 0.38, 0.14]} />
            <meshStandardMaterial color="#b89132" metalness={0.88} roughness={0.24} />
          </mesh>
        </group>

        {/* === 4. Mechanical Ebonite Stage, Clips, Slide & Abbe Condenser === */}
        <group ref={stageGroupRef} position={[0, 0.38, 0.34]}>
          {/* Rear stage carrier arm + sliding dovetail block riding the vertical rail */}
          <mesh position={[0, -0.015, -0.49]} castShadow>
            <boxGeometry args={[0.24, 0.075, 0.16]} />
            <meshStandardMaterial color="#b89132" metalness={0.88} roughness={0.24} />
          </mesh>
          <mesh position={[0, -0.015, -0.56]} castShadow>
            <boxGeometry args={[0.22, 0.18, 0.1]} />
            <meshStandardMaterial color="#334155" metalness={0.62} roughness={0.34} />
          </mesh>
          {/* Side stage-elevation thumbscrew on right of sliding carriage */}
          <KnurledWheel
            position={[0.14, -0.015, -0.56]}
            radius={0.05}
            thickness={0.032}
            ribs={16}
          />
          {/* Square matte-black stage plate */}
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.88, 0.06, 0.88]} />
            <meshStandardMaterial color="#181c22" metalness={0.28} roughness={0.58} />
          </mesh>
          {/* Brass bevel rim accent */}
          <mesh position={[0, -0.02, 0]}>
            <boxGeometry args={[0.9, 0.018, 0.9]} />
            <meshStandardMaterial color="#b89132" metalness={0.85} roughness={0.28} />
          </mesh>
          {/* Dark center condenser aperture */}
          <mesh position={[0, 0.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.12, 24]} />
            <meshStandardMaterial color="#0b1220" metalness={0.3} roughness={0.3} />
          </mesh>

          {/* Sub-stage Abbe Condenser & Iris Diaphragm */}
          <group ref={condenserGroupRef}>
            <mesh position={[0, -0.1, 0]} castShadow>
              <cylinderGeometry args={[0.19, 0.17, 0.14, 24]} />
              <meshStandardMaterial color="#1f242e" metalness={0.5} roughness={0.4} />
            </mesh>
            <mesh position={[0, -0.14, 0]}>
              <cylinderGeometry args={[0.205, 0.205, 0.025, 24]} />
              <meshStandardMaterial color="#c9a23f" metalness={0.88} roughness={0.24} />
            </mesh>
          </group>

          {/* Twin Brass Spring Stage Clips seated on glass slide */}
          <group ref={clipsGroupRef}>
            {[-0.24, 0.24].map((cx, i) => (
              <group key={i} position={[cx, 0.04, -0.16]}>
                {/* Clip mounting post */}
                <mesh position={[0, 0.008, -0.12]}>
                  <cylinderGeometry args={[0.026, 0.028, 0.05, 14]} />
                  <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
                </mesh>
                {/* Curved spring blade pressing down onto slide surface */}
                <mesh position={[0, 0.006, 0.05]} rotation={[0.04, 0, 0]}>
                  <boxGeometry args={[0.042, 0.01, 0.36]} />
                  <meshStandardMaterial color="#e0be53" metalness={0.9} roughness={0.18} />
                </mesh>
              </group>
            ))}
          </group>

          {/* Glass Specimen Slide flush on stage top (y = 0.030 + 0.007 = 0.037) */}
          <mesh ref={slideMeshRef} position={[0, 0.037, 0.02]} castShadow>
            <boxGeometry args={[0.56, 0.014, 0.26]} />
            <meshStandardMaterial
              map={slideTexture}
              color="#e0f2fe"
              transparent
              opacity={0.96}
              roughness={0.16}
              metalness={0.12}
            />
          </mesh>
        </group>

        {/* === 5. Focus Rack Housing & Dual Coarse/Fine Knurled Wheels (aligned y = 1.62) === */}
        <group ref={focusHousingRef} position={[0, 1.62, -0.32]}>
          {/* Rack-and-pinion brass carriage block */}
          <mesh position={[0, 0, 0.1]} castShadow>
            <boxGeometry args={[0.24, 0.56, 0.26]} />
            <meshStandardMaterial color="#b89132" metalness={0.88} roughness={0.24} />
          </mesh>
          {/* Large dual coarse-focus wheels */}
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.042, 0.042, 0.56, 16]} />
            <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.2} />
          </mesh>
          <group ref={coarseLeftRef} position={[-0.29, 0.04, 0.02]}>
            <KnurledWheel
              position={[0, 0, 0]}
              radius={0.21}
              thickness={0.075}
              ribs={32}
              showRotationMarker
            />
          </group>
          <group ref={coarseRightRef} position={[0.29, 0.04, 0.02]}>
            <KnurledWheel
              position={[0, 0, 0]}
              radius={0.21}
              thickness={0.075}
              ribs={32}
              showRotationMarker
            />
          </group>
        </group>

        {/* === 5b. Connecting Rack-and-Pinion Bridge & Clamping Collar (aligned y = 1.62) === */}
        <group ref={tubeBracketRef} position={[0, 1.62, 0]}>
          {/* Machined dovetail slide plate facing the focus rack housing */}
          <mesh position={[0, 0, -0.06]} castShadow>
            <boxGeometry args={[0.16, 0.62, 0.06]} />
            <meshStandardMaterial color="#a68028" metalness={0.88} roughness={0.26} />
          </mesh>

          {/* Vertical toothed rack strip engaging the coarse focus pinion */}
          {Array.from({ length: 10 }, (_, i) => (
            <mesh key={i} position={[0, -0.22 + i * 0.05, -0.098]}>
              <boxGeometry args={[0.11, 0.022, 0.022]} />
              <meshStandardMaterial color="#c9a23f" metalness={0.9} roughness={0.22} />
            </mesh>
          ))}

          {/* Solid horizontal bridge arm spanning the gap from rack to optical tube */}
          <mesh position={[0, 0.06, 0.07]} castShadow receiveShadow>
            <boxGeometry args={[0.14, 0.24, 0.28]} />
            <meshStandardMaterial color="#c9a23f" metalness={0.88} roughness={0.22} />
          </mesh>

          {/* Wrap-around brass clamping collar hugging the optical body tube */}
          <mesh position={[0, 0.06, 0.34]} castShadow receiveShadow>
            <cylinderGeometry args={[0.205, 0.205, 0.24, 36]} />
            <meshStandardMaterial color="#b89132" metalness={0.9} roughness={0.22} />
          </mesh>
          <mesh position={[0, 0.18, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.195, 0.015, 10, 36]} />
            <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, -0.06, 0.34]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.195, 0.015, 10, 36]} />
            <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.18} />
          </mesh>
          {/* Collar locking thumbscrew on right side */}
          <KnurledWheel
            position={[0.24, 0.06, 0.34]}
            radius={0.055}
            thickness={0.032}
            ribs={16}
          />
        </group>

        {/* === 6. Moving Optical Body Tube, Drawtube, Eyepiece & Revolving Turret === */}
        <group ref={upperTubeRef} position={[0, 1.68, 0.34]}>
          {/* Main lacquered brass optical body tube */}
          <mesh position={[0, 0, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.165, 0.175, 1.18, 36]} />
            <meshStandardMaterial color="#d9b546" metalness={0.9} roughness={0.16} />
          </mesh>
          {/* Decorative machined lathe rings */}
          {[-0.48, 0.0, 0.48].map((ry, i) => (
            <mesh key={i} position={[0, ry, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.172, 0.015, 10, 36]} />
              <meshStandardMaterial color="#b08826" metalness={0.92} roughness={0.22} />
            </mesh>
          ))}

          {/* Upper telescoping drawtube */}
          <mesh ref={drawtubeRef} position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.125, 0.132, 0.38, 32]} />
            <meshStandardMaterial color="#e3c565" metalness={0.92} roughness={0.14} />
          </mesh>

          {/* Ocular / Eyepiece Flange & Black Ebonite Eye Cup */}
          <group ref={eyepieceGroupRef}>
            <mesh position={[0, 0.94, 0]} castShadow>
              <cylinderGeometry args={[0.155, 0.125, 0.09, 32]} />
              <meshStandardMaterial color="#181c22" metalness={0.35} roughness={0.42} />
            </mesh>
            <mesh position={[0, 1.0, 0]}>
              <cylinderGeometry args={[0.165, 0.155, 0.06, 32]} />
              <meshStandardMaterial color="#111419" metalness={0.3} roughness={0.5} />
            </mesh>
            {/* Recessed coated blue-green ocular lens */}
            <mesh position={[0, 1.032, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.1, 24]} />
              <meshPhysicalMaterial
                color="#7dd3fc"
                metalness={0.15}
                roughness={0.04}
                clearcoat={1}
                ior={1.52}
              />
            </mesh>
          </group>

          {/* Lower Tapered Tube Adapter & Revolving Turret Assembly */}
          <group ref={turretAssemblyRef}>
            <mesh position={[0, -0.66, 0]} castShadow>
              <cylinderGeometry args={[0.168, 0.115, 0.16, 32]} />
              <meshStandardMaterial color="#c49a31" metalness={0.9} roughness={0.2} />
            </mesh>

            {/* Revolving Triple Objective Nosepiece (Turret) */}
            <group ref={turretRef} position={[0, -0.78, 0]}>
            {/* Sloped turret dome plate */}
            <mesh castShadow>
              <cylinderGeometry args={[0.145, 0.175, 0.08, 32]} />
              <meshStandardMaterial color="#181c22" metalness={0.55} roughness={0.36} />
            </mesh>
            {/* Brass turret grip ring */}
            <mesh position={[0, -0.015, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.168, 0.014, 10, 32]} />
              <meshStandardMaterial color="#d4af37" metalness={0.92} roughness={0.18} />
            </mesh>

            {/* 3 Objective Lenses: 4x (Red), 10x (Yellow), 40x (Blue) */}
            <ObjectiveLens angleRad={0} length={0.18} bandColor="#dc2626" radius={0.052} />
            <ObjectiveLens
              angleRad={(Math.PI * 2) / 3}
              length={0.26}
              bandColor="#eab308"
              radius={0.054}
            />
            <ObjectiveLens
              angleRad={(Math.PI * 4) / 3}
              length={0.34}
              bandColor="#2563eb"
              radius={0.058}
            />
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
