"use client";

import { Suspense, useRef, useState, useMemo, useCallback } from "react";
import { Canvas, useFrame, ThreeEvent } from "@react-three/fiber";
import { OrbitControls, Text } from "@react-three/drei";
import * as THREE from "three";
import { Record as RecordType } from "@/types/record";
import { proxyImageUrl } from "./texture-utils";

// --- Layout constants ---
const RECORDS_PER_CRATE = 25;
const CRATES_PER_ROW = 2;
const CRATE_PADDING_X = 0.5;
const ROW_GAP_Z = 2.8;

const RECORD_SPACING = 0.12;
const RECORD_WIDTH = 0.08;
const RECORD_HEIGHT = 2.0;
const CRATE_DEPTH = 2.2;

const LIFT_HEIGHT = 1.8;
const LIFT_TILT = -0.35; // Tilt top backward to reveal front face to overhead camera

// --- Genre color mapping ---
const GENRE_COLORS: Record<string, string> = {
  Rock: "#c44",
  Electronic: "#44c",
  Jazz: "#c84",
  "Hip Hop": "#4c4",
  Pop: "#c4c",
  Classical: "#8c4",
  Folk: "#c94",
  Funk: "#cc4",
  Soul: "#94c",
  Blues: "#49c",
};

function getSpineColor(genres: string | null): string {
  const parsed = genres ? JSON.parse(genres) : [];
  const genre = parsed[0] || "";
  return GENRE_COLORS[genre] || "#888";
}

function getGenreColor(genre: string): string {
  return GENRE_COLORS[genre] || "#888";
}

// --- RecordSpine: single record in a crate ---

interface RecordSpineProps {
  record: RecordType;
  localIndex: number;
  isSelected: boolean;
  onSelect: () => void;
}

function RecordSpine({ record, localIndex, isSelected, onSelect }: RecordSpineProps) {
  const groupRef = useRef<THREE.Group>(null);
  const textureRef = useRef<THREE.Texture | null>(null);
  const [textureLoaded, setTextureLoaded] = useState(false);

  const spineColor = useMemo(() => getSpineColor(record.genres), [record.genres]);

  // Lazy-load texture only when selected
  const texture = useMemo(() => {
    if (!isSelected || !record.coverImage) return null;
    if (textureRef.current) return textureRef.current;
    const loader = new THREE.TextureLoader();
    const tex = loader.load(proxyImageUrl(record.coverImage), () => {
      setTextureLoaded(true);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    textureRef.current = tex;
    return tex;
  }, [isSelected, record.coverImage]);

  const xPos = localIndex * RECORD_SPACING;

  // Animate lift up + tilt backward to reveal front cover
  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const targetY = isSelected ? LIFT_HEIGHT : 0;
    const targetRotX = isSelected ? LIFT_TILT : 0;
    groupRef.current.position.y = THREE.MathUtils.lerp(
      groupRef.current.position.y,
      targetY,
      delta * 5
    );
    groupRef.current.rotation.x = THREE.MathUtils.lerp(
      groupRef.current.rotation.x,
      targetRotX,
      delta * 5
    );
  });

  return (
    <group ref={groupRef} position={[xPos, 0, 0]}>
      {/* Record spine */}
      <mesh
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onSelect();
        }}
        castShadow
      >
        <boxGeometry args={[RECORD_WIDTH, RECORD_HEIGHT, CRATE_DEPTH * 0.9]} />
        <meshStandardMaterial color={spineColor} roughness={0.6} />
      </mesh>

      {/* Cover art — on the side face of the record, facing the camera */}
      {isSelected && texture && (
        <mesh
          position={[RECORD_WIDTH / 2 + 0.01, 0, 0]}
          rotation={[0, Math.PI / 2, 0]}
        >
          <planeGeometry args={[CRATE_DEPTH * 0.9, RECORD_HEIGHT]} />
          <meshStandardMaterial
            map={texture}
            side={THREE.FrontSide}
            transparent
            opacity={textureLoaded ? 1 : 0}
          />
        </mesh>
      )}
    </group>
  );
}

// --- WoodenCrate: parameterized with genre label ---

function WoodenCrate({ recordCount, genre }: { recordCount: number; genre: string }) {
  const woodColor = "#8B6914";
  const thickness = 0.1;
  const height = RECORD_HEIGHT + 0.3;
  const depth = CRATE_DEPTH;
  const width = recordCount * RECORD_SPACING;
  const genreColor = getGenreColor(genre);

  return (
    <group position={[width / 2 - RECORD_SPACING / 2, -0.15, 0]}>
      {/* Bottom */}
      <mesh position={[0, -height / 2, 0]} receiveShadow>
        <boxGeometry args={[width + 0.4, thickness, depth]} />
        <meshStandardMaterial color={woodColor} roughness={0.8} />
      </mesh>
      {/* Left wall */}
      <mesh position={[-(width + 0.4) / 2, 0, 0]}>
        <boxGeometry args={[thickness, height, depth]} />
        <meshStandardMaterial color={woodColor} roughness={0.8} />
      </mesh>
      {/* Right wall */}
      <mesh position={[(width + 0.4) / 2, 0, 0]}>
        <boxGeometry args={[thickness, height, depth]} />
        <meshStandardMaterial color={woodColor} roughness={0.8} />
      </mesh>
      {/* Back wall */}
      <mesh position={[0, 0, -depth / 2]}>
        <boxGeometry args={[width + 0.4, height, thickness]} />
        <meshStandardMaterial color={woodColor} roughness={0.8} />
      </mesh>
      {/* Front wall (low) */}
      <mesh position={[0, -height / 2 + 0.25, depth / 2]}>
        <boxGeometry args={[width + 0.4, 0.5, thickness]} />
        <meshStandardMaterial color={woodColor} roughness={0.8} />
      </mesh>
      {/* Genre label on front wall */}
      <Text
        position={[0, -height / 2 + 0.25, depth / 2 + 0.06]}
        fontSize={0.15}
        color={genreColor}
        anchorX="center"
        anchorY="middle"
        maxWidth={width + 0.2}
      >
        {genre}
      </Text>
    </group>
  );
}

