import { Canvas } from '@react-three/fiber';
import { ContactShadows, Environment, OrbitControls } from '@react-three/drei';
import { VintageMicroscope3D } from './VintageMicroscope3D';

export interface MicroscopeShowcaseSceneProps {
  tiltDeg: number;
  focusOffset: number;
  objectiveIndex: 0 | 1 | 2;
  autoRotate: boolean;
  explodeAmount: number;
}

export function MicroscopeShowcaseScene({
  tiltDeg,
  focusOffset,
  objectiveIndex,
  autoRotate,
  explodeAmount,
}: MicroscopeShowcaseSceneProps) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ position: [4.45, 3.3, 6.6], fov: 36, near: 0.1, far: 45 }}
      className="h-full w-full"
    >
      <color attach="background" args={['#eef0f7']} />
      <fog attach="fog" args={['#eef0f7', 10, 24]} />

      <hemisphereLight args={['#fffdf5', '#94a3b8', 0.9]} />
      <directionalLight
        position={[4.5, 7.5, 5.2]}
        intensity={1.35}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-3}
        shadow-camera-right={3}
        shadow-camera-top={4}
        shadow-camera-bottom={-1}
      />
      <directionalLight position={[-4, 3.5, -3.5]} intensity={0.45} color="#dbeafe" />

      {/* Studio walnut display plinth */}
      <mesh position={[0, -0.09, 0]} receiveShadow castShadow>
        <boxGeometry args={[2.8, 0.18, 2.2]} />
        <meshStandardMaterial color="#6d5239" roughness={0.78} metalness={0.04} />
      </mesh>
      <mesh position={[0, -0.2, 0]} receiveShadow>
        <boxGeometry args={[2.94, 0.06, 2.34]} />
        <meshStandardMaterial color="#36281c" roughness={0.72} />
      </mesh>

      <VintageMicroscope3D
        position={[0, 0, 0]}
        tiltDeg={tiltDeg}
        focusOffset={focusOffset}
        objectiveIndex={objectiveIndex}
        autoRotate={autoRotate}
        explodeAmount={explodeAmount}
      />

      <ContactShadows position={[0, 0.002, 0]} opacity={0.38} scale={5} blur={1.8} far={3} />
      <Environment preset="studio" />
      <OrbitControls
        makeDefault
        target={[0, 1.9, 0]}
        enableDamping
        dampingFactor={0.08}
        minDistance={1.8}
        maxDistance={9}
        maxPolarAngle={Math.PI * 0.49}
      />
    </Canvas>
  );
}
