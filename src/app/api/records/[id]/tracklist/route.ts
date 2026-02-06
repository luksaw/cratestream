import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { fetchReleaseTracklist } from "@/services/discogs";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const recordId = parseInt(id, 10);

  if (isNaN(recordId)) {
    return NextResponse.json({ error: "Invalid record ID" }, { status: 400 });
  }

  try {
    const record = await prisma.record.findUnique({
      where: { id: recordId },
    });

    if (!record) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    // If we already have the tracklist cached, return it
    if (record.tracklist) {
      return NextResponse.json({ tracklist: JSON.parse(record.tracklist) });
    }

    // Fetch tracklist from Discogs
    const token = process.env.DISCOGS_TOKEN;
    if (!token) {
      return NextResponse.json({ error: "Discogs token not configured" }, { status: 500 });
    }

    const tracklist = await fetchReleaseTracklist(record.discogsId, token);

    // Cache the tracklist in the database
    await prisma.record.update({
      where: { id: recordId },
      data: { tracklist: JSON.stringify(tracklist) },
    });

    return NextResponse.json({ tracklist });
  } catch (error) {
    console.error("Failed to fetch tracklist:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to fetch tracklist" },
      { status: 500 }
    );
  }
}
