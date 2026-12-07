// Build supabase/my_shops.sql from supabase/my_shops.csv: laundry shops you know yourself
// (run: npm run db:my-shops-sql, then paste the file into Supabase → SQL Editor → Run).
//
// my_shops.csv is the source of truth for these shops: the SQL deletes the shops it added
// before and inserts every row again, so editing or removing a row works too.
//
// Columns (only name, lat, lng are required):
//   name             Shop name
//   lat, lng         Location, e.g. 7.07310, 125.60800 (openstreetmap.org: right-click → Show address)
//   address, phone   Free text
//   hours            "Mon-Sat 07:00-21:00; Sun 08:00-17:00", "Daily 07:00-22:00", "24/7", or empty
//   prices           "Wash-Dry-Fold 25/kg min 3; Ironing 15/item; Self-Service Wash 60/load"
//   self_service, pickup_delivery   yes / no
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseHours } from "./lib/hours.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const IN = process.argv[2] ?? join(root, "supabase", "my_shops.csv");
const OUT = process.argv[3] ?? join(root, "supabase", "my_shops.sql");
const OSM_SQL = join(root, "supabase", "osm_davao_shops.sql");
const ID_PREFIX = "a11d0000-0000-4000-8000-"; // hex-only, ≈ "added"
const DAVAO = { lat: 7.0731, lng: 125.608 }; // lib/config.ts DEFAULT_CENTER
const SERVICE_AREA_M = 30000; // lib/config.ts SERVICE_AREA_RADIUS_M

/** Minimal CSV reader: commas, "quoted, fields" and "" escapes. */
function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const haversine = (a, b) => {
  const rad = (x) => (x * Math.PI) / 180;
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
};

/** "Mon-Sat 7:00-21:00", "Daily 07:00-22:00" → OSM style "Mo-Sa 07:00-21:00" for parseHours. */
function normalizeHours(raw) {
  const v = raw.trim();
  if (!v) return "";
  if (/^(24\/7|24 ?hours|open 24 hours)$/i.test(v)) return "24/7";
  return v
    .replace(/\b(daily|everyday|every day)\b/gi, "Mo-Su")
    .replace(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?/gi, (d) => d.slice(0, 2)[0].toUpperCase() + d.slice(1, 2).toLowerCase())
    .replace(/\b(\d):(\d\d)\b/g, "0$1:$2");
}

const PRICE_RE = /^(.+?)\s+(?:₱|php|p)?\s*(\d+(?:\.\d+)?)\s*\/\s*(kg|load|item)(?:\s+min(?:imum)?\.?\s*(\d+(?:\.\d+)?))?$/i;
const yes = (v) => /^(y|yes|true|1|oo)$/i.test((v ?? "").trim());
const sql = (v) => (v == null || v === "" ? "null" : `'${String(v).replace(/'/g, "''")}'`);

