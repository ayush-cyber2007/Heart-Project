import React, { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { Environment, Float, Lightformer, OrbitControls, Sparkles } from '@react-three/drei';
import { Bloom, EffectComposer } from '@react-three/postprocessing';

const THEME_HEART_COLORS = {
  rose: '#c8375a',
  sunset: '#d95338',
  lavender: '#8b46d4',
  emerald: '#128c66',
};

function CrystalHeart({ mood = 'romantic', theme = 'rose', ruhState = 'idle', scrollRatio = 0 }) {
  const groupRef = useRef();
  const matRef = useRef();

  const geometry = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0.35);
    s.bezierCurveTo(0, 0.9, -0.85, 1.05, -1.05, 0.42);
    s.bezierCurveTo(-1.25, -0.18, -0.58, -0.78, 0, -1.25);
    s.bezierCurveTo(0.58, -0.78, 1.25, -0.18, 1.05, 0.42);
    s.bezierCurveTo(0.85, 1.05, 0, 0.9, 0, 0.35);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.44,
      bevelEnabled: true,
      bevelThickness: 0.28,
      bevelSize: 0.24,
      bevelSegments: 12,
      curveSegments: 48,
    });
    geo.center();
    return geo;
  }, []);

  const targetColor = useMemo(() => {
    if (ruhState === 'happy') return new THREE.Color('#d99b52');
    if (ruhState === 'error') return new THREE.Color('#b82d3a');
    if (ruhState === 'calm' || ruhState === 'quiet') return new THREE.Color('#9a628e');
    if (mood === 'healing') return new THREE.Color('#c98743');
    if (mood === 'lonely') return new THREE.Color('#9a628e');
    if (mood === 'hype') return new THREE.Color('#d44869');
    return new THREE.Color(THEME_HEART_COLORS[theme] || THEME_HEART_COLORS.rose);
  }, [mood, theme, ruhState]);

  useFrame((state, delta) => {
    const t = state.clock.getElapsedTime();
    if (groupRef.current) {
      const stateSpeed =
        ruhState === 'calm' || ruhState === 'quiet' ? 0.08
        : ruhState === 'thinking' ? 0.62
        : ruhState === 'speaking' ? 0.42
        : ruhState === 'happy' ? 0.48
        : 0.26;
      const targetX = state.pointer.y * 0.24;
      const targetY = state.pointer.x * 0.38 + t * stateSpeed + scrollRatio * Math.PI * 1.4;
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, targetX, 0.06);
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetY, 0.06);

      const baseScale = ruhState === 'listening' ? 1.28 : 1.22;
      const amp =
        ruhState === 'calm' || ruhState === 'quiet' ? 0.015
        : ruhState === 'speaking' ? 0.068
        : ruhState === 'listening' ? 0.055
        : ruhState === 'happy' ? 0.06
        : 0.042;
      const cycle = (t * (ruhState === 'speaking' ? 1.65 : ruhState === 'thinking' ? 1.35 : 1.1)) % 1;
      const beat = 1 + amp * (Math.exp(-Math.pow((cycle - 0.14) * 16, 2)) + 0.6 * Math.exp(-Math.pow((cycle - 0.31) * 16, 2)));
      groupRef.current.scale.setScalar(baseScale * beat);
    }
    if (matRef.current) {
      matRef.current.color.lerp(targetColor, Math.min(1, delta * 3));
    }
  });

  return (
    <group ref={groupRef}>
      <Float speed={2.2} rotationIntensity={0.22} floatIntensity={0.45}>
        <mesh geometry={geometry} castShadow receiveShadow>
          <meshPhysicalMaterial
            ref={matRef}
            color="#c8375a"
            roughness={0.07}
            metalness={0.05}
            transmission={0.76}
            thickness={1.45}
            ior={1.52}
            iridescence={0.75}
            iridescenceIOR={1.35}
            clearcoat={1}
            clearcoatRoughness={0.06}
            attenuationColor="#ff88a2"
            attenuationDistance={1.8}
          />
        </mesh>

        {/* Orbital Champagne Rings */}
        <mesh rotation={[Math.PI / 2.6, 0.25, 0]}>
          <torusGeometry args={[1.85, 0.014, 16, 120]} />
          <meshStandardMaterial color="#c99b56" metalness={0.85} roughness={0.18} />
        </mesh>
        <mesh rotation={[-Math.PI / 3.1, -0.4, 0.2]}>
          <torusGeometry args={[2.18, 0.01, 16, 120]} />
          <meshStandardMaterial color="#d45674" metalness={0.65} roughness={0.25} transparent opacity={0.65} />
        </mesh>
      </Float>
    </group>
  );
}

export default function Scene3D({ mood = 'romantic', theme = 'rose', ruhState = 'idle', scrollRatio = 0, className = '' }) {
  return (
    <div className={className} style={{ width: '100%', height: '100%' }}>
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 5.4], fov: 42 }}
        gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      >
        <ambientLight intensity={0.75} color="#fff7f4" />
        <directionalLight position={[4, 5, 6]} intensity={1.8} color="#fff4ec" />
        <pointLight position={[-4, -2, 3]} intensity={1.3} color="#ffb3c6" />
        <pointLight position={[3, 2, -2]} intensity={1.1} color="#f5d096" />

        {/* Procedural Studio Environment (Zero external HDR fetch failures) */}
        <Environment resolution={256}>
          <group rotation={[-Math.PI / 4, 0, 0]}>
            <Lightformer form="circle" intensity={2.6} color="#fff9f5" scale={8} position={[0, 5, 4]} />
            <Lightformer form="rect" intensity={1.8} color="#ffd5df" scale={[10, 4, 1]} position={[-6, 1, 2]} />
            <Lightformer form="rect" intensity={1.6} color="#f7dfba" scale={[8, 4, 1]} position={[6, -1, 2]} />
          </group>
        </Environment>

        <CrystalHeart mood={mood} theme={theme} ruhState={ruhState} scrollRatio={scrollRatio} />

        <Sparkles count={56} scale={6} size={2.5} speed={0.45} opacity={0.62} color="#c99b56" />
        <OrbitControls enableZoom={false} enablePan={false} enableDamping dampingFactor={0.06} />

        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={0.38} luminanceThreshold={0.82} luminanceSmoothing={0.25} />
        </EffectComposer>
      </Canvas>
    </div>
  );
}
