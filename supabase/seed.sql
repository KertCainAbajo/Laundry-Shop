-- =====================================================================================
--  SAMPLE DATA — NOT REAL SHOPS.
--  Every shop below is made up for development. Names end in "(Sample)", phone numbers
--  use the unassigned +63 900 000 range, and the ids all start with 5eed0000-.
--  Replace with real shops you have surveyed yourself (PLAN.md section 6).
-- =====================================================================================

-- ======================= CHANGE ME: center of the sample shops =======================
create temp table seed_center (lat double precision, lng double precision);
insert into seed_center values (7.0731, 125.6080);  -- Davao City (Poblacion / downtown)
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
  ('5eed0000-0000-4000-8000-000000000001', 'Bubbles Wash & Fold (Sample)',        'E. Quirino Ave, Poblacion, Davao City (sample address)',     '+63 900 000 0001',  0.0012,  0.0009, false, true,  true,  false),
  ('5eed0000-0000-4000-8000-000000000002', 'SpinCycle Self-Service (Sample)',     'C. Bangoy St, Poblacion, Davao City (sample address)',    '+63 900 000 0002', -0.0018,  0.0025, true,  true,  false, false),
  ('5eed0000-0000-4000-8000-000000000003', 'Lola Nena''s Laundry (Sample)',       'Oriental St, Poblacion, Davao City (sample address)', '+63 900 000 0003',  0.0031, -0.0016, false, true,  false, false),
  ('5eed0000-0000-4000-8000-000000000004', 'FreshFold Express (Sample)',          'Mt. Apo St, Poblacion, Davao City (sample address)',   '+63 900 000 0004', -0.0027, -0.0030, false, true,  true,  true ),
  ('5eed0000-0000-4000-8000-000000000005', 'Kuya Ben Labada (Sample)',            'V. Mapa St, Poblacion, Davao City (sample address)',       '+63 900 000 0005',  0.0058,  0.0041, false, true,  false, false),
  ('5eed0000-0000-4000-8000-000000000006', 'Dorm Wash Hub 24/7 (Sample)',         'Gen. Malvar St, Poblacion, Davao City (sample address)',     '+63 900 000 0006', -0.0005, -0.0062, true,  true,  false, false),
  ('5eed0000-0000-4000-8000-000000000007', 'Clean Corner Laundry (Sample)',       'Turquoise St, Marfori Heights, Davao City (sample address)',    '+63 900 000 0007',  0.0089, -0.0074, false, true,  true,  false),
  ('5eed0000-0000-4000-8000-000000000008', 'Suds & Duds (Sample)',                'S. Artiaga Ext, Roxas, Davao City (sample address)',   '+63 900 000 0008', -0.0094,  0.0068, false, true,  false, false),
  ('5eed0000-0000-4000-8000-000000000009', 'AquaWash Laundry Center (Sample)',    'Loyola St, Agdao, Davao City (sample address)', '+63 900 000 0009',  0.0142,  0.0113, false, true,  true,  false),
  ('5eed0000-0000-4000-8000-000000000010', 'Tipid Laba (Sample)',                 'Champaca St, Matina Crossing, Davao City (sample address)', '+63 900 000 0010', -0.0161, -0.0128, true,  true,  false, false)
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
