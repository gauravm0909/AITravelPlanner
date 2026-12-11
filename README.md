# Atlas AI Travel Planner

Pick a destination and total budget to generate a complete travel plan with **places to visit**, **restaurants**, **day-by-day itineraries**, **budget breakdowns**, and **interactive maps**, with persistent saved trips for later.

## Tech Stack
- **Next.js** (App Router, TypeScript, Tailwind CSS)
- **OpenAI API** (`openai` SDK with structured JSON itinerary generation + curated smart fallback when unconfigured)
- **Google Maps API** (Google Maps JavaScript API interactive markers & route polylines + server-side Places/Geocoding enrichment, with an interactive coordinate pin map fallback)
- **Persistent Saved Trips** (`data/trips.json` REST API backed + browser `localStorage` sync)

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Create `.env.local` from `.env.example`:
   ```bash
   cp .env.example .env.local
   ```
   Configure your API keys:
   - `OPENAI_API_KEY`: Enables live AI itinerary generation for any destination.
   - `OPENAI_MODEL`: Optional model override (default: `gpt-4o-mini`).
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`: Enables live Google Maps tiles, markers, and route polylines in the UI.
   - `GOOGLE_MAPS_API_KEY`: Optional server-side key for Google Places & Geocoding coordinate enrichment (falls back to `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`).

   > Note: The app works out of the box even without API keys using the built-in curated/procedural planner and interactive pin map mode.

3. Run the development server:
   ```bash
   npm run dev
   ```
