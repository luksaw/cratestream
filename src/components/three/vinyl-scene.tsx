"use client";

import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import { OrbitControls, Environment } from "@react-three/drei";
import { VinylRecord } from "./vinyl-record";

interface VinylSceneProps {
  coverImage?: string | null;
}

function SceneContent({ coverImage }: VinylSceneProps) {
  return (
    <>
      {/* Three-point lighting */}
      <ambientLight intensity={0.3} />
      <directionalLight position={[5, 5, 5]} intensity={1} castShadow />
      <directionalLight position={[-3, 3, -3]} intensity={0.4} color="#8888ff" />
      <pointLight position={[0, -3, 2]} intensity={0.3} color="#ff8844" />

      <VinylRecord coverImage={coverImage} />

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 1.5}
        autoRotate={false}
      />

      <Environment preset="studio" />
    </>
  );
}

export function VinylScene({ coverImage }: VinylSceneProps) {
  return (
    <div className="w-full h-full min-h-[300px]">
      <Canvas
        camera={{ position: [0, 2, 4], fov: 45 }}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true }}
        style={{ background: "transparent" }}
      >
        <Suspense fallback={null}>
          <SceneContent coverImage={coverImage} />
        </Suspense>
      </Canvas>
    </div>
  );
}
