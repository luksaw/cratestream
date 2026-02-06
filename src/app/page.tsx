import { CollectionGrid } from "@/components/collection-grid";
import { SyncButton } from "@/components/sync-button";

export default function Home() {
  return (
    <div className="min-h-screen bg-background">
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
