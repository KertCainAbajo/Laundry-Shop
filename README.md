# Laundry Shop Finder

Find nearby laundry shops on a map, compare prices and hours, and get walking or driving
directions — Google Maps style, built only on free tools (₱0, no credit card).
See [PLAN.md](PLAN.md) for the full plan. This is **v1** (finder + directions, no login).

## Stack

Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 + shadcn/ui ·
MapLibre GL via `react-map-gl/maplibre` · OpenFreeMap tiles · OpenRouteService directions
(OSRM backup) · Supabase (Postgres + PostGIS) · TanStack Query · Vitest.

## Setup

1. **Install:** `npm install`
2. **Supabase (free plan):** use a new project or an existing one — all tables and functions live
   in their own `laundry` schema, so they won't clash with another app's tables in `public`.
   In **SQL Editor** run these files in order:
   1. `supabase/migrations/20261206000100_schema.sql`
   2. `supabase/migrations/20261206000200_nearby_shops.sql`
   3. `supabase/migrations/20261206000300_rls.sql`
   4. `supabase/migrations/20261206000400_get_shop.sql`
   5. `supabase/seed.sql` — 10 **sample** shops. Change the center point at the top of the file
      to your area first (and `DEFAULT_CENTER` in `lib/config.ts` to match).

   Then go to **Project Settings → Data API → Exposed schemas**, add `laundry`, and save —
   otherwise the app can't see the tables.

   With the Supabase CLI you can instead run `supabase db reset` (it runs migrations + seed);
   you still need to expose the `laundry` schema.
3. **OpenRouteService key:** sign up at <https://openrouteservice.org/dev/#/signup> (run by HeiGIT; the API now lives at `api.heigit.org`). Check the free quota on <https://account.heigit.org/info/plans>.
4. **Env:** copy `.env.example` to `.env.local` and fill in `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `ORS_API_KEY`. `ORS_API_KEY` has no `NEXT_PUBLIC_`
   prefix, so it stays on the server and never reaches the browser.
5. **Run:** `npm run dev` → <http://localhost:3000>

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Production build |
| `npm run typecheck` | Generate route types + `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests (hours, formatting, geo, route API mapping, URL state, filters) |

## Testing live directions on a laptop

Open a shop → **Directions** → **Start**. In development a purple **Dev tools** box appears:
turn on **Simulate walking** to move a fake position along the route (6× walking speed), and
use **Drift 80 m off route** to test automatic re-routing. It is not rendered in production builds.

## How things fit together

- `lib/` — UI-agnostic logic and data access (reusable by the future Expo app):
  `queries.ts` (Supabase RPCs), `hours.ts` (Manila time, after-midnight, 24 h),
  `geo.ts` (off-route / arrival / progress), `routing/` (provider interface: ORS, OSRM),
  `format.ts`, `shops.ts` (filters, pin status), `url-state.ts`, `storage.ts` (localStorage).
- `app/api/route/route.ts` — the only place that talks to the routing API. Validates input,
  rate-limits per IP (30 per 10 min), caches routes for 10 min, and returns clear errors for a
  missing key or a used-up daily quota.
- `hooks/` — geolocation, watch position, nearby shops, route, live navigation, wake lock, URL state.
- `components/` — map, shop, directions UI; `MapApp.tsx` wires them together.
- Switch the map style in `lib/config.ts` (`MAP_STYLE_URL`). Use the OSRM backup with
  `ROUTING_PROVIDER=osrm` (no key, fair use only).

## Staying at ₱0

- Routes are requested only on **Directions**, travel-mode change, and re-route (at most once per
  30 s while live), and are cached per shop + mode in the browser and briefly on the server.
- Shop photos should be compressed before upload (max 1280 px, WebP).
- Keep the map attribution visible ("© OpenStreetMap contributors", OpenFreeMap, and
  "© openrouteservice.org" while a route is shown) — the app does this automatically.

All shops in `supabase/seed.sql` are **sample data** (names end in "(Sample)").
