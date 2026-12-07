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
