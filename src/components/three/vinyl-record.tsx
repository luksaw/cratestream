"use client";

import { useRef, useMemo } from "react";
import { useFrame, useLoader } from "@react-three/fiber";
import * as THREE from "three";
import { proxyImageUrl } from "./texture-utils";

interface VinylRecordProps {
  coverImage?: string | null;
  isSpinning?: boolean;
}

function createGrooveTexture(): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Fill black base
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, 512, 512);

  const cx = 256;
  const cy = 256;

  // Draw concentric groove rings
  for (let r = 60; r < 240; r += 2) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 4 === 0 ? "#1a1a1a" : "#0d0d0d";
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  return canvas;
}

function createLabelTexture(coverUrl: string | null | undefined): Promise<THREE.Texture> {
  return new Promise((resolve) => {
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext("2d")!;

    // Draw circular label background
    ctx.fillStyle = "#1a1a1a";
    ctx.fillRect(0, 0, 512, 512);

    ctx.beginPath();
    ctx.arc(256, 256, 256, 0, Math.PI * 2);
    ctx.fillStyle = "#222";
    ctx.fill();

    if (coverUrl) {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.save();
        ctx.beginPath();
        ctx.arc(256, 256, 200, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, 56, 56, 400, 400);
        ctx.restore();

        // Center hole
        ctx.beginPath();
        ctx.arc(256, 256, 20, 0, Math.PI * 2);
        ctx.fillStyle = "#000000";
        ctx.fill();

        const texture = new THREE.CanvasTexture(canvas);
        texture.needsUpdate = true;
        resolve(texture);
      };
      img.onerror = () => {
        // Fallback: just use the plain label
        ctx.beginPath();
        ctx.arc(256, 256, 20, 0, Math.PI * 2);
        ctx.fillStyle = "#000000";
        ctx.fill();

        const texture = new THREE.CanvasTexture(canvas);
        resolve(texture);
      };
      img.src = proxyImageUrl(coverUrl);
    } else {
      ctx.beginPath();
      ctx.arc(256, 256, 20, 0, Math.PI * 2);
      ctx.fillStyle = "#000000";
      ctx.fill();

      const texture = new THREE.CanvasTexture(canvas);
      resolve(texture);
    }
  });
}

export function VinylRecord({ coverImage, isSpinning = true }: VinylRecordProps) {
  const groupRef = useRef<THREE.Group>(null);
  const labelTextureRef = useRef<THREE.Texture | null>(null);
  const labelMeshRef = useRef<THREE.Mesh>(null);

  // Groove bump map from procedural canvas
  const grooveBumpMap = useMemo(() => {
    const canvas = createGrooveTexture();
    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    return texture;
  }, []);

  // Load label texture async
  useMemo(() => {
    createLabelTexture(coverImage).then((tex) => {
      labelTextureRef.current = tex;
      if (labelMeshRef.current) {
        (labelMeshRef.current.material as THREE.MeshPhysicalMaterial).map = tex;
        (labelMeshRef.current.material as THREE.MeshPhysicalMaterial).needsUpdate = true;
      }
    });
  }, [coverImage]);

  // Spin animation
  useFrame((_, delta) => {
    if (groupRef.current && isSpinning) {
      groupRef.current.rotation.y += delta * 1.2;
    }
  });

  return (
    <group ref={groupRef} rotation={[0.3, 0, 0]}>
      {/* Main vinyl disc */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[2, 2, 0.05, 64]} />
        <meshPhysicalMaterial
          color="#111111"
          roughness={0.3}
          metalness={0.1}
          clearcoat={0.8}
          clearcoatRoughness={0.2}
          bumpMap={grooveBumpMap}
          bumpScale={0.02}
        />
      </mesh>

      {/* Center label (top face) */}
      <mesh ref={labelMeshRef} position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.8, 64]} />
        <meshPhysicalMaterial
          color="#ffffff"
          roughness={0.5}
          metalness={0}
          map={labelTextureRef.current}
        />
      </mesh>

      {/* Center hole */}
      <mesh position={[0, 0.027, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0, 0.08, 32]} />
        <meshBasicMaterial color="#000000" />
      </mesh>

    </group>
  );
}
