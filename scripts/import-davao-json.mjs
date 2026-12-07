// Build supabase/davao_shops.sql from supabase/laundry_shops_davao.json
// (run: npm run db:davao-sql, then paste the file into Supabase → SQL Editor → Run).
//
// The JSON mixes OpenStreetMap (ODbL — keep "© OpenStreetMap contributors" visible; the map does)
// with public directories (LaundryAtlas, Davao City Directory, Facebook pages, …). Each shop keeps
// its source, and the app tells people the info may be outdated.
//
// Mapping onto laundry.shops:
//   coords "exact" / "approximate" → location + location_quality; "missing" → no location
//   rating "4.8 (4)"               → listed_rating 4.8, listed_review_count 4, rating_source
//   hours (plain or OSM style)     → hours_text as written + weekly shop_hours when readable
//   services text                  → services_text as written + self-service / pickup / drop-off flags
//   distance_km                    → ignored: the app measures from the user's live location
//
// Many shops in the JSON are OpenStreetMap shops already imported by supabase/osm_davao_shops.sql:
// those old rows are hidden (is_verified = false) so each shop gets one pin.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHoursText, parseRating, servicesFromText } from "../lib/listing.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const IN = process.argv[2] ?? join(root, "supabase", "laundry_shops_davao.json");
const OUT = process.argv[3] ?? join(root, "supabase", "davao_shops.sql");
const OSM_SQL = join(root, "supabase", "osm_davao_shops.sql");
const ID_PREFIX = "da0a0000-0000-4000-8000-"; // hex-only, ≈ "Davao"
const SERVICE_AREA_M = 30000; // lib/config.ts SERVICE_AREA_RADIUS_M
const SAME_PLACE_M = 35;

