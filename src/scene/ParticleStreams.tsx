import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useLabStore } from '../store/useLabStore';
import { computePhotoelectric } from '../physics/photoelectric';

const MAX_PHOTONS = 36;
const MAX_ELECTRONS = 70;

const LAMP_EXIT_X = -2.18;
const CATHODE_X = 0.72;
const ANODE_X = -0.82;
const TUBE_Y = 0.78;

interface ElectronParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  active: boolean;
  life: number;
}

export function ParticleStreams() {
  const photonRef = useRef<THREE.InstancedMesh>(null);
  const electronRef = useRef<THREE.InstancedMesh>(null);
  const haloRef = useRef<THREE.InstancedMesh>(null);

  const dummy = useMemo(() => new THREE.Object3D(), []);
  const photonColor = useMemo(() => new THREE.Color(), []);

  // Pre-seeded photon phases
  const photonSeeds = useMemo(
    () =>
      Array.from({ length: MAX_PHOTONS }, (_, i) => ({
        offset: i / MAX_PHOTONS,
        radialY: Math.sin(i * 12.9898) * 0.055,
        radialZ: Math.cos(i * 78.233) * 0.055,
      })),
    []
  );

  const photonClock = useRef(0);

  // Electron pool (pre-seeded across the tube so electrons are visible immediately)
  const electrons = useRef<ElectronParticle[]>(
    Array.from({ length: MAX_ELECTRONS }, (_, i) => {
      const t = i / 28;
      const seeded = i < 28;
      const angle = (i * 2.39996) % (Math.PI * 2);
      const radius = (0.06 + ((i * 7) % 10) * 0.02);
      return {
        x: seeded ? CATHODE_X - 0.05 - t * (CATHODE_X - ANODE_X) : CATHODE_X,
        y: TUBE_Y + Math.cos(angle) * radius,
        z: Math.sin(angle) * radius,
        vx: -1.35,
        vy: 0,
        vz: 0,
        active: seeded,
        life: seeded ? t * 1.1 : 0,
      };
    })
  );

  const spawnAccumulator = useRef(0);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    photonClock.current += dt * 0.68;

    const state = useLabStore.getState();
    const phys = computePhotoelectric(
      state.materialId,
      state.wavelengthNm,
      state.intensityPct,
      state.anodeVoltageV
    );

    // 1. Update Photons (evenly spaced along the beam)
    const pMesh = photonRef.current;
    if (pMesh) {
      photonColor.set(phys.wavelengthColor);
      const activeCount = Math.max(
        state.intensityPct > 0 ? 4 : 0,
        Math.round((state.intensityPct / 100) * 26)
      );

      for (let i = 0; i < MAX_PHOTONS; i++) {
        if (i < activeCount) {
          const phase = (photonClock.current + i / activeCount) % 1;
          const x = LAMP_EXIT_X + phase * (CATHODE_X - LAMP_EXIT_X);
          const waveOffset = Math.sin(phase * Math.PI * 6 + i) * 0.02;
          dummy.position.set(
            x,
            TUBE_Y + photonSeeds[i].radialY + waveOffset,
            photonSeeds[i].radialZ
          );
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          pMesh.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.position.set(0, -100, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          pMesh.setMatrixAt(i, dummy.matrix);
        }
      }
      pMesh.instanceMatrix.needsUpdate = true;
      (pMesh.material as THREE.MeshStandardMaterial).color.copy(photonColor);
      (pMesh.material as THREE.MeshStandardMaterial).emissive.copy(photonColor);
    }

    // 2. Update Electrons
    const eMesh = electronRef.current;
    const hMesh = haloRef.current;
    if (!eMesh || !hMesh) return;

    const pool = electrons.current;
    const tubeLength = CATHODE_X - ANODE_X; // 1.54

    // Acceleration in -x direction proportional to anodeVoltageV:
    // v^2 = v0^2 + 2 * a * d  =>  if v0^2 corresponds to K_max (eV), then at U = -U0 electron stops at d = tubeLength.
    // Let's scale: v0_max = sqrt(K_max) * 1.65, so v0^2 = 2.7225 * K_max.
    // Then to stop at distance = tubeLength when U = -K_max, we need 2 * |a| * tubeLength = 2.7225 * |U|
    // => a = (2.7225 / (2 * tubeLength)) * U
    const accelTowardAnode = (2.7225 / (2 * tubeLength)) * state.anodeVoltageV;

    // Spawn new electrons if emitting
    if (phys.emitsElectrons) {
      const spawnRate = (state.intensityPct / 100) * 34; // electrons/sec
      spawnAccumulator.current += dt * spawnRate;

      while (spawnAccumulator.current >= 1) {
        spawnAccumulator.current -= 1;
        const slot = pool.find((p) => !p.active);
        if (!slot) break;

        // Kinetic energy distribution from 0.25*K_max to 1.0*K_max
        const kFraction = 0.25 + 0.75 * Math.random();
        const kEv = phys.maxKineticEnergyEv * kFraction;
        const speedLeft = Math.sqrt(Math.max(0.02, kEv)) * 1.65;

        const angle = Math.random() * Math.PI * 2;
        const radius = Math.sqrt(Math.random()) * 0.22;

        slot.active = true;
        slot.life = 0;
        slot.x = CATHODE_X - 0.04;
        slot.y = TUBE_Y + Math.cos(angle) * radius;
        slot.z = Math.sin(angle) * radius;
        slot.vx = -speedLeft; // moving left toward anode
        slot.vy = (Math.random() - 0.5) * 0.16;
        slot.vz = (Math.random() - 0.5) * 0.16;
      }
    } else {
      spawnAccumulator.current = 0;
    }

    for (let i = 0; i < MAX_ELECTRONS; i++) {
      const p = pool[i];
      if (p.active) {
        p.life += dt;
        // Electric field acts along -x when U > 0 (pulls left toward anode)
        p.vx += -accelTowardAnode * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        // Gentle radial confinement inside tube
        const dy = p.y - TUBE_Y;
        const dz = p.z;
        const r = Math.hypot(dy, dz);
        if (r > 0.34) {
          p.vy -= dy * 2.2 * dt;
          p.vz -= dz * 2.2 * dt;
        }

        // Despawn if reached anode, turned back to cathode, or timed out
        if (p.x <= ANODE_X || p.x > CATHODE_X + 0.03 || p.life > 3.5) {
          p.active = false;
        }
      }

      if (p.active) {
        dummy.position.set(p.x, p.y, p.z);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        eMesh.setMatrixAt(i, dummy.matrix);

        dummy.scale.setScalar(2.3);
        dummy.updateMatrix();
        hMesh.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        eMesh.setMatrixAt(i, dummy.matrix);
        hMesh.setMatrixAt(i, dummy.matrix);
      }
    }

    eMesh.instanceMatrix.needsUpdate = true;
    hMesh.instanceMatrix.needsUpdate = true;
  });

  return (
    <group>
      {/* Photons */}
      <instancedMesh
        ref={photonRef}
        args={[undefined, undefined, MAX_PHOTONS]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.055, 14, 14]} />
        <meshStandardMaterial
          color="#a855f7"
          emissive="#a855f7"
          emissiveIntensity={1.6}
          roughness={0.2}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Emitted Electrons (core) */}
      <instancedMesh
        ref={electronRef}
        args={[undefined, undefined, MAX_ELECTRONS]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.062, 14, 14]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#0284c7"
          emissiveIntensity={2.2}
          roughness={0.1}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Electron soft cyan aura */}
      <instancedMesh
        ref={haloRef}
        args={[undefined, undefined, MAX_ELECTRONS]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.065, 12, 12]} />
        <meshBasicMaterial
          color="#38bdf8"
          transparent
          opacity={0.28}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