// Shops already imported from OpenStreetMap, to warn about doubles.
let osmShops = [];
try {
  osmShops = [...readFileSync(OSM_SQL, "utf8").matchAll(/^\s*\('[^']+', '((?:[^']|'')*)', .*?, (-?\d+\.\d+), (-?\d+\.\d+), (?:true|false), (?:true|false)\)/gm)]
    .map((m) => ({ name: m[1].replace(/''/g, "'"), lat: Number(m[2]), lng: Number(m[3]) }));
} catch {
  /* no OSM file: skip the check */
}

const rows = parseCsv(readFileSync(IN, "utf8").replace(/^﻿/, ""));
const header = rows.shift().map((h) => h.trim().toLowerCase());
const col = (r, name) => (r[header.indexOf(name)] ?? "").trim();

const errors = [];
const warnings = [];
const usedIds = new Set();
const shops = [];
rows.forEach((r, i) => {
  const line = i + 2;
  const name = col(r, "name");
  if (!name || name.startsWith("#") || r.every((c) => !c.trim())) return;
  const lat = Number(col(r, "lat"));
  const lng = Number(col(r, "lng"));
  if (!col(r, "lat") || !col(r, "lng") || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    errors.push(`Line ${line} (${name}): lat and lng must be numbers, e.g. 7.07310 and 125.60800`);
    return;
  }
  if (haversine(DAVAO, { lat, lng }) > SERVICE_AREA_M) {
    errors.push(`Line ${line} (${name}): ${lat}, ${lng} is outside Davao City — are lat and lng swapped?`);
    return;
  }
  const hoursRaw = col(r, "hours");
  const hours = hoursRaw ? parseHours(normalizeHours(hoursRaw)) : null;
  if (hoursRaw && !hours) errors.push(`Line ${line} (${name}): can't read hours "${hoursRaw}". Use e.g. "Mon-Sat 07:00-21:00; Sun 08:00-17:00"`);
  const services = [];
  for (const p of col(r, "prices").split(";").map((s) => s.trim()).filter(Boolean)) {
    const m = p.match(PRICE_RE);
    if (!m) { errors.push(`Line ${line} (${name}): can't read price "${p}". Use e.g. "Wash-Dry-Fold 25/kg min 3"`); continue; }
    services.push({ name: m[1].trim(), price: Number(m[2]), unit: m[3].toLowerCase(), min: m[4] ? Number(m[4]) : null });
  }
  const twin = osmShops.find((o) => haversine(o, { lat, lng }) < 40);
  if (twin) warnings.push(`Line ${line} (${name}): "${twin.name}" from OpenStreetMap is ${Math.round(haversine(twin, { lat, lng }))} m away — same shop? Then both will show.`);

  const key = `${name.toLowerCase()}|${lat.toFixed(3)},${lng.toFixed(3)}`;
  let id = ID_PREFIX + createHash("sha1").update(key).digest("hex").slice(0, 12);
  for (let n = 1; usedIds.has(id); n++) id = ID_PREFIX + createHash("sha1").update(key + n).digest("hex").slice(0, 12);
  usedIds.add(id);
  shops.push({
    id, name, lat, lng, hours, services,
    address: col(r, "address") || null,
    phone: col(r, "phone") || null,
    selfService: yes(col(r, "self_service")),
    pickup: yes(col(r, "pickup_delivery")),
  });
});

for (const w of warnings) console.warn("Note:", w);
if (errors.length) {
  for (const e of errors) console.error("Fix:", e);
  console.error(`\n${errors.length} problem(s) in supabase/my_shops.csv — nothing written.`);
  process.exit(1);
}

const join_ = (items) => items.join(",\n");
const out = `-- =====================================================================================
--  MY LAUNDRY SHOPS (${shops.length}) — shops I know, from supabase/my_shops.csv.
--  GENERATED by scripts/my-shops-sql.mjs: edit the CSV and run "npm run db:my-shops-sql",
--  don't edit this file. Run it in Supabase → SQL Editor (after the migrations).
--  Re-running replaces all shops from this file (their ids start with a11d0000-).
-- =====================================================================================

delete from laundry.shops where id::text like 'a11d0000-%';  -- their hours and prices go too
${shops.length ? `
insert into laundry.shops (id, name, address, phone, location, has_self_service, has_dropoff, has_pickup_delivery, is_verified)
select v.id::uuid, v.name, v.address, v.phone,
       st_setsrid(st_makepoint(v.lng, v.lat), 4326)::geography,
       v.self_service, true, v.pickup, true
from (values
${join_(shops.map((s) => `  (${sql(s.id)}, ${sql(s.name)}, ${sql(s.address)}, ${sql(s.phone)}, ${s.lat}, ${s.lng}, ${s.selfService}, ${s.pickup})`))}
) as v(id, name, address, phone, lat, lng, self_service, pickup);
` : ""}${shops.some((s) => s.services.length) ? `
insert into laundry.services (shop_id, name, price, unit, min_quantity)
select v.shop_id::uuid, v.name, v.price, v.unit, v.min_qty
from (values
${join_(shops.flatMap((s) => s.services.map((p) => `  (${sql(s.id)}, ${sql(p.name)}, ${p.price}, ${sql(p.unit)}, ${p.min ?? "null::numeric"})`)))}
) as v(shop_id, name, price, unit, min_qty);
` : ""}${shops.some((s) => s.hours) ? `
insert into laundry.shop_hours (shop_id, day_of_week, open_time, close_time, is_closed)
select v.shop_id::uuid, v.dow, v.open_t::time, v.close_t::time, v.closed
from (values
${join_(shops.filter((s) => s.hours).flatMap((s) => s.hours.map((h) => `  (${sql(s.id)}, ${h.d}, ${sql(h.open)}, ${sql(h.close)}, ${h.closed})`)))}
) as v(shop_id, dow, open_t, close_t, closed);
` : ""}`;

writeFileSync(OUT, out);
console.log(`Wrote supabase/my_shops.sql: ${shops.length} shop(s), ${shops.filter((s) => s.services.length).length} with prices, ${shops.filter((s) => s.hours).length} with hours`);
