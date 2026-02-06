import { NextRequest, NextResponse } from "next/server";

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

interface SpotifyAlbum {
  id: string;
  name: string;
  external_urls: { spotify: string };
  uri: string;
}

interface SpotifySearchResponse {
  albums: {
    items: SpotifyAlbum[];
  };
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function getSpotifyToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.token;
  }

  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    throw new Error("Spotify credentials not configured");
  }

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString("base64")}`,
    },
    body: "grant_type=client_credentials",
  });

  if (!response.ok) {
    throw new Error("Failed to get Spotify token");
  }

  const data: SpotifyTokenResponse = await response.json();
  cachedToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in - 60) * 1000, // Refresh 1 minute early
  };

  return cachedToken.token;
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("q");

  if (!query) {
    return NextResponse.json({ error: "Query parameter required" }, { status: 400 });
  }

  try {
    const token = await getSpotifyToken();

    // Parse "Artist - Album" format for more accurate search
    let spotifyQuery = query;
    const parts = query.split(" - ");
    if (parts.length >= 2) {
      const artist = parts[0].trim();
      const album = parts.slice(1).join(" - ").trim();
      // Use Spotify's field filters for more accurate results
      spotifyQuery = `artist:${artist} album:${album}`;
    }

    const searchResponse = await fetch(
      `https://api.spotify.com/v1/search?q=${encodeURIComponent(spotifyQuery)}&type=album&limit=5`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!searchResponse.ok) {
      throw new Error(`Spotify search failed: ${searchResponse.status}`);
    }

    const data: SpotifySearchResponse = await searchResponse.json();

    if (data.albums.items.length === 0) {
      return NextResponse.json({ found: false });
    }

    // Try to find the best matching album
    let album = data.albums.items[0];

    if (parts.length >= 2) {
      const searchedAlbum = parts.slice(1).join(" - ").trim().toLowerCase();
      // Look for an album with matching name
      const betterMatch = data.albums.items.find((a) =>
        a.name.toLowerCase() === searchedAlbum ||
        a.name.toLowerCase().includes(searchedAlbum) ||
        searchedAlbum.includes(a.name.toLowerCase())
      );
      if (betterMatch) {
        album = betterMatch;
      }
    }

    return NextResponse.json({
      found: true,
      url: album.external_urls.spotify,
      embedUrl: `https://open.spotify.com/embed/album/${album.id}?utm_source=generator`,
      name: album.name,
    });
  } catch (error) {
    console.error("Spotify search error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Search failed" },
      { status: 500 }
    );
  }
}
