/**
 * Reading free-text shop listings: ratings like "4.8 (4)", services like "Self-service, drop-off
 * from P25/kg", and hours written either plainly ("Mon-Sat 8am-5pm; closed Sun") or the
 * OpenStreetMap way ("Mo-Sa 08:00-17:00").
 *
 * No imports on purpose: the import scripts in scripts/ load this file directly with Node.
 */

// ---- Ratings ----------------------------------------------------------------------------

/** "4.8 (4)" → { rating: 4.8, count: 4 }; "4.5" → count null; anything else → null. */
export function parseRating(raw: string | null | undefined): { rating: number; count: number | null } | null {
  const m = (raw ?? "").trim().match(/^(\d(?:\.\d+)?)\s*(?:★|stars?)?\s*(?:\((\d+)\))?$/i);
  if (!m) return null;
  const rating = Number(m[1]);
  if (!(rating >= 0 && rating <= 5)) return null;
  return { rating: Math.round(rating * 10) / 10, count: m[2] != null ? Number(m[2]) : null };
}

// ---- Services text -----------------------------------------------------------------------

const SELF_SERVICE = /self[\s-]*serv|laundromat|coin[\s-]*op/i;
const PICKUP = /pick[\s-]*up|deliver/i;
const DRY_CLEAN = /dry[\s-]*clean/i;
const DROPOFF = /drop[\s-]*off|full[\s-]*service|fold|press|hand[\s-]*wash|\/kg|per kg/i;
const IRONING = /iron|plantsa|press/i;

/** What a services text ("Self-service, drop-off from P25/kg") says the shop offers. */
export function servicesFromText(text: string | null | undefined) {
  const t = text ?? "";
  return {
    selfService: SELF_SERVICE.test(t),
    pickupDelivery: PICKUP.test(t),
    dryCleaning: DRY_CLEAN.test(t),
    dropoff: DROPOFF.test(t),
    ironing: IRONING.test(t),
  };
}

/** "24/7", "24 hours", "Open 24 hrs", "Mo-Su 00:00-24:00". */
export function isOpen24Text(text: string | null | undefined): boolean {
  const t = (text ?? "").trim();
  return /\b24\s*\/\s*7\b|\b24\s*(?:hours|hrs|h)\b|^mo-su 00:00\s*-\s*(?:24|00):00$/i.test(t);
}

// ---- Hours text ----------------------------------------------------------------------------

export interface HoursRow {
  /** day_of_week, 0 = Sunday */
  d: number;
  open: string | null;
  close: string | null;
  closed: boolean;
}

const DAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]; // index = day_of_week
const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const pad = (n: number) => String(n).padStart(2, "0");

/** "Mo-Fr", "Mo,Th-Sa,Su" → day numbers, or null if not understood. */
export function parseDays(spec: string): Set<number> | null {
  const out = new Set<number>();
  for (const part of spec.split(",")) {
    const [a, b] = part.split("-").map((d) => DAYS.indexOf(d.trim()));
    if (a < 0 || (b !== undefined && b < 0)) return null;
    if (b === undefined) out.add(a);
    else for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }
  }
  return out;
}

/**
 * Plain hours → OpenStreetMap style: "Mon-Sat 8am-5pm; closed Sun" → "Mo-Sa 08:00-17:00",
 * "8am-10pm daily" → "Mo-Su 08:00-22:00", "24 hours" → "24/7". OSM-style input passes through.
 */
export function normalizeHours(raw: string): string {
  let v = raw.trim();
  if (!v) return "";
  if (isOpen24Text(v)) return "24/7";
  v = v
    // 8am, 8:30 pm, 12 noon → 24-hour HH:MM
    .replace(/\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?\b/gi, (_, h: string, m: string | undefined, ap: string) => {
      let hour = Number(h) % 12;
      if (ap.toLowerCase() === "p") hour += 12;
      return `${pad(hour)}:${m ?? "00"}`;
    })
    .replace(/\b12\s*noon\b/gi, "12:00")
    .replace(/\b(\d):(\d{2})\b/g, "0$1:$2")
    .replace(/\s*(?:to|–|—)\s*(?=\d{2}:\d{2})/gi, "-")
    .replace(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?/gi, (d: string) => d[0].toUpperCase() + d[1].toLowerCase())
    .replace(/\b(daily|everyday|every day)\b/gi, "Mo-Su");
  const rules = v
    .split(/;|,\s+(?=[A-Z][a-z])/)
    .map((r) => r.trim())
    // "closed Su", "Su closed", "Su off": days not listed are closed anyway
    .filter((r) => r && !/^(closed\s+[A-Z][a-z][\w,\- ]*|[A-Z][a-z][\w,\- ]*\s+(closed|off))$/i.test(r))
    // "08:00-22:00 Mo-Su" → "Mo-Su 08:00-22:00"
    .map((r) => r.replace(/^(\d{2}:\d{2}\s*-\s*\d{2}:\d{2})\s+([A-Z][a-z][\w,\-]*)$/, "$2 $1"));
  return rules.join("; ");
}

/**
 * Simple OSM opening_hours ("24/7", "Mo-Sa 07:00-20:00; Su 07:00-17:00", "07:00-22:30") → 7 rows.
 * Returns null when the value is too complex or looks wrong (e.g. "08:30-05:00", almost surely
 * a typo for 17:00); then the app shows the raw text instead of guessing.
 */
export function parseHours(raw: string | null | undefined): HoursRow[] | null {
  if (!raw) return null;
  const v = raw.trim();
  if (v === "24/7") return DAYS.map((_, d) => ({ d, open: "00:00", close: "00:00", closed: false }));
  const rows: HoursRow[] = DAYS.map((_, d) => ({ d, open: null, close: null, closed: true }));
  for (const rule of v.split(/;|,\s+(?=[A-Z][a-z])/)) {
    const m = rule.trim().match(/^(?:([A-Za-z,\- ]+?)\s+)?(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/);
    if (!m) return null;
    const days = m[1] ? parseDays(m[1].replace(/\s/g, "")) : new Set([0, 1, 2, 3, 4, 5, 6]);
    if (!days) return null;
    const open = m[2];
    const close = m[3] === "24:00" ? "00:00" : m[3];
    const span = (toMin(close) - toMin(open) + 1440) % 1440 || 1440;
    if (span > 18 * 60 && span < 1440) return null;
    for (const d of days) rows[d] = { d, open, close, closed: false };
  }
  return rows;
}

/** Plain or OSM hours text → rows, or null if it can't be read safely. */
export function parseHoursText(raw: string | null | undefined): HoursRow[] | null {
  return raw ? parseHours(normalizeHours(raw)) : null;
}
