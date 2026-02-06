import { NextRequest, NextResponse } from "next/server";

async function searchBandcampTrack(query: string): Promise<{ found: boolean; embedUrl?: string; url?: string }> {
  try {
    // Search Bandcamp for tracks (item_type=t for tracks)
    const searchUrl = `https://bandcamp.com/search?q=${encodeURIComponent(query)}&item_type=t`;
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

    // Find the first track result - look for item_id in search results
    // Pattern: item_id=1234567890&search_item_type=t (the 't' means track)
    const trackIdMatch = html.match(/item_id=(\d{8,})&amp;search_item_type=t/);

    // Also try to find the album ID from the track result for proper embedding
    // Bandcamp tracks need album context for embedding
    const albumIdMatch = html.match(/album_id=(\d+)/);

    if (trackIdMatch) {
      const trackId = trackIdMatch[1];
      const albumId = albumIdMatch ? albumIdMatch[1] : null;

      // If we have album ID, embed the album with the track highlighted
      // Otherwise, embed just the track
      let embedUrl: string;
      if (albumId) {
        embedUrl = `https://bandcamp.com/EmbeddedPlayer/album=${albumId}/size=small/bgcol=ffffff/linkcol=0687f5/track=${trackId}/transparent=true/`;
      } else {
        embedUrl = `https://bandcamp.com/EmbeddedPlayer/track=${trackId}/size=small/bgcol=ffffff/linkcol=0687f5/transparent=true/`;
      }

      // Try to extract the track URL too
      const urlMatch = html.match(/href="(https:\/\/[^"]+\.bandcamp\.com\/track\/[^"]+)"/);

      return {
        found: true,
        embedUrl,
        url: urlMatch ? urlMatch[1] : undefined,
      };
    }

    return { found: false };
  } catch (error) {
    console.error("Bandcamp track search error:", error);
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
    const result = await searchBandcampTrack(query);

    if (result.found) {
      return NextResponse.json({
        found: true,
        url: result.url,
        embedUrl: result.embedUrl,
      });
    }

    return NextResponse.json({ found: false });
  } catch (error) {
    console.error("Bandcamp track search error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 }
    );
  }
}
