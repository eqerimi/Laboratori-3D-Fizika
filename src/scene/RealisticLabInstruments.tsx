import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { formatDecimalSq } from '../physics/photoelectric';
import { createPowerSupplyFaceplateTexture } from './labTextures';

/** Reusable 4mm Banana Socket + Optional Inserted Shrouded Banana Plug */
export function BananaTerminal({
  position,
  rotation = [Math.PI / 2, 0, 0],
  socketColor,
  plugColor,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  socketColor: string;
  plugColor?: string;
}) {
  return (
    <group position={position} rotation={rotation}>
      {/* Brass hex nut washer */}
      <mesh position={[0, 0.008, 0]}>
        <cylinderGeometry args={[0.048, 0.048, 0.016, 6]} />
        <meshStandardMaterial color="#d4af37" metalness={0.85} roughness={0.25} />
      </mesh>
      {/* Insulated socket collar */}
      <mesh position={[0, 0.032, 0]}>
        <cylinderGeometry args={[0.04, 0.042, 0.045, 20]} />
        <meshStandardMaterial color={socketColor} roughness={0.35} metalness={0.1} />
      </mesh>
      {/* Inner 4mm bore */}
      <mesh position={[0, 0.055, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 0.005, 16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} />
      </mesh>
      {/* Inserted banana plug boot if wired */}
      {plugColor && (
        <group position={[0, 0.095, 0]}>
          <mesh>
            <cylinderGeometry args={[0.032, 0.038, 0.1, 18]} />
            <meshStandardMaterial color={plugColor} roughness={0.45} metalness={0.08} />
          </mesh>
          {/* Strain-relief boot taper */}
          <mesh position={[0, 0.07, 0]}>
            <cylinderGeometry args={[0.022, 0.031, 0.05, 16]} />
            <meshStandardMaterial color={plugColor} roughness={0.55} />
          </mesh>
        </group>
      )}
    </group>
  );
}

/** Knurled Rotary Instrument Knob with Pointer Line */
export function RotaryKnob({
  position,
  angleRad = 0,
  radius = 0.075,
}: {
  position: [number, number, number];
  angleRad?: number;
  radius?: number;
}) {
  return (
    <group position={position} rotation={[Math.PI / 2, 0, 0]}>
      {/* Skirt base */}
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry args={[radius * 1.12, radius * 1.18, 0.022, 24]} />
        <meshStandardMaterial color="#1e293b" roughness={0.5} metalness={0.2} />
      </mesh>
      {/* Rotating body + pointer */}
      <group rotation={[0, -angleRad, 0]}>
        <mesh position={[0, 0.048, 0]}>
          <cylinderGeometry args={[radius * 0.96, radius, 0.062, 24]} />
          <meshStandardMaterial color="#334155" roughness={0.42} metalness={0.35} />
        </mesh>
        {/* Brushed aluminum cap */}
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[radius * 0.78, radius * 0.78, 0.006, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* White indicator line */}
        <mesh position={[0, 0.084, -radius * 0.45]}>
          <boxGeometry args={[0.014, 0.006, radius * 0.55]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      </group>
    </group>
  );
}

/** 1. Realistic Benchtop Regulated DC Power Supply */
export function BenchPowerSupply3D({
  position,
  voltageV,
  currentA,
  polarity,
  children,
}: {
  position: [number, number, number];
  voltageV: number;
  currentA: number;
  polarity: 1 | -1;
  children?: React.ReactNode;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 300;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deep smoked-acrylic LED window
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Inner metallic frame
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    // Divider line
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(20, 148);
    ctx.lineTo(canvas.width - 20, 148);
    ctx.stroke();

    // Top Row: Red/Orange 7-segment style Voltage LED
    const isPowered = currentA > 0.01;
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 22px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('VOLTAGE', 28, 42);

    // CV LED dot
    ctx.fillStyle = isPowered ? '#22c55e' : '#14532d';
    ctx.beginPath();
    ctx.arc(28, 95, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('CV', 44, 96);

    ctx.textAlign = 'right';
    ctx.fillStyle = isPowered ? '#fb7185' : '#4c1d24';
    ctx.shadowColor = isPowered ? '#f43f5e' : 'transparent';
    ctx.shadowBlur = isPowered ? 16 : 0;
    ctx.font = 'bold 82px "Consolas", "Courier New", monospace';
    ctx.fillText(`${formatDecimalSq(voltageV, 1)} V`, canvas.width - 28, 86);
    ctx.shadowBlur = 0;

    // Bottom Row: Emerald Current LED
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 22px "Inter", system-ui, sans-serif';
    ctx.fillText('CURRENT', 28, 182);

    // Polarity status pill
    ctx.fillStyle = polarity === 1 ? '#064e3b' : '#78350f';
    ctx.fillRect(22, 214, 132, 36);
    ctx.fillStyle = polarity === 1 ? '#6ee7b7' : '#fde68a';
    ctx.font = 'bold 21px system-ui, sans-serif';
    ctx.fillText(polarity === 1 ? 'POL + → −' : 'POL − → +', 32, 232);

    ctx.textAlign = 'right';
    ctx.fillStyle = isPowered ? '#34d399' : '#133a2c';
    ctx.shadowColor = isPowered ? '#10b981' : 'transparent';
    ctx.shadowBlur = isPowered ? 16 : 0;
    ctx.font = 'bold 82px "Consolas", "Courier New", monospace';
    ctx.fillText(`${formatDecimalSq(currentA, 1)} A`, canvas.width - 28, 228);
    ctx.shadowBlur = 0;

    texture.needsUpdate = true;
  }, [canvas, texture, voltageV, currentA, polarity]);

  useEffect(() => () => texture.dispose(), [texture]);

  const faceplateTexture = useMemo(() => createPowerSupplyFaceplateTexture(), []);
  useEffect(() => () => faceplateTexture.dispose(), [faceplateTexture]);

  // Knob rotation from -2.1 rad to +2.1 rad for 0..5 A
  const currentKnobAngle = -2.1 + (currentA / 5) * 4.2;
  const voltageKnobAngle = -2.1 + Math.min(1, voltageV / 14) * 4.2;

  return (
    <group position={position}>
      {/* 4 Rubber Bench Feet */}
      {[
        [-0.58, 0.03, -0.45],
        [0.58, 0.03, -0.45],
        [-0.58, 0.03, 0.45],
        [0.58, 0.03, 0.45],
      ].map((p, idx) => (
        <mesh key={idx} position={p as [number, number, number]} castShadow>
          <cylinderGeometry args={[0.07, 0.08, 0.06, 16]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
      ))}

      {/* Sheet-metal outer enclosure */}
      <mesh position={[0, 0.58, -0.04]} castShadow receiveShadow>
        <boxGeometry args={[1.42, 1.04, 1.12]} />
        <meshStandardMaterial color="#1e3a5f" roughness={0.48} metalness={0.38} />
      </mesh>

      {/* Side cooling louver slots */}
      {[-0.715, 0.715].map((sideX, sIdx) =>
        [0.36, 0.48, 0.6, 0.72, 0.84].map((y, lIdx) => (
          <mesh key={`${sIdx}-${lIdx}`} position={[sideX, y, -0.08]}>
            <boxGeometry args={[0.012, 0.045, 0.68]} />
            <meshStandardMaterial color="#0f172a" roughness={0.8} />
          </mesh>
        ))
      )}

      {/* Top carrying handle */}
      <group position={[0, 1.13, -0.02]}>
        <mesh position={[-0.36, 0, 0]}>
          <boxGeometry args={[0.06, 0.06, 0.14]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0.36, 0, 0]}>
          <boxGeometry args={[0.06, 0.06, 0.14]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.035, 0]}>
          <boxGeometry args={[0.78, 0.04, 0.1]} />
          <meshStandardMaterial color="#1e293b" roughness={0.7} />
        </mesh>
      </group>

      {/* Molded Light-Grey Front Instrument Bezel */}
      <mesh position={[0, 0.58, 0.54]} castShadow>
        <boxGeometry args={[1.46, 1.08, 0.07]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.38} metalness={0.12} />
      </mesh>
      {/* Inner recessed brushed-aluminum silkscreened faceplate */}
      <mesh position={[0, 0.58, 0.576]}>
        <boxGeometry args={[1.36, 0.98, 0.01]} />
        <meshStandardMaterial map={faceplateTexture} roughness={0.38} metalness={0.28} />
      </mesh>

      {/* Top-Left: Smoked LED Display Window */}
      <mesh position={[-0.18, 0.76, 0.585]}>
        <planeGeometry args={[0.88, 0.5]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>

      {/* Top-Right: Coarse/Fine Voltage & Current Rotary Knobs */}
      <RotaryKnob position={[0.46, 0.88, 0.58]} angleRad={voltageKnobAngle} radius={0.078} />
      <RotaryKnob position={[0.46, 0.62, 0.58]} angleRad={currentKnobAngle} radius={0.078} />

      {/* Bottom-Left: Illuminated Red Power Rocker Switch */}
      <group position={[-0.5, 0.26, 0.585]}>
        <mesh>
          <boxGeometry args={[0.15, 0.2, 0.03]} />
          <meshStandardMaterial color="#1e293b" roughness={0.5} />
        </mesh>
        <mesh rotation={[currentA > 0.01 ? -0.22 : 0.22, 0, 0]} position={[0, 0, 0.018]}>
          <boxGeometry args={[0.11, 0.15, 0.03]} />
          <meshStandardMaterial
            color="#ef4444"
            emissive="#dc2626"
            emissiveIntensity={currentA > 0.01 ? 0.9 : 0.08}
            roughness={0.3}
          />
        </mesh>
      </group>

      {/* Bottom-Center: Metallic Polarity Reversing Toggle Switch */}
      <group position={[-0.22, 0.26, 0.585]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.045, 0.045, 0.03, 6]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.25} />
        </mesh>
        <group rotation={[0, 0, polarity === 1 ? 0.42 : -0.42]}>
          <mesh position={[0, 0.05, 0.04]} rotation={[Math.PI / 3, 0, 0]}>
            <cylinderGeometry args={[0.016, 0.024, 0.11, 14]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.15} />
          </mesh>
        </group>
      </group>

      {/* Bottom-Right: Red (+), Green (GND), Black (−) 4mm Banana Terminals */}
      <BananaTerminal
        position={[0.08, 0.24, 0.58]}
        socketColor="#dc2626"
        plugColor={polarity === 1 ? '#dc2626' : '#1e293b'}
      />
      <BananaTerminal position={[0.28, 0.24, 0.58]} socketColor="#16a34a" />
      <BananaTerminal
        position={[0.48, 0.24, 0.58]}
        socketColor="#1e293b"
        plugColor={polarity === 1 ? '#1e293b' : '#dc2626'}
      />

      {children}
    </group>
  );
}

/** 2. Classroom Sloped-Front Moving-Coil & Digital Ammeter */
export function SlopedBenchAmmeter3D({
  position,
  currentA,
  children,
}: {
  position: [number, number, number];
  currentA: number;
  children?: React.ReactNode;
}) {
  const needleRef = useRef<THREE.Group>(null);
  const needlePhysics = useRef({ angle: 0, vel: 0 });

  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 384;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Crisp white analog scale plate
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer frame border
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    const cx = canvas.width / 2;
    const cy = 320;
    const rArc = 225;
    const startAng = -Math.PI / 2 - 0.72; // -41.2 deg from vertical
    const endAng = -Math.PI / 2 + 0.72;

    // Anti-parallax mirror arc band
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, rArc - 24, startAng, endAng);
    ctx.stroke();

    // Main scale arc
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, rArc, startAng, endAng);
    ctx.stroke();

    // Ticks from 0 to 5 A (every 0.2 A = 25 subdivisions)
    for (let step = 0; step <= 25; step++) {
      const frac = step / 25;
      const a = startAng + frac * (endAng - startAng);
      const isMajor = step % 5 === 0;
      const innerR = isMajor ? rArc - 22 : rArc - 11;
      const outerR = rArc + 2;

      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = isMajor ? 3.5 : 1.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
      ctx.lineTo(cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR);
      ctx.stroke();

      if (isMajor) {
        const val = step / 5;
        const labelR = rArc + 26;
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px "Inter", system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(`${val}`, cx + Math.cos(a) * labelR, cy + Math.sin(a) * labelR);
      }
    }

    // Meter symbol "A" & DC bar
    ctx.fillStyle = '#1e293b';
    ctx.font = 'bold 46px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A', cx, 198);
    ctx.fillRect(cx - 24, 224, 48, 4);

    // Small class & range markings
    ctx.fillStyle = '#64748b';
    ctx.font = '600 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('DC · Kl. 1.5', 28, 34);

    // Embedded sub-digital LCD box at top-right of dial (completely clear of front banana jacks)
    ctx.fillStyle = '#0b1f17';
    ctx.fillRect(canvas.width - 170, 18, 148, 52);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.strokeRect(canvas.width - 170, 18, 148, 52);

    ctx.fillStyle = '#34d399';
    ctx.font = 'bold 32px "Consolas", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(`${formatDecimalSq(currentA, 1)} A`, canvas.width - 32, 46);

    texture.needsUpdate = true;
  }, [canvas, texture, currentA]);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.04);
    // Map 0..5 A to +0.72 .. -0.72 Z rotation (clockwise deflection to the right)
    const target = 0.72 - (Math.min(5, Math.max(0, currentA)) / 5) * 1.44;
    const diff = target - needlePhysics.current.angle;
    needlePhysics.current.vel += (diff * 48 - needlePhysics.current.vel * 8.5) * dt;
    needlePhysics.current.angle += needlePhysics.current.vel * dt;

    if (needleRef.current) {
      needleRef.current.rotation.z = needlePhysics.current.angle;
    }
  });

  // Sloped face angle (~26 deg backward tilt)
  const faceTilt = -0.44;

  return (
    <group position={position}>
      {/* Rubber feet */}
      {[
        [-0.48, 0.025, -0.38],
        [0.48, 0.025, -0.38],
        [-0.48, 0.025, 0.42],
        [0.48, 0.025, 0.42],
      ].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]}>
          <cylinderGeometry args={[0.055, 0.065, 0.05, 14]} />
          <meshStandardMaterial color="#0f172a" roughness={0.85} />
        </mesh>
      ))}

      {/* Lower dark terminal deck */}
      <mesh position={[0, 0.14, 0.04]} castShadow receiveShadow>
        <boxGeometry args={[1.14, 0.2, 0.96]} />
        <meshStandardMaterial color="#1e293b" roughness={0.48} metalness={0.22} />
      </mesh>

      {/* Upper light-grey instrument body */}
      <mesh position={[0, 0.48, -0.1]} castShadow receiveShadow>
        <boxGeometry args={[1.12, 0.56, 0.64]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.38} metalness={0.12} />
      </mesh>

      {/* Sloped Front Meter Assembly */}
      <group position={[0, 0.5, 0.24]} rotation={[faceTilt, 0, 0]}>
        {/* Dark meter bezel */}
        <mesh castShadow>
          <boxGeometry args={[1.08, 0.66, 0.08]} />
          <meshStandardMaterial color="#1e293b" roughness={0.4} metalness={0.2} />
        </mesh>

        {/* Analog + Digital Dial Face */}
        <mesh position={[0, 0.02, 0.042]}>
          <planeGeometry args={[0.96, 0.56]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>

        {/* Physical Moving 3D Red Needle pivoting from bottom-center of dial */}
        <group ref={needleRef} position={[0, -0.18, 0.048]}>
          <mesh position={[0, 0.19, 0]}>
            <boxGeometry args={[0.012, 0.36, 0.004]} />
            <meshStandardMaterial color="#dc2626" roughness={0.3} />
          </mesh>
          {/* Center pivot cap & zero-adjust screw */}
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.042, 0.042, 0.016, 20]} />
            <meshStandardMaterial color="#0f172a" roughness={0.4} metalness={0.4} />
          </mesh>
        </group>

        {/* Protective clear glass window */}
        <mesh position={[0, 0.02, 0.056]}>
          <planeGeometry args={[0.98, 0.58]} />
          <meshPhysicalMaterial
            color="#ffffff"
            transparent
            opacity={0.14}
            roughness={0.05}
            clearcoat={1}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Front Deck 4mm Banana Jacks angled forward so plugs never obstruct the meter dial */}
      <BananaTerminal
        position={[-0.32, 0.16, 0.48]}
        rotation={[Math.PI / 2.4, 0, 0]}
        socketColor="#0f172a"
        plugColor="#1e293b"
      />
      <BananaTerminal
        position={[0.0, 0.16, 0.48]}
        rotation={[Math.PI / 2.4, 0, 0]}
        socketColor="#2563eb"
      />
      <BananaTerminal
        position={[0.32, 0.16, 0.48]}
        rotation={[Math.PI / 2.4, 0, 0]}
        socketColor="#dc2626"
        plugColor="#1e293b"
      />

      {children}
    </group>
  );
}

