# CrateStream

A vinyl record collection browser with Discogs sync, multi-platform streaming, and interactive 3D visualization. Import your Discogs collection, dig through virtual crates in 3D, and stream albums on Spotify, YouTube, or Bandcamp — all from one place.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8)
![Prisma](https://img.shields.io/badge/Prisma-SQLite-2d3748)
![Three.js](https://img.shields.io/badge/Three.js-R3F-049ef4)

<img width="1044" height="893" alt="cratestream" src="https://github.com/user-attachments/assets/993610b0-673d-4f81-8072-53ed5abbcad8" />

## Features

- **Discogs Import** — Sync your full vinyl collection with one click. Handles pagination and rate limits automatically.
- **Responsive Grid** — Browse records in a 2–6 column adaptive grid with album artwork, genres, and year badges.
- **3D Crate Browser** — Switch to a Three.js-powered 3D view where records are grouped by genre into wooden crates. Click a spine to lift a record and reveal its cover art.
- **Spinning Vinyl Viewer** — Expand any record to see a physically-modeled vinyl disc spinning with procedural grooves and center label art.
- **3D Hero Section** — Animated landing with floating album covers, ambient particles, and bloom/vignette post-processing.
- **Expandable Detail View** — Click any record to see artist, title, year, format, rating, genres, styles, labels, and tracklist.
- **Multi-Platform Streaming** — Search and play albums or individual tracks via embedded Spotify, YouTube, and Bandcamp players.
- **Random Pick** — Can't decide what to listen to? Hit the dice button for a full-screen particle burst and a random selection.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 (strict) |
| Styling | Tailwind CSS 4 + shadcn/ui |
| 3D | Three.js via React Three Fiber + Drei + Postprocessing |
| Data Fetching | TanStack React Query |
| Database | SQLite via Prisma |
| APIs | Discogs, Spotify, YouTube Data API, Bandcamp (scraping) |

## Getting Started

### Prerequisites

- Node.js 18+
- A [Discogs](https://www.discogs.com/settings/developers) personal access token
- A [Spotify](https://developer.spotify.com/dashboard) app (client ID + secret)
- A [YouTube Data API](https://console.cloud.google.com/) key

### Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/luksaw/cratestream.git
   cd cratestream
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Create a `.env` file in the project root:

   ```env
   DISCOGS_USERNAME=your_discogs_username
   DISCOGS_TOKEN=your_discogs_token
   SPOTIFY_CLIENT_ID=your_spotify_client_id
   SPOTIFY_CLIENT_SECRET=your_spotify_client_secret
   YOUTUBE_API_KEY=your_youtube_api_key
   DATABASE_URL=file:./dev.db
   ```

4. Initialize the database:

   ```bash
   npx prisma db push
   ```

5. Start the dev server:

   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) and hit **Sync** to import your Discogs collection.

## Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── collection/          # GET full record collection
│   │   ├── sync/                # POST trigger / GET poll sync status
│   │   ├── records/[id]/tracklist/ # GET tracklist (lazy-cached from Discogs)
│   │   ├── image-proxy/         # CORS proxy for Discogs CDN images (WebGL)
│   │   └── search/
│   │       ├── spotify/         # Album + track search (OAuth)
│   │       ├── youtube/         # Album + track search (Data API)
│   │       └── bandcamp/        # Album + track search (HTML scraping)
│   ├── layout.tsx               # Root layout with providers
│   └── page.tsx                 # Home page (server component)
├── components/
│   ├── hero-section.tsx         # 3D animated hero with floating covers
│   ├── collection-grid.tsx      # Grid + 3D view toggle, random pick
│   ├── record-card.tsx          # Grid item (artwork, artist, title)
│   ├── record-expanded.tsx      # Detail view with vinyl scene & streaming
│   ├── tracklist.tsx            # Per-track list with inline playback
│   ├── streaming-buttons.tsx    # Embedded players per service
│   ├── sync-button.tsx          # Sync trigger with progress polling
│   ├── providers.tsx            # TanStack Query provider
│   ├── ui/                      # shadcn/ui primitives
│   └── three/                   # All Three.js components (SSR disabled)
│       ├── record-shelf.tsx     # 3D crate browser (genre crates + record spines)
│       ├── vinyl-scene.tsx      # Spinning vinyl viewer wrapper
│       ├── vinyl-record.tsx     # Procedural vinyl disc with grooves
│       ├── background-scene.tsx # Hero 3D background canvas
│       ├── floating-particles.tsx # GLSL ambient particle system
│       ├── particle-burst.tsx   # GLSL explosion effect (random pick)
│       ├── random-overlay.tsx   # Full-screen particle burst overlay
│       ├── scene-effects.tsx    # Bloom + vignette post-processing
│       └── texture-utils.ts    # Image proxy URL helper
├── services/
│   └── discogs.ts               # Discogs API client (collection + tracklist)
├── lib/
│   ├── db.ts                    # Prisma singleton
│   └── utils.ts                 # cn() class merge utility
└── types/
    └── record.ts                # TypeScript interfaces
prisma/
└── schema.prisma                # Record + StreamingLink models
```

## API Routes

| Route | Method | Description |
|---|---|---|
| `/api/sync` | POST | Trigger Discogs collection sync |
| `/api/sync` | GET | Poll sync progress |
| `/api/collection` | GET | All records with streaming links |
| `/api/records/[id]/tracklist` | GET | Tracklist (lazy-cached from Discogs) |
| `/api/search/spotify` | GET | Spotify album search |
| `/api/search/spotify/track` | GET | Spotify track search |
| `/api/search/youtube` | GET | YouTube album search |
| `/api/search/youtube/track` | GET | YouTube track search |
| `/api/search/bandcamp` | GET | Bandcamp album search (scraping) |
| `/api/search/bandcamp/track` | GET | Bandcamp track search (scraping) |
| `/api/image-proxy` | GET | CORS proxy for Discogs images |

## License

MIT
