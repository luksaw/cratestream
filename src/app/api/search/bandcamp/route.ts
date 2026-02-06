import { NextRequest, NextResponse } from "next/server";

// Bandcamp doesn't have a public API, so we scrape search results

async function searchBandcamp(query: string): Promise<{ found: boolean; embedUrl?: string; url?: string }> {
  try {
    // Search Bandcamp for albums
    const searchUrl = `https://bandcamp.com/search?q=${encodeURIComponent(query)}&item_type=a`;
    const response = await fetch(searchUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      },
    });

    if (!response.ok) {
      return { found: false };
    }

    const html = await response.text();

    // Find the first album result - look for item_id in search results
    // Pattern: item_id=1234567890&search_item_type=a (the 'a' means album)
    const albumIdMatch = html.match(/item_id=(\d{8,})&amp;search_item_type=a/);
    if (albumIdMatch) {
      const albumId = albumIdMatch[1];
      const embedUrl = `https://bandcamp.com/EmbeddedPlayer/album=${albumId}/size=large/bgcol=ffffff/linkcol=0687f5/tracklist=false/artwork=small/transparent=true/`;

      // Try to extract the album URL too
      const urlMatch = html.match(/href="(https:\/\/[^"]+\.bandcamp\.com\/album\/[^"]+)"/);

      return {
        found: true,
        embedUrl,
        url: urlMatch ? urlMatch[1] : undefined,
      };
    }

    return { found: false };
  } catch (error) {
    console.error("Bandcamp search error:", error);
    return { found: false };
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("q");

  if (!query) {
    return NextResponse.json({ error: "Query parameter required" }, { status: 400 });
  }

  try {
    const result = await searchBandcamp(query);

    if (result.found) {
      return NextResponse.json({
        found: true,
        url: result.url,
        embedUrl: result.embedUrl,
      });
    }

    return NextResponse.json({ found: false });
  } catch (error) {
    console.error("Bandcamp search error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 }
    );
  }
}
