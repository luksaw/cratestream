"use client";

import { Suspense, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { ParticleBurst } from "./particle-burst";

const BURST_DISPLAY_MS = 2000;

interface RandomOverlayProps {
  trigger: number;
}

export function RandomOverlay({ trigger }: RandomOverlayProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (trigger === 0) return;
    setVisible(true);
    const timer = setTimeout(() => setVisible(false), BURST_DISPLAY_MS);
    return () => clearTimeout(timer);
  }, [trigger]);

  if (!visible) return null;

  return (
    <div
      className="fixed inset-0 z-50 pointer-events-none"
      style={{ isolation: "isolate" }}
    >
      <Canvas
        camera={{ position: [0, 0, 8], fov: 60 }}
        dpr={[1, 1.5]}
        gl={{ antialias: false, alpha: true }}
        style={{ background: "transparent" }}
      >
        <Suspense fallback={null}>
          <ParticleBurst trigger={trigger} />
        </Suspense>
      </Canvas>
    </div>
  );
}
