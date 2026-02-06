const DISCOGS_API_BASE = "https://api.discogs.com";
const RATE_LIMIT_DELAY = 1000; // 1 second between requests (60 req/min)

interface DiscogsRelease {
  id: number;
  basic_information: {
    id: number;
    title: string;
    year: number;
    cover_image: string;
    artists: { name: string }[];
    formats: { name: string }[];
    genres: string[];
    styles: string[];
    labels: { name: string }[];
  };
  rating: number;
  date_added: string;
}

interface DiscogsTrack {
  position: string;
  title: string;
  duration: string;
}

interface DiscogsReleaseDetails {
  tracklist: DiscogsTrack[];
}

interface DiscogsCollectionResponse {
  pagination: {
    page: number;
    pages: number;
    per_page: number;
    items: number;
  };
  releases: DiscogsRelease[];
}

export interface TrackData {
  position: string;
  title: string;
  duration: string;
}

export interface RecordData {
  discogsId: number;
  artist: string;
  title: string;
  year: number | null;
  format: string | null;
  coverImage: string | null;
  genres: string | null;
  styles: string | null;
  labels: string | null;
  tracklist: string | null;
  dateAdded: Date | null;
  rating: number | null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function fetchDiscogsCollection(
  username: string,
  token: string,
  onProgress?: (current: number, total: number) => void
): Promise<RecordData[]> {
  const records: RecordData[] = [];
  let page = 1;
  let totalPages = 1;

  while (page <= totalPages) {
    const url = `${DISCOGS_API_BASE}/users/${username}/collection/folders/0/releases?page=${page}&per_page=100`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Discogs token=${token}`,
        "User-Agent": "RecordCollectionApp/1.0",
      },
    });

    if (!response.ok) {
      throw new Error(`Discogs API error: ${response.status} ${response.statusText}`);
    }

    const data: DiscogsCollectionResponse = await response.json();
    totalPages = data.pagination.pages;

    for (const release of data.releases) {
      const info = release.basic_information;
      records.push({
        discogsId: info.id,
        artist: info.artists.map((a) => a.name).join(", "),
        title: info.title,
        year: info.year || null,
        format: info.formats.map((f) => f.name).join(", ") || null,
        coverImage: info.cover_image || null,
        genres: info.genres.length > 0 ? JSON.stringify(info.genres) : null,
        styles: info.styles.length > 0 ? JSON.stringify(info.styles) : null,
        labels: info.labels.length > 0 ? JSON.stringify(info.labels.map((l) => l.name)) : null,
        tracklist: null, // Fetched separately via fetchReleaseTracklist
        dateAdded: release.date_added ? new Date(release.date_added) : null,
        rating: release.rating || null,
      });
    }

    onProgress?.(page, totalPages);

    if (page < totalPages) {
      await sleep(RATE_LIMIT_DELAY);
    }
    page++;
  }

  return records;
}

export async function fetchReleaseTracklist(
  releaseId: number,
  token: string
): Promise<TrackData[]> {
  const url = `${DISCOGS_API_BASE}/releases/${releaseId}`;

  const response = await fetch(url, {
    headers: {
      Authorization: `Discogs token=${token}`,
      "User-Agent": "RecordCollectionApp/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(`Discogs API error: ${response.status} ${response.statusText}`);
  }

  const data: DiscogsReleaseDetails = await response.json();

  return data.tracklist
    .filter((track) => track.title) // Filter out empty tracks (like side headers)
    .map((track) => ({
      position: track.position || "",
      title: track.title,
      duration: track.duration || "",
    }));
}
