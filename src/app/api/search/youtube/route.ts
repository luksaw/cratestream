import { NextRequest, NextResponse } from "next/server";

interface YouTubeSearchItem {
  id: { videoId: string };
  snippet: { title: string };
}

interface YouTubeSearchResponse {
  items: YouTubeSearchItem[];
}

interface Track {
  videoId: string;
  title: string;
  embedUrl: string;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("q");

  if (!query) {
    return NextResponse.json({ error: "Query parameter required" }, { status: 400 });
  }

  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ error: "YouTube API key not configured" }, { status: 500 });
  }

  try {
    // Parse artist and album from query
    const parts = query.split(" - ");
    const artist = parts[0]?.trim() || query;
    const album = parts.slice(1).join(" - ").trim() || "";

    // Search for individual tracks from this album
    const searchQuery = album ? `${artist} ${album}` : artist;
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&q=${encodeURIComponent(searchQuery)}&type=video&maxResults=10&key=${apiKey}`
    );

    if (!response.ok) {
      throw new Error(`YouTube search failed: ${response.status}`);
    }

    const data: YouTubeSearchResponse = await response.json();

    if (data.items.length === 0) {
      return NextResponse.json({ found: false });
    }

    // Filter results to only include videos that mention the artist
    const artistLower = artist.toLowerCase();
    const relevantVideos = data.items.filter((item) => {
      const titleLower = item.snippet.title.toLowerCase();
      return titleLower.includes(artistLower);
    });

    // Use filtered results if we have any, otherwise use all results
    const videos = relevantVideos.length > 0 ? relevantVideos : data.items;

    const tracks: Track[] = videos.slice(0, 8).map((video) => ({
      videoId: video.id.videoId,
      title: video.snippet.title,
      embedUrl: `https://www.youtube.com/embed/${video.id.videoId}`,
    }));

    return NextResponse.json({
      found: true,
      tracks,
      // Also include first track as main embedUrl for backwards compatibility
      embedUrl: tracks[0]?.embedUrl,
      url: `https://www.youtube.com/watch?v=${tracks[0]?.videoId}`,
      title: tracks[0]?.title,
    });
  } catch (error) {
    console.error("YouTube search error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 }
    );
  }
}
