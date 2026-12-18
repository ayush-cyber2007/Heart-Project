import React, { useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox, Float } from '@react-three/drei';

export const SEAT_ZONES = [
  {
    id: 'Window Booth',
    label: 'Window Booth',
    vibe: 'Sunlit & Scenic · 2–4 Guests',
    pos: [-1.7, 0, -1.1],
    color: '#c43758',
    privacy: 'Medium (Semi-enclosed)',
    windowView: 'Direct street / garden view',
    entranceDist: '~6m from entrance (est.)',
    kitchenDist: '~9m from kitchen (est.)',
    noiseEst: 'Low–Moderate (~45 dB est.)',
    accessibility: 'Step-free aisle access (est.)',
  },
  {
    id: 'Candlelit Private Corner',
    label: 'Candlelit Private Corner',
    vibe: 'Intimate & Quiet · Couples / Proposals',
    pos: [1.7, 0, -1.1],
    color: '#b68642',
    privacy: 'High (Corner alcove)',
    windowView: 'Soft ambient interior',
    entranceDist: '~12m from entrance (est.)',
    kitchenDist: '~11m from kitchen (est.)',
    noiseEst: 'Quiet (~35 dB est.)',
    accessibility: 'Standard booth seating',
  },
  {
    id: 'Rooftop Sunset Lounge',
    label: 'Rooftop Sunset Lounge',
    vibe: 'Open-Air · Birthdays & Squads',
    pos: [-1.7, 0, 1.2],
    color: '#d45c7a',
    privacy: 'Open Social',
    windowView: '360° Open-air skyline',
    entranceDist: 'Upper deck / lift access',
    kitchenDist: '~8m from bar counter (est.)',
    noiseEst: 'Lively (~60 dB est.)',
    accessibility: 'Check venue lift availability',
  },
  {
    id: 'Quiet Study Pod',
    label: 'Quiet Study Pod',
    vibe: 'Acoustic Calm · Power & Student Pass',
    pos: [1.7, 0, 1.2],
    color: '#2a7b5c',
    privacy: 'Focused Solo / Duo',
    windowView: 'Warm daylight desk',
    entranceDist: '~10m from entrance (est.)',
    kitchenDist: '~12m from kitchen (est.)',
    noiseEst: 'Very Quiet (~32 dB est.)',
    accessibility: 'Ergonomic desk height + power',
  },
];

export const LIGHTING_PRESETS = {
  morning: { label: 'Morning Sunlight', ambient: 1.15, dir: 1.6, dirColor: '#fffdf7', bg: '#fff9f3', floor: '#faf2ea', candle: 0.2 },
  golden: { label: 'Golden Hour', ambient: 0.95, dir: 1.45, dirColor: '#ffe3b3', bg: '#fff5e8', floor: '#f5e4d3', candle: 0.5 },
  sunset: { label: 'Sunset', ambient: 0.78, dir: 1.2, dirColor: '#ffb199', bg: '#fce8e1', floor: '#edd6cf', candle: 0.85 },
  candlelight: { label: 'Candlelight', ambient: 0.46, dir: 0.55, dirColor: '#ffcb8c', bg: '#f3e1da', floor: '#dfcbc4', candle: 1.85 },
  evening: { label: 'Evening Ambient', ambient: 0.62, dir: 0.8, dirColor: '#e2d6ff', bg: '#efeaf4', floor: '#e3dce9', candle: 1.25 },
  night: { label: 'Night Lounge', ambient: 0.42, dir: 0.45, dirColor: '#c9d7ff', bg: '#e6e4ee', floor: '#d6d4e0', candle: 2.1 },
};

