import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { fetchDiscogsCollection } from "@/services/discogs";

// In-memory sync status (for simplicity - could use Redis in production)
let syncStatus = {
  isRunning: false,
  progress: 0,
  total: 0,
  lastSync: null as Date | null,
  error: null as string | null,
};

export async function GET() {
  return NextResponse.json(syncStatus);
}

export async function POST() {
  if (syncStatus.isRunning) {
    return NextResponse.json(
      { error: "Sync already in progress" },
      { status: 409 }
    );
  }

  const username = process.env.DISCOGS_USERNAME;
  const token = process.env.DISCOGS_TOKEN;

  if (!username || !token) {
    return NextResponse.json(
      { error: "Discogs credentials not configured" },
      { status: 500 }
    );
  }

  // Start sync in background
  syncStatus = {
    isRunning: true,
    progress: 0,
    total: 0,
    lastSync: null,
    error: null,
  };

  // Don't await - let it run in background
  runSync(username, token).catch((error) => {
    console.error("Sync failed:", error);
    syncStatus.error = error.message;
    syncStatus.isRunning = false;
  });

  return NextResponse.json({ message: "Sync started" });
}

async function runSync(username: string, token: string) {
  try {
    const records = await fetchDiscogsCollection(username, token, (current, total) => {
      syncStatus.progress = current;
      syncStatus.total = total;
    });

    // Upsert all records
    for (const record of records) {
      await prisma.record.upsert({
        where: { discogsId: record.discogsId },
        update: record,
        create: record,
      });
    }

    syncStatus.lastSync = new Date();
    syncStatus.isRunning = false;
  } catch (error) {
    throw error;
  }
}
