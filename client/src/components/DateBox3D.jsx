import React, { useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, RoundedBox } from '@react-three/drei';

function GiftBoxMesh({ selectedIds = [], wrapColor = '#c43758' }) {
  const lidRef = useRef();
  const isOpen = selectedIds.length > 0;

  useFrame((_, delta) => {
    if (lidRef.current) {
      const targetAngle = isOpen ? -Math.PI * 0.52 : 0;
      lidRef.current.rotation.x = THREE.MathUtils.lerp(lidRef.current.rotation.x, targetAngle, Math.min(1, delta * 5));
    }
  });

  const hasRoses = selectedIds.includes('roses');
  const hasCake = selectedIds.includes('cake');
  const hasPolaroid = selectedIds.includes('polaroid');
  const hasWaxNote = selectedIds.includes('waxnote');

  return (
    <group position={[0, -0.22, 0]} rotation={[0.1, -0.45, 0]}>
      {/* Box Base */}
      <RoundedBox args={[1.6, 0.75, 1.35]} radius={0.05} position={[0, 0, 0]}>
        <meshPhysicalMaterial color={wrapColor} roughness={0.28} metalness={0.08} clearcoat={0.5} />
      </RoundedBox>
      {/* Champagne Ribbon Band */}
      <mesh position={[0, 0.01, 0]}>
        <boxGeometry args={[1.63, 0.12, 1.38]} />
        <meshStandardMaterial color="#d4af72" metalness={0.78} roughness={0.22} />
      </mesh>

      {/* Hinged Lid */}
      <group ref={lidRef} position={[0, 0.4, -0.68]}>
        <RoundedBox args={[1.68, 0.18, 1.42]} radius={0.04} position={[0, 0.06, 0.68]}>
          <meshPhysicalMaterial color={wrapColor} roughness={0.24} clearcoat={0.65} />
        </RoundedBox>
        <mesh position={[0, 0.16, 0.68]}>
          <torusGeometry args={[0.16, 0.035, 12, 32]} />
          <meshStandardMaterial color="#d4af72" metalness={0.85} roughness={0.18} />
        </mesh>
      </group>

      {/* Inside Contents (Real selected add-ons) */}
      {hasRoses && (
        <group position={[-0.38, 0.44, 0.12]}>
          <mesh position={[0, 0.06, 0]}>
            <dodecahedronGeometry args={[0.2, 0]} />
            <meshStandardMaterial color="#e11d48" roughness={0.35} />
          </mesh>
          <mesh position={[0.16, 0.02, -0.1]}>
            <dodecahedronGeometry args={[0.15, 0]} />
            <meshStandardMaterial color="#fb7185" roughness={0.35} />
          </mesh>
        </group>
      )}

      {hasCake && (
        <group position={[0.35, 0.44, 0.05]}>
          <mesh position={[0, 0.05, 0]}>
            <cylinderGeometry args={[0.24, 0.24, 0.2, 24]} />
            <meshStandardMaterial color="#f6d6b8" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.17, 0]}>
            <cylinderGeometry args={[0.25, 0.25, 0.05, 24]} />
            <meshStandardMaterial color="#fff8f2" roughness={0.3} />
          </mesh>
        </group>
      )}

      {hasPolaroid && (
        <RoundedBox args={[0.34, 0.03, 0.42]} radius={0.01} position={[-0.1, 0.42, -0.25]} rotation={[0, 0.25, 0]}>
          <meshStandardMaterial color="#ffffff" roughness={0.4} />
        </RoundedBox>
      )}

      {hasWaxNote && (
        <group position={[0.18, 0.42, 0.34]} rotation={[0, -0.2, 0]}>
          <RoundedBox args={[0.42, 0.03, 0.28]} radius={0.01}>
            <meshStandardMaterial color="#f8efe2" roughness={0.65} />
          </RoundedBox>
          <mesh position={[0, 0.02, 0]}>
            <cylinderGeometry args={[0.06, 0.06, 0.02, 16]} />
            <meshStandardMaterial color="#b91c1c" metalness={0.2} roughness={0.3} />
          </mesh>
        </group>
      )}
    </group>
  );
}

export default function DateBox3D({ selectedIds = [], wrapColor = '#c43758' }) {
  return (
    <div style={{ width: '100%', height: '190px', borderRadius: '14px', overflow: 'hidden', background: 'radial-gradient(circle at 50% 40%, #fff9f7 0%, #f4e5df 100%)', border: '1px solid rgba(196,55,88,0.16)' }}>
      <Canvas dpr={[1, 2]} camera={{ position: [0, 1.5, 3.1], fov: 40 }}>
        <ambientLight intensity={1.0} color="#fff9f6" />
        <directionalLight position={[3, 5, 4]} intensity={1.4} color="#fff5eb" />
        <pointLight position={[-2, 2, 2]} intensity={0.8} color="#ffd0dc" />
        <GiftBoxMesh selectedIds={selectedIds} wrapColor={wrapColor} />
        <OrbitControls enableZoom={false} enablePan={false} autoRotate autoRotateSpeed={1.1} />
      </Canvas>
    </div>
  );
}
