# IronLog — Offline-First Gym Workout & Progress Tracker

IronLog is a modern, offline-first strength training tracker built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Recharts**, **IndexedDB (`idb`)**, **jsPDF**, and **Supabase** (optional cloud sync).

## Features

- **Active Workout Logger & Routine Templates**: Live elapsed timer, previous-session performance hints, set types (`Normal`, `Warmup`, `Dropset`, `Failure`), RPE tracking, automatic PR detection, built-in rest timer with synthesized Web Audio chime, and persistent active-session recovery.
- **Custom Exercise Library**: 32 pre-seeded compound & isolation exercises plus full CRUD for custom exercises, filters by muscle/equipment, form cues, and per-exercise 1RM progression charts & history.
- **Progress Photo Logging & Body Metrics**: Camera/file upload with client-side Canvas compression stored as Blobs in IndexedDB, pose tags (`front`, `side`, `back`, `flexed`, `other`), interactive **Before & After Comparison Slider** (and side-by-side mode), plus body measurement trends.
- **Strength Analytics**: Interactive Epley estimated 1RM progression curves, max weight & session volume toggles, weekly tonnage bar charts, muscle group distribution, 12-week consistency heatmap, and Personal Records leaderboard.
- **Dark & Light Mode**: Sleek athletic dark mode default with crisp light mode and system preference support (`dark` / `light` / `system`).
- **Exportable Workout Reports**: Print-ready report builder with one-click **PDF Download** (`jspdf` + `jspdf-autotable`), **Workouts & Metrics CSV**, and **Full JSON Backup/Restore** (with optional embedded progress photos).
- **Offline Mode & Cloud Synchronization**:
  - Every mutation writes to **IndexedDB** immediately and queues into a persistent outbox (`syncQueue`) with soft-delete tombstones.
  - Built-in **Simulated Offline Mode** toggle to test offline queueing & reconnection recovery anytime.
  - Service Worker (`public/sw.js`) + Web App Manifest (`public/manifest.webmanifest`) for installable offline shell caching.
  - Optional **Supabase Cloud Sync**: bidirectional last-write-wins delta sync + private Storage photo sync with RLS-protected schema in [`supabase/schema.sql`](./supabase/schema.sql).

## Getting Started

```bash
cd ironlog
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm run preview
```

## Optional Supabase Cloud Sync Setup

1. Create a free Supabase project.
2. Open the **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql) (also viewable/copyable inside the app under **Sync & Settings → View SQL Schema**).
3. Either set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env.local` (see `.env.example`), **or** paste them directly in the app under **Sync & Settings**.
4. Sign up / sign in with email & password to sync workouts, custom exercises, routines, measurements, and progress photos across devices.
