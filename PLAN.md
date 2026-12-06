# Laundry Shop Finder — Project Plan

A **website** (works on phone and desktop browsers) that helps people living in boarding houses, dorms, and apartments find laundry shops near them, Google Maps style (but built on free, open map tools): the map shows where you are and pins the nearby laundry shops. Compare prices, services, and hours, see what's open, and get **in-app directions like Google Maps**: a route line from where you are to the shop, distance and travel time, step-by-step directions, and a live mode that follows you as you walk or ride. **No booking** — the app only finds shops and guides you there. A mobile app can come after, reusing the same Supabase backend.

**Project type:** Personal project — **₱0 cost, no credit card**, simple setup, ship small versions.
**Order:** Website first → mobile app (React Native + Expo) later.

---

## 1. Users

| Role | What they do |
|---|---|
| **Customer** | Finds nearby shops, compares prices, gets directions to a shop, saves favorites, leaves reviews |
| **Shop owner** | Claims/registers a shop, edits prices, services, hours, photos |
| **Admin** (me) | Approves shops, moderates reviews, seeds data |

---

## 2. Features by version

### v1 — Finder (no login required)
- [ ] Google Maps-style map: blue dot for the user, laundry pins for nearby shops, tap a pin for a preview card (section 3b)
- [ ] Detect location with the browser's Geolocation API, or let the user set it manually by clicking the map
- [ ] List of nearby shops sorted by distance ("350 m" / "1.2 km")
- [ ] Radius filter: 500 m / 1 km / 3 km / 5 km
- [ ] Shop details page (`/shop/[id]`, shareable link):
  - name, address, photos
  - services + prices (per kg / per load / per item)
  - weekly hours and an "Open now" / "Closed" badge
  - contact number (tap-to-call on phones)
  - **Directions** button (starts in-app directions, section 3c)
- [ ] **In-app directions, Google Maps style** (section 3c): route line on the map, distance + travel time, walking/driving modes, step-by-step list, live "follow me" mode, arrival message
- [ ] **"Take me to the nearest open shop"** button: one tap picks the closest open shop and starts directions
- [ ] Filters: open now, max price per kg, self-service, drop-off, pickup & delivery, ironing, dry clean
- [ ] Search by shop name
- [ ] Favorites and saved places ("My boarding house", "School") stored in the browser (localStorage)
- [ ] Responsive: phone layout and desktop layout (section 3b)

### v2 — Accounts & owners
- [ ] Sign up / log in (email + password, Google sign-in optional)
- [ ] Favorites and saved places synced to the account
- [ ] Ratings (1–5) and written reviews
- [ ] Owner flow: register a new shop (pick location on the map) or claim an existing one
- [ ] Owner dashboard (`/dashboard`): edit shop info, services, prices, hours, photos
- [ ] Admin pages (`/admin`): approve/reject shops and claims, hide reviews

### v3 — Extras
- [ ] Price estimator: enter estimated kg and compare totals across nearby shops
- [ ] "Busy" indicator set by the owner
- [ ] Directions from a saved place (e.g. "from My boarding house") instead of the current location
- [ ] Address search (free geocoding, e.g. Photon or Nominatim, following their usage rules)
- [ ] Dark map style
- [ ] Installable PWA (add to home screen)

### Later / maybe
- Mobile app (React Native + Expo) using the same Supabase backend
- Promos, self-service machine availability

### Not doing
- Booking, pickup/delivery orders, payments

---

## 3. Tech stack

| Layer | Choice | Reason |
|---|---|---|
| Framework | **Next.js (App Router) + TypeScript** | Pages + server code in one project, great for SEO-friendly shop pages |
| Styling | **Tailwind CSS** + **shadcn/ui** components | Fast, clean UI |
| Map | **MapLibre GL JS** via **`react-map-gl/maplibre`** | Free, open-source map library that looks and feels like Google Maps (smooth zoom, rotate, vector map) |
| Map tiles (the map picture) | **OpenFreeMap** (`https://tiles.openfreemap.org/styles/liberty`) | Free, **no API key, no account, no card**, built on OpenStreetMap data. Backup: MapTiler free plan (free key, no card) |
| Pin clustering | MapLibre's built-in GeoJSON clustering | Free, no extra library |
| Blue dot | MapLibre `GeolocateControl` / custom marker | Blue dot + accuracy circle, like Google Maps |
| Location | Browser **Geolocation API** (`navigator.geolocation`) | Free; works on `localhost` and HTTPS |
| Backend | **Supabase** (Postgres, Auth, Storage, Realtime) | Free tier, everything in one place; the future mobile app reuses it |
| Geo queries | **PostGIS** (`geography(Point)`, `ST_DWithin`, `ST_Distance`) | Fast "shops within X meters, sorted by distance" |
| Data fetching | `@supabase/supabase-js` + TanStack Query (client) | Caching, loading/error states |
| Local storage | localStorage (v1 favorites/saved places) | No account needed |
| Directions (route) | **OpenRouteService** Directions API (`foot-walking`, `driving-car`), called from a Next.js server route so the key stays private | Free key, **no card**; route line, distance, time, and step-by-step instructions. Free plan has a daily request limit, plenty for a personal project. Backup: OSRM servers at `routing.openstreetmap.de` (no key, fair use) |
| Live tracking | `navigator.geolocation.watchPosition` | Moves the blue dot and updates the remaining distance as the user walks |
| Voice turn-by-turn | "Open in Google Maps" link (`https://www.google.com/maps/dir/?api=1&destination=LAT,LNG`) | A plain link is free, no key; hands off to the Google Maps app for voice navigation |
| Hosting | **Vercel** free tier | Push to GitHub → deployed with HTTPS |