function TableStation({ zone, selected, candleBoost, onSelect }) {
  const ringRef = useRef();

  useFrame((state) => {
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.getElapsedTime() * (selected ? 0.9 : 0.25);
    }
  });

  return (
    <group
      position={zone.pos}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(zone.id);
      }}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = 'auto'; }}
    >
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.34, 0]}>
        <ringGeometry args={[0.72, selected ? 0.88 : 0.78, 48]} />
        <meshBasicMaterial color={selected ? zone.color : '#d9c7c0'} transparent opacity={selected ? 0.95 : 0.45} />
      </mesh>

      <mesh position={[0, -0.16, 0]}>
        <cylinderGeometry args={[0.08, 0.22, 0.36, 24]} />
        <meshStandardMaterial color="#8f7268" metalness={0.5} roughness={0.3} />
      </mesh>

      <Float speed={selected ? 2.4 : 0.8} floatIntensity={selected ? 0.1 : 0.03} rotationIntensity={0}>
        <RoundedBox args={[0.96, 0.08, 0.72]} radius={0.03} position={[0, 0.05, 0]}>
          <meshPhysicalMaterial
            color={selected ? zone.color : '#fff8f5'}
            roughness={0.18}
            metalness={0.08}
            clearcoat={0.9}
          />
        </RoundedBox>

        <RoundedBox args={[0.28, 0.28, 0.28]} radius={0.06} position={[-0.64, -0.12, 0]}>
          <meshStandardMaterial color={selected ? '#f7d8df' : '#eadcd7'} roughness={0.45} />
        </RoundedBox>
        <RoundedBox args={[0.28, 0.28, 0.28]} radius={0.06} position={[0.64, -0.12, 0]}>
          <meshStandardMaterial color={selected ? '#f7d8df' : '#eadcd7'} roughness={0.45} />
        </RoundedBox>

        <mesh position={[0, 0.16, 0]}>
          <sphereGeometry args={[0.075, 20, 20]} />
          <meshStandardMaterial
            color={selected ? '#ffd89b' : '#f2c791'}
            emissive={selected ? '#f59e0b' : '#d8a76a'}
            emissiveIntensity={(selected ? 1.4 : 0.45) * candleBoost}
          />
        </mesh>
      </Float>
    </group>
  );
}

export default function Floorplan3D({ selectedSeat, onSelectSeat }) {
  const [lightKey, setLightKey] = useState('golden');
  const preset = LIGHTING_PRESETS[lightKey] || LIGHTING_PRESETS.golden;

  return (
    <div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
        {Object.entries(LIGHTING_PRESETS).map(([k, info]) => (
          <button
            key={k}
            type="button"
            className={`chip ${lightKey === k ? 'active' : ''}`}
            style={{ minHeight: 30, padding: '4px 10px', fontSize: '0.73rem' }}
            onClick={() => setLightKey(k)}
          >
            {info.label}
          </button>
        ))}
      </div>

      <div style={{ width: '100%', height: '260px', borderRadius: '16px', overflow: 'hidden', background: `radial-gradient(circle at 50% 35%, ${preset.bg} 0%, ${preset.floor} 100%)`, border: '1px solid rgba(196,55,88,0.16)', transition: 'background 0.4s ease' }}>
        <Canvas dpr={[1, 2]} camera={{ position: [0, 3.6, 4.6], fov: 42 }}>
          <ambientLight intensity={preset.ambient} color="#fff9f6" />
          <directionalLight position={[4, 6, 4]} intensity={preset.dir} color={preset.dirColor} />
          <pointLight position={[0, 2, 0]} intensity={0.75 * preset.candle} color="#f5d096" />

          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.36, 0]}>
            <planeGeometry args={[7.4, 5.2]} />
            <meshStandardMaterial color={preset.floor} roughness={0.85} />
          </mesh>

          {SEAT_ZONES.map((z) => (
            <TableStation
              key={z.id}
              zone={z}
              selected={selectedSeat === z.id}
              candleBoost={preset.candle}
              onSelect={onSelectSeat}
            />
          ))}

          <OrbitControls enablePan={false} minDistance={3.2} maxDistance={7.5} maxPolarAngle={Math.PI / 2.2} />
        </Canvas>
      </div>
    </div>
  );
}