/** 3. Realistic Tilted Benchtop Digital Teslameter (Gaussmeter) + BNC Connector */
export function DigitalTeslameter3D({
  position,
  fieldMt,
  polarity,
  children,
}: {
  position: [number, number, number];
  fieldMt: number;
  polarity: 1 | -1;
  children?: React.ReactNode;
}) {
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 340;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { canvas: c, texture: t };
  }, []);

  useEffect(() => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Backlit scientific ice-blue/slate LCD
    ctx.fillStyle = '#0c1e2e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    // Top status bar
    ctx.fillStyle = '#7dd3fc';
    ctx.font = 'bold 21px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('DC · HALL PROBE', 24, 34);

    // Pole indicator badge
    const active = fieldMt > 0.01;
    ctx.textAlign = 'right';
    ctx.fillStyle = !active ? '#64748b' : polarity === 1 ? '#fca5a5' : '#93c5fd';
    ctx.fillText(!active ? 'ZERO' : polarity === 1 ? 'POLE: N' : 'POLE: S', canvas.width - 24, 34);

    // Main Magnetic Flux Density Readout
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.shadowColor = '#0ea5e9';
    ctx.shadowBlur = 14;
    ctx.font = 'bold 88px "Consolas", "Courier New", monospace';
    ctx.fillText(`${formatDecimalSq(fieldMt, 2)}`, canvas.width * 0.44, 152);
    ctx.shadowBlur = 0;

    ctx.font = 'bold 42px "Inter", system-ui, sans-serif';
    ctx.fillStyle = '#bae6fd';
    ctx.fillText('mT', canvas.width * 0.85, 162);

    // Bottom live bar-graph scale (0..40 mT)
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748b';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.fillText('0', 26, 252);
    ctx.textAlign = 'right';
    ctx.fillText('40 mT', canvas.width - 26, 252);

    const segments = 24;
    const filled = Math.round(Math.min(1, fieldMt / 40) * segments);
    const barStartX = 26;
    const segW = (canvas.width - 52) / segments;
    for (let s = 0; s < segments; s++) {
      ctx.fillStyle = s < filled ? '#38bdf8' : '#162d42';
      ctx.fillRect(barStartX + s * segW + 2, 272, segW - 5, 34);
    }

    texture.needsUpdate = true;
  }, [canvas, texture, fieldMt, polarity]);

  useEffect(() => () => texture.dispose(), [texture]);

  // Tilted upright at ~65 degrees on its fold-out bench stand
  const standTilt = -0.38;

  return (
    <group position={position}>
      {/* Rear fold-out bail stand resting on bench */}
      <mesh position={[0, 0.34, -0.22]} rotation={[0.42, 0, 0]} castShadow>
        <boxGeometry args={[0.68, 0.72, 0.04]} />
        <meshStandardMaterial color="#334155" roughness={0.55} metalness={0.35} />
      </mesh>
      {/* Stand rubber bottom bar */}
      <mesh position={[0, 0.03, -0.36]}>
        <boxGeometry args={[0.72, 0.05, 0.08]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} />
      </mesh>

      {/* Main Tilted Handheld/Benchtop Unit */}
      <group position={[0, 0.52, 0.02]} rotation={[standTilt, 0, 0]}>
        {/* Rugged dark protective rubberized holster */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.94, 1.02, 0.24]} />
          <meshStandardMaterial color="#1e293b" roughness={0.68} metalness={0.12} />
        </mesh>

        {/* Inner brushed silver-grey faceplate */}
        <mesh position={[0, 0, 0.122]}>
          <boxGeometry args={[0.84, 0.92, 0.015]} />
          <meshStandardMaterial color="#dbe2ec" roughness={0.35} metalness={0.22} />
        </mesh>

        {/* Recessed LCD Screen */}
        <mesh position={[0, 0.16, 0.132]}>
          <planeGeometry args={[0.74, 0.48]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>

        {/* Tactile Membrane Keypad Buttons (POWER, ZERO, HOLD, RANGE) */}
        {[
          { x: -0.25, y: -0.2, color: '#dc2626' },
          { x: -0.08, y: -0.2, color: '#2563eb' },
          { x: 0.09, y: -0.2, color: '#475569' },
          { x: 0.26, y: -0.2, color: '#475569' },
        ].map((b, idx) => (
          <mesh key={idx} position={[b.x, b.y, 0.138]}>
            <boxGeometry args={[0.12, 0.085, 0.02]} />
            <meshStandardMaterial color={b.color} roughness={0.4} />
          </mesh>
        ))}

        {/* Bottom brand/model stripe */}
        <mesh position={[0, -0.35, 0.132]}>
          <boxGeometry args={[0.72, 0.07, 0.008]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>

        {/* Top Coaxial BNC / DIN Probe Connector + Strain Relief Boot */}
        <group position={[-0.22, 0.56, 0]}>
          <mesh>
            <cylinderGeometry args={[0.048, 0.048, 0.1, 18]} />
            <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.2} />
          </mesh>
          <mesh position={[0, 0.09, 0]}>
            <cylinderGeometry args={[0.032, 0.044, 0.1, 16]} />
            <meshStandardMaterial color="#0284c7" roughness={0.5} />
          </mesh>
        </group>
      </group>

      {children}
    </group>
  );
}

