import React, { useRef } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Float, RoundedBox } from '@react-three/drei';

export const PARALLEL_ZONES = [
  { id: 'love', name: 'Love Boulevard', query: 'romantic rooftop cafe', pos: [-2.4, 0, -1.3], color: '#c43758' },
  { id: 'friends', name: 'Friendship Street', query: 'lounge cafe', pos: [0, 0, -1.5], color: '#d45c7a' },
  { id: 'family', name: 'Family Gardens', query: 'family restaurant', pos: [2.4, 0, -1.3], color: '#1a7a56' },
  { id: 'celebration', name: 'Celebration Island', query: 'bakery celebration restaurant', pos: [-1.8, 0, 1.1], color: '#b68642' },
  { id: 'peaceful', name: 'Peaceful Corners', query: 'quiet garden cafe', pos: [0, 0, 0.2], color: '#2563a6' },
  { id: 'adventure', name: 'Adventure District', query: 'outdoor scenic cafe', pos: [1.8, 0, 1.1], color: '#0f766e' },
  { id: 'golden', name: 'Golden Memories Avenue', query: 'heritage quiet restaurant', pos: [0, 0, 1.9], color: '#9a6b2f' },
];

function ZoneIsland({ zone, active, onEnter }) {
  const ringRef = useRef();
  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.getElapsedTime() * (active ? 0.9 : 0.2);
    }
  });

  return (
    <group
      position={zone.pos}
      onClick={(e) => {
        e.stopPropagation();
        onEnter(zone);
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.32, 0]}>
        <ringGeometry args={[0.52, active ? 0.68 : 0.58, 36]} />
        <meshBasicMaterial color={zone.color} transparent opacity={active ? 0.95 : 0.5} />
      </mesh>
      <Float speed={active ? 2.4 : 1.0} floatIntensity={active ? 0.14 : 0.04}>
        <RoundedBox args={[0.78, 0.14, 0.78]} radius={0.05} position={[0, -0.1, 0]}>
          <meshPhysicalMaterial color={active ? zone.color : '#fff7f4'} roughness={0.22} clearcoat={0.7} />
        </RoundedBox>
        <mesh position={[0, 0.16, 0]}>
          <octahedronGeometry args={[0.18, 0]} />
          <meshStandardMaterial color={zone.color} metalness={0.35} roughness={0.25} />
        </mesh>
      </Float>
    </group>
  );
}

export default function ParallelWorld3D({ activeZoneId = '', onEnterZone }) {
  return (
    <div style={{ width: '100%', height: '270px', borderRadius: '18px', overflow: 'hidden', background: 'radial-gradient(circle at 50% 40%, #fff9f7 0%, #f1e1dc 100%)', border: '1px solid rgba(196,55,88,0.18)' }}>
      <Canvas dpr={[1, 2]} camera={{ position: [0, 4.4, 5.8], fov: 42 }}>
        <ambientLight intensity={1.0} color="#fff9f6" />
        <directionalLight position={[4, 7, 5]} intensity={1.45} color="#fff3e8" />
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]}>
          <planeGeometry args={[10, 7]} />
          <meshStandardMaterial color="#f5ebe7" roughness={0.9} />
        </mesh>
        {PARALLEL_ZONES.map((z) => (
          <ZoneIsland key={z.id} zone={z} active={activeZoneId === z.id} onEnter={onEnterZone} />
        ))}
        <OrbitControls enablePan={false} minDistance={3.5} maxDistance={8.5} maxPolarAngle={Math.PI / 2.25} />
      </Canvas>
    </div>
  );
}
