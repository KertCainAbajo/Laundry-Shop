-- Row Level Security (PLAN.md section 4, v1 subset).
-- v1: public READ only. There are no insert/update/delete policies, so the anon and
-- authenticated roles cannot write anything. Owner/admin/user write policies come in v2.

alter table public.profiles   enable row level security;
alter table public.shops      enable row level security;
alter table public.shop_hours enable row level security;
alter table public.services   enable row level security;
alter table public.reviews    enable row level security;
alter table public.favorites  enable row level security;

-- Shops: anyone can read verified shops (unverified ones stay hidden until approved).
create policy "Public can read verified shops"
  on public.shops for select
  to anon, authenticated
  using (is_verified);

create policy "Public can read shop hours"
  on public.shop_hours for select
  to anon, authenticated
  using (true);

create policy "Public can read services"
  on public.services for select
  to anon, authenticated
  using (true);

create policy "Public can read visible reviews"
  on public.reviews for select
  to anon, authenticated
  using (not is_hidden);

-- profiles and favorites: RLS on, no policies yet → not readable or writable by clients (v2).
