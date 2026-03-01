import { CollectionGrid } from "@/components/collection-grid";
import { SyncButton } from "@/components/sync-button";
import { HeroSection } from "@/components/hero-section";
import { prisma } from "@/lib/db";

async function getHeroCoverUrls(): Promise<string[]> {
  try {
    const records = await prisma.record.findMany({
      where: { coverImage: { not: null } },
      select: { coverImage: true },
      take: 20,
      orderBy: { dateAdded: "desc" },
    });

    const urls = records
      .map((r) => r.coverImage)
      .filter((url): url is string => url !== null);

    // Pick up to 5 random covers
    const shuffled = urls.sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 5);
  } catch {
    return [];
  }
}

export const dynamic = "force-dynamic";

export default async function Home() {
  const coverUrls = await getHeroCoverUrls();

  return (
    <div className="min-h-screen bg-background">
      <HeroSection coverUrls={coverUrls} />
      <header className="border-b">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">Record Collection</h1>
          <SyncButton />
        </div>
      </header>
      <main className="container mx-auto px-4 py-8">
        <CollectionGrid />
      </main>
    </div>
  );
}
