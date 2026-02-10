# CrateStream

A vinyl record collection viewer and streaming aggregator. Import your Discogs collection, browse your records, and instantly stream them on Spotify, YouTube, or Bandcamp — all from one place.

![Next.js](https://img.shields.io/badge/Next.js-16-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8)
![Prisma](https://img.shields.io/badge/Prisma-SQLite-2d3748)

<img width="1044" height="893" alt="cratestream" src="https://github.com/user-attachments/assets/993610b0-673d-4f81-8072-53ed5abbcad8" />

## Features

- **Discogs Import** — Sync your full vinyl collection with one click. Handles pagination and rate limits automatically.
- **Responsive Grid** — Browse records in a 2–6 column adaptive grid with album artwork, genres, and year badges.
- **Expandable Detail View** — Click any record to see artist, title, year, format, rating, genres, styles, labels, and tracklist.
- **Multi-Platform Streaming** — Search and play albums directly via embedded Spotify, YouTube, and Bandcamp players.
- **Random Pick** — Can't decide what to listen to? Hit the dice button.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript 5 |
| Styling | Tailwind CSS 4 + shadcn/ui |
| Data Fetching | TanStack Query |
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
│   │   ├── collection/     # GET collection
│   │   ├── sync/           # POST/GET sync status
│   │   └── search/         # Spotify, YouTube, Bandcamp search
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── collection-grid.tsx # Main grid with expand/collapse
│   ├── record-card.tsx     # Grid item (artwork, artist, title)
│   ├── record-expanded.tsx # Detail view with tracklist & streaming
│   ├── streaming-buttons.tsx # Embedded players per service
│   └── sync-button.tsx     # Sync trigger with progress
├── services/
│   └── discogs.ts          # Discogs API client
├── lib/
│   └── db.ts               # Prisma singleton
└── types/
    └── record.ts           # TypeScript interfaces
prisma/
└── schema.prisma           # Record + StreamingLink models
```

## License

MIT
