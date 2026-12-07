-- ============================================================================
-- ALL-IN-ONE SETUP for Supabase SQL Editor: copy everything (Ctrl+A, Ctrl+C),
-- paste into Supabase → SQL Editor, click Run.
-- Generated from supabase/migrations/*.sql + supabase/seed.sql (in that order).
-- ============================================================================

-- ---------------------------------------------------------------------------
-- FILE: supabase/migrations/20261206000100_schema.sql
-- ---------------------------------------------------------------------------
-- Laundry Shop Finder — base schema (PLAN.md section 4).
-- v2 tables (profiles, reviews, favorites) are created now so v2 needs no restructuring.
--
-- Everything lives in its own "laundry" schema (not "public") so this app can share a
-- Supabase project with another app without table-name clashes.
-- After running the migrations: Project Settings → Data API → Exposed schemas → add "laundry".

create extension if not exists postgis with schema extensions;

create schema if not exists laundry;

-- Custom schemas don't get Supabase's default API grants, so give them explicitly.
-- (Row Level Security in 20261206000300_rls.sql still decides which rows are visible.)
grant usage on schema laundry to anon, authenticated, service_role;
alter default privileges in schema laundry grant select on tables to anon, authenticated;
alter default privileges in schema laundry grant all on tables to service_role;
alter default privileges in schema laundry grant execute on functions to anon, authenticated, service_role;

-- profiles: extends auth.users (v2)
create table laundry.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  role text not null default 'customer' check (role in ('customer', 'owner', 'admin')),
  created_at timestamptz default now()
);

create table laundry.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references laundry.profiles (id),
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
create index shops_location_idx on laundry.shops using gist (location);

-- one row per day; day_of_week 0 = Sunday.
-- close_time <= open_time means the shop closes after midnight (e.g. 07:00 → 02:00).
create table laundry.shop_hours (
  shop_id uuid references laundry.shops on delete cascade,
  day_of_week int check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  is_closed boolean default false,
  primary key (shop_id, day_of_week)
);

create table laundry.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references laundry.shops on delete cascade,
  name text not null,              -- e.g. 'Wash-Dry-Fold', 'Ironing', 'Comforter'
  price numeric(10, 2) not null,
  unit text not null check (unit in ('kg', 'load', 'item')),
  min_quantity numeric(10, 2)      -- e.g. minimum 3 kg
);
create index services_shop_id_idx on laundry.services (shop_id);

create table laundry.reviews (        -- v2
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references laundry.shops on delete cascade,
  user_id uuid references laundry.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  is_hidden boolean default false,
  created_at timestamptz default now(),
  unique (shop_id, user_id)
);
create index reviews_shop_id_idx on laundry.reviews (shop_id);

create table laundry.favorites (      -- v2
  user_id uuid references laundry.profiles (id) on delete cascade,
  shop_id uuid references laundry.shops on delete cascade,
  primary key (user_id, shop_id)
);


-- ---------------------------------------------------------------------------
-- FILE: supabase/migrations/20261206000200_nearby_shops.sql
-- ---------------------------------------------------------------------------
-- nearby_shops(lat, lng, radius_m): verified shops within radius_m metres, nearest first.
--
-- Same signature and filter as PLAN.md section 4. Besides the columns listed there it also
-- returns what the map needs to draw pins and apply filters in ONE request (phone, photos,
-- service flags, busy flag, services and weekly hours as JSON), which keeps us well inside
-- the Supabase free-plan limits and gives the future mobile app the same single call.

create or replace function laundry.nearby_shops(
  lat double precision,
  lng double precision,
  radius_m int default 3000
)
returns table (
  id uuid,
  name text,
  address text,
  distance_m double precision,
  lat double precision,
  lng double precision,
  avg_rating numeric,
  review_count int,
  phone text,
  photos text[],
  has_self_service boolean,
  has_dropoff boolean,
  has_pickup_delivery boolean,
  is_busy boolean,
  services jsonb,
  hours jsonb
)
language sql
stable
security invoker
set search_path = laundry, extensions, public
as $$
  select
    s.id,
    s.name,
    s.address,
    st_distance(s.location, st_makepoint(nearby_shops.lng, nearby_shops.lat)::geography) as distance_m,
    st_y(s.location::geometry) as lat,
    st_x(s.location::geometry) as lng,
    (select avg(r.rating) from reviews r where r.shop_id = s.id and not r.is_hidden) as avg_rating,
    (select count(*)::int from reviews r where r.shop_id = s.id and not r.is_hidden) as review_count,
    s.phone,
    s.photos,
    s.has_self_service,
    s.has_dropoff,
    s.has_pickup_delivery,
    s.is_busy,
    coalesce(
      (select jsonb_agg(jsonb_build_object(
                'id', sv.id, 'name', sv.name, 'price', sv.price,
                'unit', sv.unit, 'min_quantity', sv.min_quantity)
              order by sv.price)
         from services sv where sv.shop_id = s.id),
      '[]'::jsonb) as services,
    coalesce(
      (select jsonb_agg(jsonb_build_object(
                'day_of_week', h.day_of_week, 'open_time', h.open_time,
                'close_time', h.close_time, 'is_closed', h.is_closed)
              order by h.day_of_week)
         from shop_hours h where h.shop_id = s.id),
      '[]'::jsonb) as hours
  from shops s
  where s.is_verified
    and st_dwithin(s.location, st_makepoint(nearby_shops.lng, nearby_shops.lat)::geography,
                   least(greatest(radius_m, 100), 20000))  -- clamp: 100 m .. 20 km
  order by distance_m
  limit 200;
$$;

grant execute on function laundry.nearby_shops(double precision, double precision, int) to anon, authenticated;


-- ---------------------------------------------------------------------------
-- FILE: supabase/migrations/20261206000300_rls.sql
-- ---------------------------------------------------------------------------
-- Row Level Security (PLAN.md section 4, v1 subset).
-- v1: public READ only. There are no insert/update/delete policies, so the anon and
-- authenticated roles cannot write anything. Owner/admin/user write policies come in v2.

alter table laundry.profiles   enable row level security;
alter table laundry.shops      enable row level security;
alter table laundry.shop_hours enable row level security;
alter table laundry.services   enable row level security;
alter table laundry.reviews    enable row level security;
alter table laundry.favorites  enable row level security;

-- Shops: anyone can read verified shops (unverified ones stay hidden until approved).
create policy "Public can read verified shops"
  on laundry.shops for select
  to anon, authenticated
  using (is_verified);

create policy "Public can read shop hours"
  on laundry.shop_hours for select
  to anon, authenticated
  using (true);

create policy "Public can read services"
  on laundry.services for select
  to anon, authenticated
  using (true);

create policy "Public can read visible reviews"
  on laundry.reviews for select
  to anon, authenticated
  using (not is_hidden);

-- Table privileges for the API roles (custom schema, so not automatic). Read-only for clients.
grant select on all tables in schema laundry to anon, authenticated;
grant all on all tables in schema laundry to service_role;

-- profiles and favorites: RLS on, no policies yet → not readable or writable by clients (v2).


-- ---------------------------------------------------------------------------
-- FILE: supabase/migrations/20261206000400_get_shop.sql
-- ---------------------------------------------------------------------------
-- get_shop(shop_id): one verified shop in the same shape as nearby_shops (distance_m is null).
-- Needed because PostgREST returns geography columns as WKB hex, not lat/lng.

create or replace function laundry.get_shop(shop_id uuid)
returns table (
  id uuid,
  name text,
  address text,
  distance_m double precision,
  lat double precision,
  lng double precision,
  avg_rating numeric,
  review_count int,
  phone text,
  photos text[],
  has_self_service boolean,
  has_dropoff boolean,
  has_pickup_delivery boolean,
  is_busy boolean,
  services jsonb,
  hours jsonb
)
language sql
stable
security invoker
set search_path = laundry, extensions, public
as $$
  select
    s.id,
    s.name,
    s.address,
    null::double precision as distance_m,
    st_y(s.location::geometry) as lat,
    st_x(s.location::geometry) as lng,
    (select avg(r.rating) from reviews r where r.shop_id = s.id and not r.is_hidden) as avg_rating,
    (select count(*)::int from reviews r where r.shop_id = s.id and not r.is_hidden) as review_count,
    s.phone,
    s.photos,
    s.has_self_service,
    s.has_dropoff,
    s.has_pickup_delivery,
    s.is_busy,
    coalesce(
      (select jsonb_agg(jsonb_build_object(
                'id', sv.id, 'name', sv.name, 'price', sv.price,
                'unit', sv.unit, 'min_quantity', sv.min_quantity)
              order by sv.price)
         from services sv where sv.shop_id = s.id),
      '[]'::jsonb) as services,
    coalesce(
      (select jsonb_agg(jsonb_build_object(
                'day_of_week', h.day_of_week, 'open_time', h.open_time,
                'close_time', h.close_time, 'is_closed', h.is_closed)
              order by h.day_of_week)
         from shop_hours h where h.shop_id = s.id),
      '[]'::jsonb) as hours
  from shops s
  where s.id = get_shop.shop_id
    and s.is_verified;
$$;

grant execute on function laundry.get_shop(uuid) to anon, authenticated;


-- ---------------------------------------------------------------------------
-- FILE: supabase/seed.sql
-- ---------------------------------------------------------------------------
-- =====================================================================================
--  SAMPLE DATA — NOT REAL SHOPS.
--  Every shop below is made up for development. Names end in "(Sample)", phone numbers
--  use the unassigned +63 900 000 range, and the ids all start with 5eed0000-.
--  Replace with real shops you have surveyed yourself (PLAN.md section 6).
-- =====================================================================================

-- ======================= CHANGE ME: center of the sample shops =======================
create temp table seed_center (lat double precision, lng double precision);
insert into seed_center values (14.6042, 120.9880);  -- placeholder: Sampaloc (U-Belt), Manila
-- =====================================================================================

-- Re-runnable: remove earlier sample rows (services/hours cascade).
delete from laundry.shops where id::text like '5eed0000-%';

-- Shops, spread over ~2 km around the center (0.001° ≈ 110 m).
insert into laundry.shops
  (id, name, address, phone, location, has_self_service, has_dropoff, has_pickup_delivery, is_verified, is_busy)
select v.id::uuid, v.name, v.address, v.phone,
       st_setsrid(st_makepoint(c.lng + v.dlng, c.lat + v.dlat), 4326)::geography,
       v.self_service, v.dropoff, v.pickup, true, v.busy
from seed_center c,
(values
  ('5eed0000-0000-4000-8000-000000000001', 'Bubbles Wash & Fold (Sample)',        '12 Dapitan St, Sampaloc (sample address)',     '+63 900 000 0001',  0.0012,  0.0009, false, true,  true,  false),
  ('5eed0000-0000-4000-8000-000000000002', 'SpinCycle Self-Service (Sample)',     '45 P. Noval St, Sampaloc (sample address)',    '+63 900 000 0002', -0.0018,  0.0025, true,  true,  false, false),
  ('5eed0000-0000-4000-8000-000000000003', 'Lola Nena''s Laundry (Sample)',       '8 M. Dela Fuente St, Sampaloc (sample address)', '+63 900 000 0003',  0.0031, -0.0016, false, true,  false, false),
  ('5eed0000-0000-4000-8000-000000000004', 'FreshFold Express (Sample)',          '210 España Blvd, Sampaloc (sample address)',   '+63 900 000 0004', -0.0027, -0.0030, false, true,  true,  true ),
  ('5eed0000-0000-4000-8000-000000000005', 'Kuya Ben Labada (Sample)',            '3 Maceda St, Sampaloc (sample address)',       '+63 900 000 0005',  0.0058,  0.0041, false, true,  false, false),
  ('5eed0000-0000-4000-8000-000000000006', 'Dorm Wash Hub 24/7 (Sample)',         '77 Lacson Ave, Sampaloc (sample address)',     '+63 900 000 0006', -0.0005, -0.0062, true,  true,  false, false),
  ('5eed0000-0000-4000-8000-000000000007', 'Clean Corner Laundry (Sample)',       '19 Earnshaw St, Sampaloc (sample address)',    '+63 900 000 0007',  0.0089, -0.0074, false, true,  true,  false),
  ('5eed0000-0000-4000-8000-000000000008', 'Suds & Duds (Sample)',                '5 Laong Laan Rd, Sampaloc (sample address)',   '+63 900 000 0008', -0.0094,  0.0068, false, true,  false, false),
  ('5eed0000-0000-4000-8000-000000000009', 'AquaWash Laundry Center (Sample)',    '101 G. Tolentino St, Sampaloc (sample address)', '+63 900 000 0009',  0.0142,  0.0113, false, true,  true,  false),
  ('5eed0000-0000-4000-8000-000000000010', 'Tipid Laba (Sample)',                 '28 Blumentritt Rd, Sampaloc (sample address)', '+63 900 000 0010', -0.0161, -0.0128, true,  true,  false, false)
) as v(id, name, address, phone, dlat, dlng, self_service, dropoff, pickup, busy);

-- Services and prices: per kg, per load and per item.
insert into laundry.services (shop_id, name, price, unit, min_quantity)
select v.shop_id::uuid, v.name, v.price, v.unit, v.min_qty
from (values
  ('5eed0000-0000-4000-8000-000000000001', 'Wash-Dry-Fold',          25,  'kg',   3),
  ('5eed0000-0000-4000-8000-000000000001', 'Ironing',                15,  'item', null),
  ('5eed0000-0000-4000-8000-000000000001', 'Comforter',             150,  'item', null),
  ('5eed0000-0000-4000-8000-000000000002', 'Self-Service Wash',      60,  'load', null),
  ('5eed0000-0000-4000-8000-000000000002', 'Self-Service Dry',       60,  'load', null),
  ('5eed0000-0000-4000-8000-000000000002', 'Detergent + Softener',   20,  'load', null),
  ('5eed0000-0000-4000-8000-000000000003', 'Wash-Dry-Fold',          28,  'kg',   3),
  ('5eed0000-0000-4000-8000-000000000003', 'Ironing',                12,  'item', null),
  ('5eed0000-0000-4000-8000-000000000004', 'Wash-Dry-Fold Express',  35,  'kg',   2),
  ('5eed0000-0000-4000-8000-000000000004', 'Dry Clean (Barong/Suit)', 250, 'item', null),
  ('5eed0000-0000-4000-8000-000000000004', 'Pickup & Delivery',      50,  'load', null),
  ('5eed0000-0000-4000-8000-000000000005', 'Wash-Dry-Fold',          22,  'kg',   5),
  ('5eed0000-0000-4000-8000-000000000005', 'Bedsheets & Curtains',   35,  'kg',   null),
  ('5eed0000-0000-4000-8000-000000000006', 'Full Service (up to 8 kg)', 180, 'load', null),
  ('5eed0000-0000-4000-8000-000000000006', 'Self-Service Wash + Dry', 130, 'load', null),
  ('5eed0000-0000-4000-8000-000000000007', 'Wash-Dry-Fold',          30,  'kg',   3),
  ('5eed0000-0000-4000-8000-000000000007', 'Ironing',                20,  'item', null),
  ('5eed0000-0000-4000-8000-000000000007', 'Dry Clean',             300,  'item', null),
  ('5eed0000-0000-4000-8000-000000000008', 'Wash-Dry-Fold',          27,  'kg',   4),
  ('5eed0000-0000-4000-8000-000000000008', 'Comforter',             200,  'item', null),
  ('5eed0000-0000-4000-8000-000000000009', 'Wash-Dry-Fold',          32,  'kg',   3),
  ('5eed0000-0000-4000-8000-000000000009', 'Full Service',          150,  'load', null),
  ('5eed0000-0000-4000-8000-000000000009', 'Ironing',                18,  'item', null),
  ('5eed0000-0000-4000-8000-000000000010', 'Wash-Dry-Fold',          20,  'kg',   6),
  ('5eed0000-0000-4000-8000-000000000010', 'Self-Service Wash',      50,  'load', null)
) as v(shop_id, name, price, unit, min_qty);

-- Weekly hours. day_of_week 0 = Sunday … 6 = Saturday (Asia/Manila).
-- close_time <= open_time means "closes after midnight"; open = close = 00:00 means 24 hours.
insert into laundry.shop_hours (shop_id, day_of_week, open_time, close_time, is_closed)
select v.shop_id::uuid, d.dow, v.open_t::time, v.close_t::time,
       d.dow = any (v.closed_days)
from (values
  ('5eed0000-0000-4000-8000-000000000001', '07:00', '21:00', '{}'::int[]),
  ('5eed0000-0000-4000-8000-000000000002', '07:00', '02:00', '{}'::int[]),   -- closes after midnight
  ('5eed0000-0000-4000-8000-000000000003', '08:00', '18:00', '{0}'::int[]),
  ('5eed0000-0000-4000-8000-000000000004', '08:00', '20:00', '{}'::int[]),   -- marked busy
  ('5eed0000-0000-4000-8000-000000000005', '06:00', '19:00', '{0}'::int[]),
  ('5eed0000-0000-4000-8000-000000000006', '00:00', '00:00', '{}'::int[]),   -- open 24 hours
  ('5eed0000-0000-4000-8000-000000000007', '09:00', '22:00', '{}'::int[]),
  ('5eed0000-0000-4000-8000-000000000008', '10:00', '00:00', '{}'::int[]),   -- closes at midnight
  ('5eed0000-0000-4000-8000-000000000009', '07:30', '20:30', '{}'::int[]),
  ('5eed0000-0000-4000-8000-000000000010', '08:00', '17:00', '{0,6}'::int[])
) as v(shop_id, open_t, close_t, closed_days)
cross join generate_series(0, 6) as d(dow);

-- "Closed today" example: Lola Nena's is closed on whatever day the seed is run (Manila time).
update laundry.shop_hours
set is_closed = true
where shop_id = '5eed0000-0000-4000-8000-000000000003'
  and day_of_week = extract(dow from now() at time zone 'Asia/Manila')::int;

drop table seed_center;