/** 4. Realistic Spun-Brass Magnetic Pocket Compass with Detailed Rose Dial */
export function DetailedCompass3D({
  position,
  coilX,
  fieldMt,
  polarity,
  children,
}: {
  position: [number, number, number];
  coilX: number;
  fieldMt: number;
  polarity: 1 | -1;
  children?: React.ReactNode;
}) {
  const needleGroupRef = useRef<THREE.Group>(null);
  const angleState = useRef({ angle: 0, vel: 0 });
  const angleToCoil = Math.atan2(0 - position[2], coilX - position[0]);

  const { texture } = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    const cx = 256;
    const cy = 256;

    // Warm ivory dial background
    ctx.fillStyle = '#fdfbf7';
    ctx.beginPath();
    ctx.arc(cx, cy, 250, 0, Math.PI * 2);
    ctx.fill();

    // Outer degree ring
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, 232, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 206, 0, Math.PI * 2);
    ctx.stroke();

    // Degree ticks every 5 deg
    for (let deg = 0; deg < 360; deg += 5) {
      const r = (deg * Math.PI) / 180;
      const major = deg % 30 === 0;
      const r1 = major ? 206 : 218;
      const r2 = 232;
      ctx.strokeStyle = deg === 0 ? '#dc2626' : '#1e293b';
      ctx.lineWidth = major ? 3.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.sin(r) * r1, cy - Math.cos(r) * r1);
      ctx.lineTo(cx + Math.sin(r) * r2, cy - Math.cos(r) * r2);
      ctx.stroke();
    }

    // 8-point compass rose star
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const len = i % 2 === 0 ? 132 : 88;
      ctx.fillStyle = i === 0 ? 'rgba(220, 38, 38, 0.22)' : 'rgba(100, 116, 139, 0.22)';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(a - 0.18) * 28, cy - Math.cos(a - 0.18) * 28);
      ctx.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len);
      ctx.lineTo(cx + Math.sin(a + 0.18) * 28, cy - Math.cos(a + 0.18) * 28);
      ctx.closePath();
      ctx.fill();
    }

    // Cardinal letters (N, E, S, W)
    const cardinals = [
      { label: 'N', ang: 0, color: '#dc2626' },
      { label: 'E', ang: Math.PI / 2, color: '#0f172a' },
      { label: 'S', ang: Math.PI, color: '#0f172a' },
      { label: 'W', ang: (3 * Math.PI) / 2, color: '#0f172a' },
    ];
    ctx.font = 'bold 42px "Georgia", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const cd of cardinals) {
      ctx.fillStyle = cd.color;
      ctx.fillText(cd.label, cx + Math.sin(cd.ang) * 168, cy - Math.cos(cd.ang) * 168);
    }

    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return { texture: t };
  }, []);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.04);
    const targetAngle =
      fieldMt < 0.015
        ? 0
        : polarity === 1
          ? -angleToCoil + Math.PI / 2
          : -angleToCoil - Math.PI / 2;

    let diff = ((targetAngle - angleState.current.angle + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (diff < -Math.PI) diff += Math.PI * 2;

    angleState.current.vel += (diff * 36 - angleState.current.vel * 5.2) * dt;
    angleState.current.angle += angleState.current.vel * dt;

    if (needleGroupRef.current) {
      needleGroupRef.current.rotation.y = angleState.current.angle;
    }
  });

  return (
    <group position={position}>
      {/* Spun-brass cylindrical outer bowl */}
      <mesh position={[0, 0.06, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.42, 0.44, 0.12, 36]} />
        <meshStandardMaterial color="#c28e2b" metalness={0.86} roughness={0.24} />
      </mesh>
      {/* Upper brass bezel lip */}
      <mesh position={[0, 0.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.405, 0.022, 14, 36]} />
        <meshStandardMaterial color="#d4af37" metalness={0.9} roughness={0.18} />
      </mesh>
      {/* Pocket compass brass loop ring at back */}
      <mesh position={[0, 0.065, -0.47]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.065, 0.014, 10, 24]} />
        <meshStandardMaterial color="#d4af37" metalness={0.88} roughness={0.22} />
      </mesh>

      {/* Printed Compass Rose Dial */}
      <mesh position={[0, 0.102, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.385, 36]} />
        <meshStandardMaterial map={texture} roughness={0.55} />
      </mesh>

      {/* Diamond-shaped Magnetic Needle */}
      <group ref={needleGroupRef} position={[0, 0.122, 0]}>
        {/* Crimson North blade */}
        <mesh position={[0, 0, -0.145]} rotation={[-Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.044, 0.29, 4]} />
          <meshStandardMaterial color="#dc2626" roughness={0.25} metalness={0.25} />
        </mesh>
        {/* Blued-steel South blade */}
        <mesh position={[0, 0, 0.145]} rotation={[Math.PI / 2, 0, 0]}>
          <coneGeometry args={[0.044, 0.29, 4]} />
          <meshStandardMaterial color="#334155" roughness={0.28} metalness={0.75} />
        </mesh>
        {/* Turned-brass center jewel bearing */}
        <mesh>
          <cylinderGeometry args={[0.038, 0.042, 0.028, 20]} />
          <meshStandardMaterial color="#eab308" metalness={0.92} roughness={0.16} />
        </mesh>
      </group>

      {/* Domed Glass Crystal */}
      <mesh position={[0, 0.142, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.395, 36]} />
        <meshPhysicalMaterial
          color="#f0f9ff"
          transparent
          opacity={0.2}
          roughness={0.05}
          clearcoat={1}
          depthWrite={false}
        />
      </mesh>

      {children}
    </group>
  );
}
