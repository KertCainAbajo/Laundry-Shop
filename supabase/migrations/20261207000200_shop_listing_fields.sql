-- Listing fields for shops imported from directories (supabase/laundry_shops_davao.json):
--   * shops without coordinates (location is null, location_quality = 'missing') — shown only
--     in the list under "Location not mapped";
--   * approximate (street-level) coordinates — drawn with a different pin;
--   * raw hours / services text, area, Facebook page, source;
--   * a rating from a third-party listing (listed_rating + listed_review_count + rating_source),
--     kept apart from the app's own reviews (avg_rating from laundry.reviews, v2).
-- nearby_shops / get_shop return the new columns, so they are dropped and created again.

alter table laundry.shops alter column location drop not null;

alter table laundry.shops
  add column if not exists area text,
  add column if not exists hours_text text,
  add column if not exists services_text text,
  add column if not exists facebook_url text,
  add column if not exists location_quality text not null default 'exact',
  add column if not exists listed_rating numeric(2, 1),
  add column if not exists listed_review_count int,
  add column if not exists rating_source text,
  add column if not exists source text;

alter table laundry.shops drop constraint if exists shops_location_quality_check;
alter table laundry.shops add constraint shops_location_quality_check check (
  location_quality in ('exact', 'approximate', 'missing')
  and (location is null) = (location_quality = 'missing')
);
alter table laundry.shops drop constraint if exists shops_listed_rating_check;
alter table laundry.shops add constraint shops_listed_rating_check check (listed_rating between 0 and 5);

drop function if exists laundry.nearby_shops(double precision, double precision, int);
drop function if exists laundry.get_shop(uuid);

-- One shop as the app needs it (shared by both functions). distance_m is filled by the caller.
create or replace function laundry.shop_payload(s laundry.shops)
returns jsonb
language sql
stable
security invoker
set search_path = laundry, extensions, public
as $$
  select jsonb_build_object(
    'id', s.id,
    'name', s.name,
    'address', s.address,
    'area', s.area,
    'phone', s.phone,
    'lat', st_y(s.location::geometry),
    'lng', st_x(s.location::geometry),
    'location_quality', s.location_quality,
    'avg_rating', (select avg(r.rating) from reviews r where r.shop_id = s.id and not r.is_hidden),
    'review_count', (select count(*)::int from reviews r where r.shop_id = s.id and not r.is_hidden),
    'listed_rating', s.listed_rating,
    'listed_review_count', s.listed_review_count,
    'rating_source', s.rating_source,
    'photos', s.photos,
    'has_self_service', s.has_self_service,
    'has_dropoff', s.has_dropoff,
    'has_pickup_delivery', s.has_pickup_delivery,
    'is_busy', s.is_busy,
    'hours_text', s.hours_text,
    'services_text', s.services_text,
    'facebook_url', s.facebook_url,
    'source', s.source,
    'services', coalesce(
      (select jsonb_agg(jsonb_build_object(
                'id', sv.id, 'name', sv.name, 'price', sv.price,
                'unit', sv.unit, 'min_quantity', sv.min_quantity)
              order by sv.price)
         from services sv where sv.shop_id = s.id),
      '[]'::jsonb),
    'hours', coalesce(
      (select jsonb_agg(jsonb_build_object(
                'day_of_week', h.day_of_week, 'open_time', h.open_time,
                'close_time', h.close_time, 'is_closed', h.is_closed)
              order by h.day_of_week)
         from shop_hours h where h.shop_id = s.id),
      '[]'::jsonb)
  );
$$;

-- nearby_shops(lat, lng, radius_m): verified shops within radius_m metres, nearest first,
-- followed by verified shops with no location (distance_m null) so the list can show them.
create function laundry.nearby_shops(
  lat double precision,
  lng double precision,
  radius_m int default 3000
)
returns table (shop jsonb, distance_m double precision)
language sql
stable
security invoker
set search_path = laundry, extensions, public
as $$
  select laundry.shop_payload(s) as shop,
         st_distance(s.location, st_makepoint(nearby_shops.lng, nearby_shops.lat)::geography) as distance_m
  from shops s
  where s.is_verified
    and (
      s.location is null
      or st_dwithin(s.location, st_makepoint(nearby_shops.lng, nearby_shops.lat)::geography,
                    least(greatest(radius_m, 100), 30000))  -- clamp: 100 m .. 30 km
    )
  order by distance_m nulls last, s.name
  limit 1000;
$$;

-- get_shop(shop_id): one verified shop in the same shape (distance_m null).
create function laundry.get_shop(shop_id uuid)
returns table (shop jsonb, distance_m double precision)
language sql
stable
security invoker
set search_path = laundry, extensions, public
as $$
  select laundry.shop_payload(s) as shop, null::double precision as distance_m
  from shops s
  where s.id = get_shop.shop_id
    and s.is_verified;
$$;

grant execute on function laundry.shop_payload(laundry.shops) to anon, authenticated;
grant execute on function laundry.nearby_shops(double precision, double precision, int) to anon, authenticated;
grant execute on function laundry.get_shop(uuid) to anon, authenticated;