**Cost: ₱0, no credit card anywhere.**
- OpenFreeMap: no key or sign-up needed.
- OpenRouteService: sign up for a free key; keep it on the server; only request a route when the user taps **Directions**, cache it, and re-route only if the user goes ~50 m off the route.
- Supabase and Vercel: free tiers.
- **Attribution is required** and must stay visible on the map: "© OpenStreetMap contributors", "OpenFreeMap", and "© openrouteservice.org" when showing a route. MapLibre's attribution control handles the map part.
- No Google API keys at all. (The "Open in Google Maps" link is just a normal link.)
- If the site ever gets big: self-host tiles (Protomaps PMTiles) and routing (OSRM or Valhalla).

### Full cost check — everything is free

| What | Tool | Cost | Card needed? | Free-plan limits to know |
|---|---|---|---|---|
| Code editor | VS Code | Free | No | — |
| Code hosting | GitHub | Free | No | Private repos are free |
| Framework + UI | Next.js, React, Tailwind, shadcn/ui, TanStack Query | Free (open source) | No | — |
| Map library | MapLibre GL JS, react-map-gl | Free (open source) | No | — |
| Map tiles | OpenFreeMap | Free | No (no account) | Keep attribution visible |
| Directions | OpenRouteService | Free plan | No | Daily request limit; cache routes, re-route sparingly |
| Backup directions | routing.openstreetmap.de (OSRM) | Free | No (no key) | Fair use only |
| Database, auth, photo storage | Supabase Free | Free | No | 500 MB database, 1 GB file storage; **project pauses after ~7 days with no activity** (un-pause with one click); built-in auth emails are limited to a few per hour |
| Hosting | Vercel Hobby | Free | No | For personal, **non-commercial** use; free `*.vercel.app` address |
| Domain | `your-app.vercel.app` | Free | No | A custom `.com` would cost money — skip for now |
| Google sign-in (v2, optional) | Google OAuth client | Free | No | Only the OAuth client, no Maps APIs |
| Tests | Vitest | Free (open source) | No | — |

**Rules to stay at ₱0**
- Never add a library or service that needs a credit card or a paid plan. Check first.
- Compress shop photos before upload (e.g. max 1280 px, WebP) so storage stays under 1 GB.
- If the site ever earns money (ads, paid listings), Vercel Hobby no longer fits — revisit hosting then.

**Not free:** Claude Code itself needs a paid Claude plan (or API credits). Everything you build with it, and everything the site runs on, is free.

---

## 3b. Map experience (Google Maps style)

**On open**
1. Ask for location permission.
2. Map zooms to the user's position (about 1 km across).
3. The user is shown as a **blue dot** with a pale accuracy circle.
4. Nearby laundry shops load automatically and appear as **pins**.

**Pins**
- Custom laundry pin (washing-machine icon) instead of the default red pin.
- Color shows status: **green** = open now, **gray** = closed, **orange** = busy.
- Optional price label, e.g. "₱25/kg".
- Overlapping pins at low zoom → **cluster bubble** with a count; click to zoom in.
- Selected pin grows and is highlighted.

**Layout — desktop (like Google Maps on a computer)**
- Map fills the page.
- **Left side panel** (~400 px): search bar, filter chips, and the scrollable list of nearby shops.
- Clicking a pin or a list item shows that shop's **details in the side panel** (with a back arrow to the list); hovering a list item highlights its pin.

