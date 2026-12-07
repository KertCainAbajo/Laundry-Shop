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
