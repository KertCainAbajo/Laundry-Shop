// Build supabase/osm_davao_shops.sql from laundry shops already mapped in OpenStreetMap
// (run: npm run db:osm-sql, then paste the file into Supabase → SQL Editor → Run).
//
// PLAN.md section 6 allows OSM shops tagged shop=laundry / shop=dry_cleaning as a starting
// list. OSM data is open (ODbL): keep "© OpenStreetMap contributors" visible (the map does).
// Data comes from the free public Overpass API (no key, no account, fair use: run it rarely).
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUT = join(root, "supabase", "osm_davao_shops.sql");
const AREA = "Davao City";
// Fixed ids from the OSM node id, so re-running adds new shops and keeps existing ones (and
// any prices/hours added to them later). Hex-only prefix: "05e4" ≈ "OSM".
const ID_PREFIX = "05e40000-0000-4000-8000-";

const query = `[out:json][timeout:90];
area["name"="${AREA}"]["boundary"="administrative"]->.a;
(nwr["shop"~"^(laundry|dry_cleaning)$"](area.a);
 nwr["amenity"="laundry"](area.a););
out center tags;`;

// Public Overpass servers are sometimes busy (502/504): try each a few times.
const SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"];
async function overpass() {
  let last = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    for (const url of SERVERS) {
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "laundry-shop-finder/0.1 (dev import)" },
          body: "data=" + encodeURIComponent(query),
        });
        if (res.ok) return res.json();
        last = `${url} → HTTP ${res.status}`;
      } catch (e) {
        last = `${url} → ${e.message}`;
      }
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
  throw new Error(`OpenStreetMap (Overpass) is busy, try again in a few minutes. Last error: ${last}`);
}
const { elements } = await overpass();

const sql = (v) => (v == null ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]; // index = day_of_week (0 = Sunday)
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Expand "Mo-Fr", "Mo,Th-Sa,Su" to day numbers. */
function parseDays(spec) {
  const out = new Set();
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map((d) => DAYS.indexOf(d.trim()));
    if (a < 0 || (b !== undefined && b < 0)) return null;
    if (b === undefined) out.add(a);
    else for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return out;
}

/**
 * Parse simple OSM opening_hours ("24/7", "Mo-Sa 07:00-20:00; Su 07:00-17:00", "07:00-22:30").
 * Returns 7 rows (day_of_week 0..6) or null when the value is too complex or looks wrong;
 * then the shop shows "Hours not listed" instead of guessing.
 */
function parseHours(raw) {
  if (!raw) return null;
  const v = raw.trim();
  if (v === "24/7") return DAYS.map((_, d) => ({ d, open: "00:00", close: "00:00", closed: false }));
  const rows = DAYS.map((_, d) => ({ d, open: null, close: null, closed: true }));
  for (const rule of v.split(/;|,\s+(?=[A-Z][a-z])/)) {
    const m = rule.trim().match(/^(?:([A-Za-z,\- ]+?)\s+)?(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/);
    if (!m) return null;
    const days = m[1] ? parseDays(m[1].replace(/\s/g, "")) : new Set([0, 1, 2, 3, 4, 5, 6]);
    if (!days) return null;
    const [open, close] = [m[2], m[3] === "24:00" ? "00:00" : m[3]];
    const span = (toMin(close) - toMin(open) + 1440) % 1440 || 1440;
    if (span > 18 * 60 && span < 1440) return null; // e.g. "08:30-05:00": almost surely a typo for 17:00
    for (const d of days) rows[d] = { d, open, close, closed: false };
  }
  return rows;
}

function address(t) {
  const street = [t["addr:housenumber"], t["addr:street"]].filter(Boolean).join(" ");
  const area = t["addr:barangay"] || t["addr:neighbourhood"] || t["addr:quarter"] || t["addr:district"] || t["addr:place"];
  const parts = [t["addr:housename"], street, area].filter(Boolean);
  return parts.length ? [...parts, "Davao City"].join(", ") : null;
}

const shops = elements
  .map((e) => {
    const t = e.tags ?? {};
    const lat = e.lat ?? e.center?.lat;
    const lng = e.lon ?? e.center?.lon;
    const osmId = String(e.id);
    if (lat == null || lng == null || osmId.length > 12) return null;
    const selfService = t.self_service === "yes" || t.self_service === "only";
    return {
      id: ID_PREFIX + osmId.padStart(12, "0"),
      ref: `${e.type}/${e.id}`,
      name: (t.name || t["name:en"] || (t.shop === "dry_cleaning" ? "Dry cleaner" : "Laundry shop")).trim(),
      address: address(t),
      phone: t.phone || t["contact:phone"] || null,
      lat,
      lng,
      selfService,
      dropoff: t.self_service !== "only",
      hours: parseHours(t.opening_hours),
    };
  })
  .filter(Boolean)
  .sort((a, b) => a.ref.localeCompare(b.ref));

const shopValues = shops
  .map((s, i) => `  (${sql(s.id)}, ${sql(s.name)}, ${sql(s.address)}, ${sql(s.phone)}, ${s.lat.toFixed(7)}, ${s.lng.toFixed(7)}, ${s.selfService}, ${s.dropoff})${i < shops.length - 1 ? "," : ""}  -- ${s.ref}`)
  .join("\n");
const hourValues = shops
  .filter((s) => s.hours)
  .flatMap((s) => s.hours.map((h) => `  (${sql(s.id)}, ${h.d}, ${sql(h.open)}, ${sql(h.close)}, ${h.closed})`))
  .join(",\n");

const out = `-- =====================================================================================
--  REAL LAUNDRY SHOPS IN ${AREA.toUpperCase()} FROM OPENSTREETMAP (${shops.length} shops)
--  GENERATED by scripts/import-osm-shops.mjs on ${new Date().toISOString().slice(0, 10)} — re-generate with
--  "npm run db:osm-sql" instead of editing. Run it in Supabase → SQL Editor (after the migrations).
--
--  Data © OpenStreetMap contributors, available under the Open Database License (ODbL).
--  OSM has names and locations, but usually no prices, and hours for only a few shops:
--  those shops show "No prices listed yet" / "Hours not listed" (blue pin) until you add them.
--  Re-running is safe: shops already in the table are kept as they are (on conflict do nothing).
-- =====================================================================================

-- Remove the made-up sample shops from supabase/seed.sql so they don't mix with real ones.
-- (Run seed.sql again if you want them back for testing.)
delete from laundry.shops where id::text like '5eed0000-%';

insert into laundry.shops (id, name, address, phone, location, has_self_service, has_dropoff, is_verified)
select v.id::uuid, v.name, v.address, v.phone,
       st_setsrid(st_makepoint(v.lng, v.lat), 4326)::geography,
       v.self_service, v.dropoff, true
from (values
${shopValues}
) as v(id, name, address, phone, lat, lng, self_service, dropoff)
on conflict (id) do nothing;
${hourValues ? `
-- Weekly hours, only for shops whose OSM opening_hours could be read safely.
insert into laundry.shop_hours (shop_id, day_of_week, open_time, close_time, is_closed)
select v.shop_id::uuid, v.dow, v.open_t::time, v.close_t::time, v.closed
from (values
${hourValues}
) as v(shop_id, dow, open_t, close_t, closed)
on conflict (shop_id, day_of_week) do nothing;
` : ""}`;

writeFileSync(OUT, out);
const unnamed = elements.filter((e) => !e.tags?.name).length;
console.log(`Wrote supabase/osm_davao_shops.sql: ${shops.length} shops (${unnamed} without a name), ${shops.filter((s) => s.hours).length} with hours`);
