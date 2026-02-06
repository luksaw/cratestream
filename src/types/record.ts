export interface StreamingLink {
  id: number;
  recordId: number;
  service: "spotify" | "youtube" | "bandcamp";
  url: string;
  embedUrl: string | null;
  matchScore: number | null;
  verified: boolean;
}

export interface Track {
  position: string;
  title: string;
  duration: string;
}

export interface Record {
  id: number;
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
  dateAdded: string | null;
  rating: number | null;
  streamingLinks: StreamingLink[];
}

export interface SyncStatus {
  isRunning: boolean;
  progress: number;
  total: number;
  lastSync: string | null;
  error: string | null;
}