**Layout — phone (like the Google Maps app)**
- Full-screen map.
- Floating rounded **search bar** at the top and horizontal **filter chips** under it.
- **Bottom sheet** with the shop list: drag up to expand, down to see more map.
- Tap a pin → a **preview card** slides up (photo, name, rating, distance, "Open · Closes 9 PM", cheapest price, Directions · Call · Details).
- Tap empty map → card closes.

**Shared controls**
- Filter chips: Open now · Self-service · Pickup & delivery · Under ₱30/kg · Ironing · Radius (500 m / 1 km / 3 km / 5 km).
- **"Search this area"** button after the user pans; re-queries around the map center.
- **"My location"** button re-centers on the blue dot.
- Map style hides the map's own shop/business icons (remove the POI layers from the style) so the laundry pins stand out. Light style by default; dark style optional later.

**If location is denied or unavailable**
- Map centered on a default area, banner "Turn on location to see shops near you", and the user can click the map to set their location.

---

## 3c. Directions (Google Maps style)

**Starting directions**
- From the pin preview card, the side panel, the details page, or the **"Nearest open shop"** button.

**Route preview**
1. A **blue route line** is drawn from the blue dot to the shop's pin; the map zooms to fit the whole route.
2. Top of the panel/sheet: **From: Your location → To: [Shop name]**.
3. **Travel mode chips:** 🚶 Walk · 🚗 Drive (Walk selected by default — most users are close by).
4. Summary: **"8 min (650 m)"**, plus the shop's status, e.g. "Open · Closes 9 PM". Warn if the shop will be closed when the user arrives.
5. **Steps list**: "Head north on Rizal St", "Turn right onto Bonifacio St · 120 m", … Tapping a step zooms the map to that point.
6. Buttons: **Start** · **Open in Google Maps** (for voice navigation) · **✕ Close**.

**Live mode ("Start")**
- Map follows the user; the blue dot moves with GPS (`watchPosition`), with a heading arrow if the device gives one.
- Banner at the top with the **next turn** and distance to it ("In 50 m, turn left onto Mabini St").
- Bottom bar: **remaining time and distance**, arrival time, and an **End** button.
- The part of the line already walked turns gray.
- If the user goes ~50 m off the route → **automatically re-route** (one new route request, at most once every 30 s).
- Within ~30 m of the shop → **"You've arrived at [Shop name]"** card with the shop's hours, prices, and call button.
- Keep the screen awake during live mode (Screen Wake Lock API where supported).

**Notes**
- Live mode in a browser works best with the phone unlocked and the page open; for voice and background navigation, use **Open in Google Maps**.
- If the route request fails, show the straight-line distance and the "Open in Google Maps" button.

---

## 4. Database schema (Supabase / Postgres)

```sql
create extension if not exists postgis;

-- profiles: extends auth.users (v2)
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  role text not null default 'customer' check (role in ('customer','owner','admin')),
  created_at timestamptz default now()
);

create table shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references profiles(id),
  name text not null,
  address text,
  phone text,
  location geography(Point, 4326) not null,
  photos text[] default '{}',
  has_self_service boolean default false,
  has_dropoff boolean default true,
  has_pickup_delivery boolean default false,
  is_verified boolean default false,
  is_busy boolean default false,
  created_at timestamptz default now()
);
create index shops_location_idx on shops using gist (location);

-- one row per day; day_of_week 0 = Sunday
create table shop_hours (
  shop_id uuid references shops on delete cascade,
  day_of_week int check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  is_closed boolean default false,
  primary key (shop_id, day_of_week)
);

create table services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops on delete cascade,
  name text not null,              -- e.g. 'Wash-Dry-Fold', 'Ironing', 'Comforter'
  price numeric(10,2) not null,
  unit text not null check (unit in ('kg','load','item')),
  min_quantity numeric(10,2)       -- e.g. minimum 3 kg
);

create table reviews (               -- v2
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references shops on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  is_hidden boolean default false,
  created_at timestamptz default now(),
  unique (shop_id, user_id)
);

create table favorites (             -- v2
  user_id uuid references profiles(id) on delete cascade,
  shop_id uuid references shops on delete cascade,
  primary key (user_id, shop_id)
);
```

### Nearby query (RPC function)

```sql
create or replace function nearby_shops(lat double precision, lng double precision, radius_m int default 3000)
returns table (id uuid, name text, address text, distance_m double precision,
               lat double precision, lng double precision, avg_rating numeric)
language sql stable as $$
  select s.id, s.name, s.address,
         st_distance(s.location, st_makepoint(lng, lat)::geography) as distance_m,
         st_y(s.location::geometry) as lat,
         st_x(s.location::geometry) as lng,
         (select avg(r.rating) from reviews r where r.shop_id = s.id and not r.is_hidden) as avg_rating
  from shops s
  where s.is_verified
    and st_dwithin(s.location, st_makepoint(lng, lat)::geography, radius_m)
  order by distance_m;
$$;
```