// --- ShelfContent: genre-sorted grid of crates ---

interface ShelfContentProps {
  records: RecordType[];
  onSelectRecord: (id: number) => void;
}

interface CrateData {
  genre: string;
  records: RecordType[];
}

function ShelfContent({ records, onSelectRecord }: ShelfContentProps) {
  const [selectedId, setSelectedId] = useState<number | null>(null);

  // Group records by primary genre, then split into crates
  const crates = useMemo(() => {
    const groups = new Map<string, RecordType[]>();
    for (const record of records) {
      const genres = record.genres ? JSON.parse(record.genres) : [];
      const genre = genres[0] || "Other";
      if (!groups.has(genre)) groups.set(genre, []);
      groups.get(genre)!.push(record);
    }

    // Sort genres alphabetically, build crates (split large genres)
    const sorted = Array.from(groups.entries()).sort((a, b) =>
      a[0].localeCompare(b[0])
    );

    const result: CrateData[] = [];
    for (const [genre, recs] of sorted) {
      for (let i = 0; i < recs.length; i += RECORDS_PER_CRATE) {
        result.push({
          genre,
          records: recs.slice(i, i + RECORDS_PER_CRATE),
        });
      }
    }
    return result;
  }, [records]);

  // Compute crate positions dynamically (tight packing per row)
  const { cratePositions, gridCenter } = useMemo(() => {
    const positions: { x: number; z: number }[] = [];

    // Group crates into rows
    const rows: CrateData[][] = [];
    for (let i = 0; i < crates.length; i++) {
      const rowIdx = Math.floor(i / CRATES_PER_ROW);
      if (!rows[rowIdx]) rows[rowIdx] = [];
      rows[rowIdx].push(crates[i]);
    }

    let maxRowRight = 0;
    let crateIdx = 0;
    for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
      let xOffset = 0;
      for (let colIdx = 0; colIdx < rows[rowIdx].length; colIdx++) {
        const crate = rows[rowIdx][colIdx];
        const crateWidth = crate.records.length * RECORD_SPACING + 0.4;
        positions[crateIdx] = { x: xOffset, z: rowIdx * ROW_GAP_Z };
        xOffset += crateWidth + CRATE_PADDING_X;
        crateIdx++;
      }
      maxRowRight = Math.max(maxRowRight, xOffset - CRATE_PADDING_X);
    }

    const maxZ = (rows.length - 1) * ROW_GAP_Z + CRATE_DEPTH;
    const center = new THREE.Vector3(maxRowRight / 2, 0, maxZ / 2);

    return { cratePositions: positions, gridCenter: center };
  }, [crates]);

  const handleSelect = useCallback(
    (record: RecordType) => {
      if (selectedId === record.id) {
        setSelectedId(null);
      } else {
        setSelectedId(record.id);
        onSelectRecord(record.id);
      }
    },
    [selectedId, onSelectRecord]
  );

  return (
    <>
      <ambientLight intensity={0.4} />
      <directionalLight position={[5, 8, 5]} intensity={0.8} castShadow />
      <pointLight position={[-3, 3, 5]} intensity={0.3} color="#ffaa66" />

      {/* Floor */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[gridCenter.x, -1.3, gridCenter.z]}
        receiveShadow
      >
        <planeGeometry args={[20, 20]} />
        <meshStandardMaterial color="#222" roughness={0.9} />
      </mesh>

      {crates.map((crate, crateIndex) => {
        const pos = cratePositions[crateIndex];
        if (!pos) return null;

        return (
          <group key={crateIndex} position={[pos.x, 0, pos.z]}>
            <WoodenCrate recordCount={crate.records.length} genre={crate.genre} />
            {crate.records.map((record, localIndex) => (
              <RecordSpine
                key={record.id}
                record={record}
                localIndex={localIndex}
                isSelected={selectedId === record.id}
                onSelect={() => handleSelect(record)}
              />
            ))}
          </group>
        );
      })}

      <OrbitControls
        enablePan
        enableZoom
        minDistance={3}
        maxDistance={15}
        minPolarAngle={Math.PI / 8}
        maxPolarAngle={Math.PI / 2.2}
        target={gridCenter}
      />
    </>
  );
}

// --- Main export ---

interface RecordShelfProps {
  records: RecordType[];
  onSelectRecord: (id: number) => void;
}

export function RecordShelf({ records, onSelectRecord }: RecordShelfProps) {
  return (
    <Canvas
      camera={{ position: [3, 6, 8], fov: 50 }}
      dpr={[1, 1.5]}
      shadows
      gl={{ antialias: true }}
    >
      <Suspense fallback={null}>
        <color attach="background" args={["#1a1a1a"]} />
        <fog attach="fog" args={["#1a1a1a", 10, 25]} />
        <ShelfContent records={records} onSelectRecord={onSelectRecord} />
      </Suspense>
    </Canvas>
  );
}
