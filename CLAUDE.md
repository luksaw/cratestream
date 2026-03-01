# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (port 3000)
npm run build        # Production build
npm run lint         # ESLint (flat config, Next.js core-web-vitals + TypeScript rules)
npx prisma db push   # Apply schema changes to SQLite database
npx prisma generate  # Regenerate Prisma client after schema changes
```

No test framework is configured.

## Environment Variables

Required in `.env` (never committed):
- `DATABASE_URL` — Prisma connection string (default: `file:./prisma/dev.db`)
- `DISCOGS_TOKEN`, `DISCOGS_USERNAME` — Discogs API credentials
- `SPOTIFY_CLIENT_ID`, `SPOTIFY_CLIENT_SECRET` — Spotify API
- `YOUTUBE_API_KEY` — YouTube Data API

## Architecture

**CrateStream** — vinyl record collection browser with Discogs sync, multi-platform streaming search, and 3D visualization.

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript (strict) · Prisma + SQLite · Three.js via React Three Fiber · Tailwind CSS 4 · shadcn/ui (new-york style) · TanStack React Query

### Data Flow

1. **Sync**: POST `/api/sync` → background `runSync()` calls Discogs API (rate-limited: 1 req/sec) → upserts to Prisma → frontend polls GET `/api/sync` for progress. Sync status is **in-memory only** (lost on restart).
2. **Collection**: GET `/api/collection` → all records with streaming links → cached by TanStack Query (1-min stale time).
3. **Streaming search**: `/api/search/{spotify,youtube,bandcamp}` — Spotify uses OAuth client credentials (token cached with TTL), YouTube uses Data API, Bandcamp uses HTML scraping.
4. **Image proxy**: `/api/image-proxy` proxies Discogs CDN images to avoid CORS in WebGL textures. Whitelisted domains: `i.discogs.com`, `st.discogs.com`. 1-day cache headers.

### Key Patterns

- **Client/server split**: Page and layout are server components. All interactive UI uses `"use client"`. 3D components are loaded with `dynamic(() => import(...), { ssr: false })`.
- **Path alias**: `@/*` maps to `./src/*`.
- **Database**: SQLite file at `prisma/dev.db`. Two tables: `Record` (Discogs data with JSON-as-string fields for genres/styles/labels/tracklist) and `StreamingLink` (one per service per record, cascade delete).
- **Prisma singleton**: `src/lib/db.ts` — prevents multiple instances in dev hot reload.
- **Styling**: Tailwind 4 via `@tailwindcss/postcss`. Theme uses oklch color variables in `globals.css`. `cn()` utility in `src/lib/utils.ts` (clsx + tailwind-merge).

### Three.js / 3D Components (`src/components/three/`)

All 3D components require `ssr: false` dynamic import. Key scenes:
- **record-shelf.tsx**: Crate browser — records grouped by genre into wooden crates in a grid. Records lift up on click to show cover art. Lazy texture loading (only selected record). Uses drei `Text` for crate labels only (not per-spine — performance).
- **vinyl-scene.tsx** + **vinyl-record.tsx**: Spinning vinyl record viewer used in the expanded record detail panel.
- **background-scene.tsx**: Hero section 3D background canvas.

### API Routes

| Route | Purpose |
|-------|---------|
| `/api/sync` (POST/GET) | Trigger Discogs sync / poll status |
| `/api/collection` (GET) | All records with streaming links |
| `/api/records/[id]/tracklist` (GET) | Fetch tracklist from Discogs |
| `/api/search/spotify[/track]` (GET) | Spotify album/track search |
| `/api/search/youtube[/track]` (GET) | YouTube album/track search |
| `/api/search/bandcamp[/track]` (GET) | Bandcamp album/track scraping |
| `/api/image-proxy` (GET) | CORS proxy for Discogs images |

### Next.js Config

`next.config.ts` transpiles Three.js packages (`three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`) and allows remote images from `*.discogs.com`.
