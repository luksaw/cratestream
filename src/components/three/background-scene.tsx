"use client";

import { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float } from "@react-three/drei";
import * as THREE from "three";
import { FloatingParticles } from "./floating-particles";
import { SceneEffects } from "./scene-effects";
import { proxyImageUrl } from "./texture-utils";

interface FloatingCoverProps {
  url: string;
  position: [number, number, number];
  rotation: [number, number, number];
}

function FloatingCover({ url, position, rotation }: FloatingCoverProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const texture = useMemo(() => {
    const loader = new THREE.TextureLoader();
    const tex = loader.load(proxyImageUrl(url));
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }, [url]);

  return (
    <Float speed={1.5} rotationIntensity={0.3} floatIntensity={0.5}>
      <mesh ref={meshRef} position={position} rotation={rotation}>
        <planeGeometry args={[1.6, 1.6]} />
        <meshStandardMaterial
          map={texture}
          transparent
          opacity={0.7}
          side={THREE.DoubleSide}
        />
      </mesh>
    </Float>
  );
}

function CameraSway() {
  useFrame((state) => {
    const t = state.clock.elapsedTime;
    state.camera.position.x = Math.sin(t * 0.1) * 0.5;
    state.camera.position.y = Math.cos(t * 0.08) * 0.3;
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

interface BackgroundSceneProps {
  coverUrls: string[];
}

const coverPositions: [number, number, number][] = [
  [-3.5, 1.2, -3],
  [3.8, -0.5, -4],
  [-2, -1.5, -5],
  [1.5, 1.8, -3.5],
  [4, 1.5, -6],
];

const coverRotations: [number, number, number][] = [
  [0.1, 0.3, 0.05],
  [-0.1, -0.2, 0.1],
  [0.05, 0.15, -0.05],
  [-0.05, -0.1, 0.15],
  [0.1, -0.3, -0.1],
];

export function BackgroundScene({ coverUrls }: BackgroundSceneProps) {
  const covers = coverUrls.slice(0, 5);

  return (
    <Canvas
      camera={{ position: [0, 0, 6], fov: 50 }}
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true }}
      style={{ background: "transparent" }}
    >
      <Suspense fallback={null}>
        <fog attach="fog" args={["#000000", 5, 15]} />
        <ambientLight intensity={0.2} />
        <directionalLight position={[3, 3, 5]} intensity={0.5} color="#8888ff" />
        <pointLight position={[-3, 2, 3]} intensity={0.3} color="#ff6644" />

        <FloatingParticles />

        {covers.map((url, i) => (
          <FloatingCover
            key={url}
            url={url}
            position={coverPositions[i]}
            rotation={coverRotations[i]}
          />
        ))}

        <CameraSway />
        <SceneEffects />
      </Suspense>
    </Canvas>
  );
}