const haversine = (a, b) => {
  const rad = (x) => (x * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};
const sql = (v) => (v == null || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const clean = (v) => (typeof v === "string" && v.trim() ? v.trim().replace(/\s+/g, " ") : null);

/** "LaundryAtlas; worldplaces.me; worldplaces.me; LaundryAtlas 4.8 (4)" → "LaundryAtlas; worldplaces.me" */
function cleanSource(raw) {
  const seen = new Map();
  for (const part of (raw ?? "").split(";")) {
    const p = part.replace(/\s+\d(?:\.\d)?\s*\(\d+\)\s*$/, "").trim();
    if (p && !seen.has(p.toLowerCase())) seen.set(p.toLowerCase(), p);
  }
  return [...seen.values()].join("; ") || null;
}

/** For matching names across sources: "D' Cleaners Laundry" → "dcleaners". */
const nameKey = (n) =>
  (n ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\b(laundry|laundromat|shop|shoppe|services?|hub|the|and|station|center|centre)\b/g, "")
    .replace(/\s+/g, "");
const similarNames = (a, b) => {
  const x = nameKey(a);
  const y = nameKey(b);
  return x === y || (x.length >= 4 && y.length >= 4 && (x.includes(y) || y.includes(x)));
};

function safeUrl(v) {
  const t = clean(v);
  if (!t) return null;
  try {
    const u = new URL(t);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

const data = JSON.parse(readFileSync(IN, "utf8").replace(/^﻿/, ""));
const list = Array.isArray(data) ? data : data.shops;
if (!Array.isArray(list)) throw new Error("Expected { shops: [...] } or an array in " + IN);
const ref = data.meta?.reference_point;
const center = ref ? { lat: ref.lat, lng: ref.lng } : { lat: 7.07889, lng: 125.59953 };

// OpenStreetMap shops already in the database (ids, names and positions from the OSM SQL file).
let osmShops = [];
try {
  osmShops = [...readFileSync(OSM_SQL, "utf8").matchAll(/^\s*\('([0-9a-f-]{36})', '((?:[^']|'')*)', .*?, (-?\d+\.\d+), (-?\d+\.\d+), (?:true|false), (?:true|false)\)/gm)]
    .map((m) => ({ id: m[1], name: m[2].replace(/''/g, "'"), lat: Number(m[3]), lng: Number(m[4]) }));
} catch {
  /* no OSM file: nothing to hide */
}

const warnings = [];
const usedIds = new Set();
const hideOsm = new Set();
const shops = list.map((s) => {
  const id = ID_PREFIX + String(s.id).replace(/\D/g, "").padStart(12, "0");
  if (usedIds.has(id)) throw new Error(`Duplicate id ${s.id} in the JSON`);
  usedIds.add(id);
  const name = clean(s.name) ?? "Laundry shop";

  let quality = s.coords === "approximate" ? "approximate" : s.coords === "exact" ? "exact" : "missing";
  let lat = quality === "missing" ? null : Number(s.lat);
  let lng = quality === "missing" ? null : Number(s.lng);
  if (quality !== "missing" && !(Number.isFinite(lat) && Number.isFinite(lng) && haversine(center, { lat, lng }) <= SERVICE_AREA_M)) {
    warnings.push(`#${s.id} ${name}: coordinates ${s.lat}, ${s.lng} are missing or outside Davao — listed without a location`);
    quality = "missing";
    lat = lng = null;
  }

  const source = cleanSource(s.source);
  const rating = parseRating(s.rating);
  if (clean(s.rating) && !rating) warnings.push(`#${s.id} ${name}: can't read rating "${s.rating}" — left out`);
  const ratingSource = rating
    ? /laundryatlas/i.test(s.source ?? "")
      ? "LaundryAtlas"
      : (source ?? "").split("; ").find((p) => !/openstreetmap/i.test(p)) ?? "a public listing"
    : null;

  const hoursText = clean(s.hours);
  const hours = parseHoursText(hoursText);
  const servicesText = clean(s.services);
  const svc = servicesFromText(servicesText);

  if (lat != null) {
    for (const o of osmShops) {
      const d = haversine(o, { lat, lng });
      const fromOsm = /openstreetmap/i.test(s.source ?? "");
      if (d <= SAME_PLACE_M && (similarNames(o.name, name) || (fromOsm && d <= 5))) hideOsm.add(o.id);
    }
  }

  return {
    id,
    name,
    address: clean(s.address),
    area: clean(s.area),
    phone: clean(s.phone),
    lat,
    lng,
    quality,
    selfService: svc.selfService,
    pickup: svc.pickupDelivery,
    // No services text: assume the usual drop-off counter. Self-service only: no drop-off.
    dropoff: servicesText ? svc.dropoff || !svc.selfService : true,
    hoursText,
    hours,
    servicesText,
    facebook: safeUrl(s.facebook),
    rating,
    ratingSource,
    source,
  };
});

const shopRows = shops.map(
  (s, i) =>
    `  (${[
      sql(s.id), sql(s.name), sql(s.address), sql(s.area), sql(s.phone),
      s.lat ?? "null", s.lng ?? "null", sql(s.quality),
      s.selfService, s.dropoff, s.pickup,
      sql(s.hoursText), sql(s.servicesText), sql(s.facebook),
      s.rating?.rating ?? "null", s.rating?.count ?? "null", sql(s.ratingSource), sql(s.source),
    ].join(", ")})${i < shops.length - 1 ? "," : ""}`,
);
const hourRows = shops
  .filter((s) => s.hours)
  .flatMap((s) => s.hours.map((h) => `  (${sql(s.id)}, ${h.d}, ${sql(h.open)}, ${sql(h.close)}, ${h.closed})`));

const count = (q) => shops.filter((s) => s.quality === q).length;
const out = `-- =====================================================================================
--  DAVAO CITY LAUNDRY SHOPS (${shops.length}) from supabase/laundry_shops_davao.json
--  ${count("exact")} exact locations · ${count("approximate")} approximate · ${count("missing")} without a location (list only)
--  GENERATED by scripts/import-davao-json.mjs — re-generate with "npm run db:davao-sql",
--  don't edit. Run in Supabase → SQL Editor AFTER migration 20261207000200_shop_listing_fields.sql.
--
--  Sources: OpenStreetMap (© OpenStreetMap contributors, ODbL) and public directories — see
--  each shop's "source". Info may be outdated: the app says so on every shop.
--  Re-running replaces the shops from this file (ids start with da0a0000-).
-- =====================================================================================

delete from laundry.shops where id::text like 'da0a0000-%';  -- their hours go too

insert into laundry.shops (
  id, name, address, area, phone, location, location_quality,
  has_self_service, has_dropoff, has_pickup_delivery, is_verified,
  hours_text, services_text, facebook_url, listed_rating, listed_review_count, rating_source, source
)
select v.id::uuid, v.name, v.address, v.area, v.phone,
       case when v.lat is null then null
            else st_setsrid(st_makepoint(v.lng, v.lat), 4326)::geography end,
       v.quality, v.self_service, v.dropoff, v.pickup, true,
       v.hours_text, v.services_text, v.facebook, v.rating, v.rating_count, v.rating_source, v.source
from (values
${shopRows.join("\n")}
) as v(id, name, address, area, phone, lat, lng, quality, self_service, dropoff, pickup,
       hours_text, services_text, facebook, rating, rating_count, rating_source, source);
${hourRows.length ? `
-- Weekly hours, for shops whose hours text could be read safely (the text itself is kept too).
insert into laundry.shop_hours (shop_id, day_of_week, open_time, close_time, is_closed)
select v.shop_id::uuid, v.dow, v.open_t::time, v.close_t::time, v.closed
from (values
${hourRows.join(",\n")}
) as v(shop_id, dow, open_t, close_t, closed);
` : ""}
-- Hide OpenStreetMap rows that are the same shop as one above (${hideOsm.size} shops), so each gets one pin.
update laundry.shops set is_verified = false
where id in (${[...hideOsm].sort().map(sql).join(", ") || "null"});
`;

writeFileSync(OUT, out);
for (const w of warnings) console.warn("Note:", w);
console.log(
  `Wrote ${OUT.replace(root, "").replace(/^[\\/]/, "")}: ${shops.length} shops ` +
    `(${count("exact")} exact, ${count("approximate")} approximate, ${count("missing")} not mapped), ` +
    `${shops.filter((s) => s.rating).length} with ratings, ${shops.filter((s) => s.hours).length} with readable hours ` +
    `(${shops.filter((s) => s.hoursText).length} with hours text); hides ${hideOsm.size} duplicate OpenStreetMap rows`,
);
