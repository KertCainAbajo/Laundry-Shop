// Shared by scripts/import-osm-shops.mjs and scripts/my-shops-sql.mjs.
// Parses simple opening hours written the OpenStreetMap way.
const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]; // index = day_of_week (0 = Sunday)
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));

/** Expand "Mo-Fr", "Mo,Th-Sa,Su" to day numbers. */
export function parseDays(spec) {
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
export function parseHours(raw) {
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
