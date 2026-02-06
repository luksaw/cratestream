import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function GET() {
  try {
    const records = await prisma.record.findMany({
      include: {
        streamingLinks: true,
      },
      orderBy: {
        dateAdded: "desc",
      },
    });

    return NextResponse.json(records);
  } catch (error) {
    console.error("Failed to fetch collection:", error);
    return NextResponse.json(
      { error: "Failed to fetch collection" },
      { status: 500 }
    );
  }
}