### Row Level Security (summary)
- `shops`, `services`, `shop_hours`, visible reviews: **public read**
- Owners: insert/update only rows for shops where `owner_id = auth.uid()`
- Reviews/favorites: users manage only their own rows
- Admin: full access via `role = 'admin'` check

---

## 5. Pages

**Public / customer**
- `/` — the map (section 3b); directions open on top of it (section 3c), e.g. `/?directions=SHOP_ID&mode=walk` so a route can be shared
- `/shop/[id]` — shop details (also opens inside the side panel/sheet on `/`)
- `/favorites` — saved shops and saved places
- (v2) `/login`, `/signup`, `/account`

**Owner (v2+)** — `/dashboard`, `/dashboard/shop`, `/dashboard/services`, `/dashboard/hours`, `/dashboard/photos`

**Admin (v2+)** — `/admin/shops`, `/admin/claims`, `/admin/reviews`

---

## 6. Data plan
- **Seed manually** in my own area first (20–50 shops): walk the area, record name, location (pin), prices, hours, services, photo.
- Keep `supabase/seed.sql` in the repo.
- v2: owners register or claim shops; admin approves.
- Don't copy shop data from Google Maps (against Google's terms). Optional: shops already tagged `shop=laundry` / `shop=dry_cleaning` in OpenStreetMap can be used as a starting list (OSM data is open; keep the attribution).

---

## 7. Project structure (suggested)

```
laundry-finder-web/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                # map page
│   ├── shop/[id]/page.tsx      # shop details
│   ├── favorites/page.tsx
│   └── api/route/route.ts      # server route: calls OpenRouteService with the server-only key
├── components/
│   ├── map/                    # LaundryMap, ShopPin, UserLocationDot, Clusterer, MyLocationButton, SearchAreaButton
│   ├── directions/             # RouteLine, DirectionsPanel, TravelModeChips, StepsList, NextTurnBanner, LiveNavBar, ArrivedCard
│   ├── shop/                   # ShopCard, ShopPreviewCard, ShopDetails, OpenBadge, PriceList
│   ├── SidePanel.tsx           # desktop
│   ├── BottomSheet.tsx         # phone
│   ├── SearchBar.tsx
│   └── FilterChips.tsx
├── lib/
│   ├── supabase/               # browser + server clients
│   ├── queries.ts              # nearbyShops, getShop...
│   ├── hours.ts                # isOpenNow(), closesAt()
│   ├── format.ts               # formatDistance(), formatDuration(), formatPeso()
│   ├── geo.ts                  # distance to route, off-route check, arrival check, progress along route
│   ├── routes.ts               # fetchRoute() client → /api/route (GeoJSON route + steps)
│   └── storage.ts              # localStorage favorites / saved places
├── hooks/                      # useGeolocation, useWatchPosition, useNearbyShops, useRoute, useLiveNavigation, useWakeLock, useMediaQuery
├── types/
├── supabase/
│   ├── migrations/             # schema + RPC + RLS
│   └── seed.sql
└── .env.local                  # NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY, server-only ORS_API_KEY (not committed)
```

---

## 8. Milestones

| # | Milestone | Done when |
|---|---|---|
| 1 | Supabase setup | Tables, PostGIS, `nearby_shops` RPC, ~10 seeded shops |
| 2 | Next.js skeleton | Runs locally, Tailwind + shadcn set up, deployed to Vercel |
| 3 | Map + location | MapLibre + OpenFreeMap map, blue dot, laundry pins from Supabase |
| 4 | List + details | Side panel (desktop) / bottom sheet (phone), preview card, details page with prices/hours/open badge |
| 5 | Directions preview | Route line, walk/drive, time + distance, steps, "Open in Google Maps" |
| 6 | Live directions | Follow-me mode, next-turn banner, re-route, arrival card, "Nearest open shop" button |
| 7 | Filters, search, favorites, "Search this area" | **v1 complete** — share the link with friends |
| 8 | Auth + reviews | v2 start |
| 9 | Owner dashboard + admin | v2 complete |
| 10 | Extras (price estimator, busy indicator, PWA) | v3 |
| 11 | Mobile app (Expo) on the same backend | later |

---

## 9. Open questions
- Starting area to seed (which barangays/streets)?
- Show unverified shops with a label, or hide them until approved?
- Domain name, or just the free Vercel URL for now?
- Currency/locale: ₱ (PHP), 12-hour time.
