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
