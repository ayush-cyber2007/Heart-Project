import React, { useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Float, RoundedBox } from '@react-three/drei';

function VenueMarker({ place, pos, selected, onSelect }) {
  const cat = (place.category || '').toLowerCase();
  const color = cat.includes('hotel') ? '#9a6b2f' : cat.includes('cafe') ? '#1a7a56' : '#c43758';

  return (
    <group
      position={pos}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(place);
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.34, 0]}>
        <ringGeometry args={[0.18, selected ? 0.34 : 0.24, 32]} />
        <meshBasicMaterial color={color} transparent opacity={selected ? 0.9 : 0.5} />
      </mesh>
      <Float speed={selected ? 2.6 : 1.1} floatIntensity={selected ? 0.16 : 0.05}>
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.04, 0.04, 0.45, 16]} />
          <meshStandardMaterial color="#8c6d62" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.4, 0]}>
          <octahedronGeometry args={[selected ? 0.22 : 0.16, 0]} />
          <meshPhysicalMaterial color={color} roughness={0.18} metalness={0.15} clearcoat={0.85} />
        </mesh>
      </Float>
    </group>
  );
}

export default function LivingCity3D({ places = [], selectedId = '', onSelectVenue }) {
  const mapped = useMemo(() => {
    const slice = places.slice(0, 18);
    if (!slice.length) return [];
    const lats = slice.map((p) => Number(p.lat) || 28.61);
    const lngs = slice.map((p) => Number(p.lng) || 77.21);
    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = Math.max(0.004, maxLat - minLat);
    const spanLng = Math.max(0.004, maxLng - minLng);

    return slice.map((p, idx) => {
      const lat = Number(p.lat) || minLat;
      const lng = Number(p.lng) || minLng;
      const x = (((lng - minLng) / spanLng) - 0.5) * 6.2 + ((idx % 3) - 1) * 0.14;
      const z = (0.5 - ((lat - minLat) / spanLat)) * 4.4 + ((idx % 2) - 0.5) * 0.14;
      return { place: p, pos: [x, 0, z] };
    });
  }, [places]);

  return (
    <div style={{ width: '100%', height: '280px', borderRadius: '18px', overflow: 'hidden', background: 'radial-gradient(circle at 50% 40%, #fff9f7 0%, #f3e4de 100%)', border: '1px solid rgba(196,55,88,0.18)' }}>
      <Canvas dpr={[1, 2]} camera={{ position: [0, 4.2, 5.4], fov: 42 }}>
        <ambientLight intensity={1.0} color="#fff9f6" />
        <directionalLight position={[4, 7, 5]} intensity={1.4} color="#fff2e6" />

        {/* Architectural City Ground + Grid */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]}>
          <planeGeometry args={[9.5, 6.8]} />
          <meshStandardMaterial color="#f6ece8" roughness={0.9} />
        </mesh>
        <gridHelper args={[9, 18, '#e3cfc7', '#efe2dc']} position={[0, -0.35, 0]} />

        {/* Soft City Blocks */}
        <RoundedBox args={[0.9, 0.25, 0.7]} radius={0.04} position={[-2.6, -0.22, -1.6]}>
          <meshStandardMaterial color="#efe3de" roughness={0.85} />
        </RoundedBox>
        <RoundedBox args={[1.1, 0.32, 0.8]} radius={0.04} position={[2.4, -0.19, 1.5]}>
          <meshStandardMaterial color="#efe3de" roughness={0.85} />
        </RoundedBox>

        {mapped.map(({ place, pos }) => (
          <VenueMarker
            key={place.place_id}
            place={place}
            pos={pos}
            selected={selectedId === place.place_id}
            onSelect={onSelectVenue}
          />
        ))}

        <OrbitControls enablePan={false} minDistance={3.2} maxDistance={8.5} maxPolarAngle={Math.PI / 2.25} />
      </Canvas>
    </div>
  );
}
