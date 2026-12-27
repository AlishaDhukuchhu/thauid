# ThauID — Landmark-Anchored Digital Addressing for Nepal

A mobile-first, PWA-ready Next.js application that anchors any gate or entrance in Nepal to a 3-meter **H3 Resolution 12** spatial cell (`[CITY]-[WARD]-[4-CHAR-HASH]`, e.g. `BKT-05-4K9A`), paired with a nearest Chowk/landmark, a client-compressed WebP gate photo (~100KB), and a 5-second voice direction note.

## Tech Stack
- **Next.js** (App Router, TypeScript)
- **Tailwind CSS** (Modern glassmorphic UI, Plus Jakarta Sans & Inter)
- **MapLibre GL JS** (`maplibre-gl`) with keyless **OpenFreeMap** vector tiles (`https://tiles.openfreemap.org/styles/liberty`)
- **H3 Spatial Indexing** (`h3-js`, Resolution 12 for ~3m gate precision)
- **Supabase** (`@supabase/supabase-js`) for PostgreSQL & public media storage (`thauid-media`)

## Quick Start

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Run immediately (Demo Mode)**
   ```bash
   npm run dev
   ```
   If Supabase credentials are not configured yet, ThauID automatically runs in **Demo Mode** so you can test the MapLibre vector map, H3 code generator, WebP camera compression, 5-second voice recorder, and shareable cards right away. Built-in demo codes `BKT-05-4K9A` and `KTM-16-8M2P` also work on `/id/[code]` and `/api/resolve/[code]`.

3. **Connect Supabase (Production Persistence)**
   - Copy `.env.local.example` to `.env.local` and fill in your Supabase URL and Anon Key:
     ```bash
     cp .env.local.example .env.local
     ```
   - Open your Supabase Dashboard → **SQL Editor** and run [`supabase/schema.sql`](./supabase/schema.sql). This creates:
     - The `public.addresses` table + case-insensitive lookup index
     - MVP Row Level Security (RLS) policies (`SELECT` and `INSERT`)
     - The public `thauid-media` Storage bucket and storage policies

## Routes
- `/` — Full-screen interactive MapLibre pin workspace & collapsible glassmorphic creator sheet
- `/id/[code]` — Fast-loading public shareable address card with mini map, gate photo, audio player, and **Open in Google Maps** CTA
- `/api/resolve/[code]` — Case-insensitive JSON resolution API for logistics & delivery integrations
