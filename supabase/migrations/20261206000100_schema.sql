-- Laundry Shop Finder — base schema (PLAN.md section 4).
-- v2 tables (profiles, reviews, favorites) are created now so v2 needs no restructuring.

create extension if not exists postgis with schema extensions;

-- profiles: extends auth.users (v2)
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  role text not null default 'customer' check (role in ('customer', 'owner', 'admin')),
  created_at timestamptz default now()
);

create table public.shops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid references public.profiles (id),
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
create index shops_location_idx on public.shops using gist (location);

-- one row per day; day_of_week 0 = Sunday.
-- close_time <= open_time means the shop closes after midnight (e.g. 07:00 → 02:00).
create table public.shop_hours (
  shop_id uuid references public.shops on delete cascade,
  day_of_week int check (day_of_week between 0 and 6),
  open_time time,
  close_time time,
  is_closed boolean default false,
  primary key (shop_id, day_of_week)
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops on delete cascade,
  name text not null,              -- e.g. 'Wash-Dry-Fold', 'Ironing', 'Comforter'
  price numeric(10, 2) not null,
  unit text not null check (unit in ('kg', 'load', 'item')),
  min_quantity numeric(10, 2)      -- e.g. minimum 3 kg
);
create index services_shop_id_idx on public.services (shop_id);

create table public.reviews (        -- v2
  id uuid primary key default gen_random_uuid(),
  shop_id uuid references public.shops on delete cascade,
  user_id uuid references public.profiles (id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  comment text,
  is_hidden boolean default false,
  created_at timestamptz default now(),
  unique (shop_id, user_id)
);
create index reviews_shop_id_idx on public.reviews (shop_id);

create table public.favorites (      -- v2
  user_id uuid references public.profiles (id) on delete cascade,
  shop_id uuid references public.shops on delete cascade,
  primary key (user_id, shop_id)
);
