/** Filters and directions live in the URL so links are shareable. Pure parse/serialize. */
import { DEFAULT_RADIUS_M } from "./config";
import { RADIUS_OPTIONS, type RadiusOption, type ShopFilters, type TravelMode } from "@/types";

type Params = Pick<URLSearchParams, "get">;

export const DEFAULT_FILTERS: ShopFilters = {
  q: "",
  openNow: false,
  open24: false,
  hasPhone: false,
  selfService: false,
  pickup: false,
  under30: false,
  ironing: false,
  dropoff: false,
  dryClean: false,
  maxPerKg: null,
  radius: DEFAULT_RADIUS_M as RadiusOption,
};

const FLAGS = {
  openNow: "open",
  open24: "h24",
  hasPhone: "phone",
  selfService: "self",
  pickup: "pickup",
  under30: "u30",
  ironing: "iron",
  dropoff: "dropoff",
  dryClean: "dry",
} as const satisfies Partial<Record<keyof ShopFilters, string>>;

export function parseFilters(sp: Params): ShopFilters {
  const f: ShopFilters = { ...DEFAULT_FILTERS };
  f.q = (sp.get("q") ?? "").slice(0, 80);
  for (const [key, param] of Object.entries(FLAGS) as [keyof typeof FLAGS, string][]) {
    f[key] = sp.get(param) === "1";
  }
  const max = Number(sp.get("maxkg"));
  f.maxPerKg = sp.get("maxkg") && Number.isFinite(max) && max > 0 ? max : null;
  const r = Number(sp.get("r"));
  f.radius = (RADIUS_OPTIONS as readonly number[]).includes(r) ? (r as RadiusOption) : DEFAULT_FILTERS.radius;
  return f;
}

/** Write filters into a copy of the current params (other params, e.g. directions, are kept). */
export function writeFilters(current: URLSearchParams, f: ShopFilters): URLSearchParams {
  const sp = new URLSearchParams(current);
  const set = (k: string, v: string | null) => (v == null || v === "" ? sp.delete(k) : sp.set(k, v));
  set("q", f.q.trim() || null);
  for (const [key, param] of Object.entries(FLAGS) as [keyof typeof FLAGS, string][]) {
    set(param, f[key] ? "1" : null);
  }
  set("maxkg", f.maxPerKg != null ? String(f.maxPerKg) : null);
  set("r", f.radius !== DEFAULT_FILTERS.radius ? String(f.radius) : null);
  return sp;
}

export interface DirectionsParams {
  shopId: string;
  mode: TravelMode;
}

export function parseDirections(sp: Params): DirectionsParams | null {
  const shopId = sp.get("directions");
  if (!shopId) return null;
  return { shopId, mode: sp.get("mode") === "drive" ? "drive" : "walk" };
}

export function writeDirections(current: URLSearchParams, d: DirectionsParams | null): URLSearchParams {
  const sp = new URLSearchParams(current);
  if (d) {
    sp.set("directions", d.shopId);
    sp.set("mode", d.mode);
  } else {
    sp.delete("directions");
    sp.delete("mode");
  }
  return sp;
}

export function countActiveFilters(f: ShopFilters): number {
  return (
    Object.keys(FLAGS).filter((k) => f[k as keyof typeof FLAGS]).length +
    (f.maxPerKg != null ? 1 : 0) +
    (f.radius !== DEFAULT_FILTERS.radius ? 1 : 0)
  );
}

/** /?directions=ID&mode=walk */
export function directionsHref(shopId: string, mode: TravelMode = "walk"): string {
  return `/?directions=${encodeURIComponent(shopId)}&mode=${mode}`;
}

/** "Search around here" point: ?at=lat,lng (used by saved places on /favorites). */
export function parseAt(sp: Params): { lat: number; lng: number } | null {
  const raw = sp.get("at");
  if (!raw) return null;
  const [lat, lng] = raw.split(",").map(Number);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export function atHref(p: { lat: number; lng: number }): string {
  return `/?at=${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;
}
