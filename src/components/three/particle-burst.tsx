"use client";

import { useRef, useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

const PARTICLE_COUNT = 600;
const BURST_DURATION = 1.5;

interface ParticleBurstProps {
  trigger: number; // increment to trigger a new burst
}

export function ParticleBurst({ trigger }: ParticleBurstProps) {
  const pointsRef = useRef<THREE.Points>(null);
  const startTimeRef = useRef(-999);
  const activeRef = useRef(false);

  const { positions, velocities, lifetimes, sizes } = useMemo(() => {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const velocities = new Float32Array(PARTICLE_COUNT * 3);
    const lifetimes = new Float32Array(PARTICLE_COUNT);
    const sizes = new Float32Array(PARTICLE_COUNT);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      // Random direction on sphere
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2 + Math.random() * 6;

      velocities[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
      velocities[i * 3 + 1] = Math.sin(phi) * Math.sin(theta) * speed;
      velocities[i * 3 + 2] = Math.cos(phi) * speed;

      lifetimes[i] = 0.5 + Math.random() * 1.0;
      sizes[i] = 1 + Math.random() * 3;
    }

    return { positions, velocities, lifetimes, sizes };
  }, []);

  const shaderMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uActive: { value: 0 },
        },
        vertexShader: `
          attribute float aLifetime;
          attribute float aSize;
          attribute vec3 aVelocity;
          uniform float uTime;
          uniform float uActive;
          varying float vAlpha;

          void main() {
            float t = uTime;
            float progress = clamp(t / aLifetime, 0.0, 1.0);

            vec3 pos = aVelocity * t * (1.0 - progress * 0.5);
            pos.y -= 2.0 * t * t; // gravity

            vAlpha = uActive * (1.0 - progress) * (1.0 - progress);

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = aSize * (1.0 - progress) * (300.0 / -mvPosition.z);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          varying float vAlpha;

          void main() {
            float dist = length(gl_PointCoord - vec2(0.5));
            if (dist > 0.5) discard;
            float glow = smoothstep(0.5, 0.0, dist);

            vec3 color = mix(vec3(1.0, 0.4, 0.1), vec3(1.0, 0.9, 0.3), glow);
            gl_FragColor = vec4(color, glow * vAlpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );

  useEffect(() => {
    if (trigger > 0) {
      startTimeRef.current = -1; // signal to reset on next frame
      activeRef.current = true;
    }
  }, [trigger]);

  useFrame((state) => {
    if (!activeRef.current) return;

    if (startTimeRef.current < 0) {
      startTimeRef.current = state.clock.elapsedTime;
    }

    const elapsed = state.clock.elapsedTime - startTimeRef.current;
    shaderMaterial.uniforms.uTime.value = elapsed;
    shaderMaterial.uniforms.uActive.value = 1;

    if (elapsed > BURST_DURATION) {
      activeRef.current = false;
      shaderMaterial.uniforms.uActive.value = 0;
    }
  });

  return (
    <points ref={pointsRef} material={shaderMaterial}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aVelocity" args={[velocities, 3]} />
        <bufferAttribute attach="attributes-aLifetime" args={[lifetimes, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
      </bufferGeometry>
    </points>
  );
}
