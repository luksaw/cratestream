"use client";

import dynamic from "next/dynamic";

const BackgroundScene = dynamic(
  () => import("@/components/three/background-scene").then((mod) => mod.BackgroundScene),
  { ssr: false }
);

interface HeroSectionProps {
  coverUrls: string[];
}

export function HeroSection({ coverUrls }: HeroSectionProps) {
  return (
    <section className="relative h-[50vh] min-h-[350px] max-h-[500px] overflow-hidden bg-black">
      {/* 3D Canvas background */}
      <div className="absolute inset-0">
        <BackgroundScene coverUrls={coverUrls} />
      </div>

      {/* HTML text overlay */}
      <div className="relative z-10 flex items-center justify-center h-full pointer-events-none">
        <div className="text-center">
          <h1 className="text-5xl md:text-7xl font-bold text-white tracking-tight drop-shadow-lg">
            Record Collection
          </h1>
          <p className="mt-3 text-lg md:text-xl text-white/60 font-light">
            Explore your vinyl in 3D
          </p>
        </div>
      </div>

      {/* Bottom gradient fade */}
      <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-background to-transparent" />
    </section>
  );
}
