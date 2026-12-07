/**
 * Data access. UI-agnostic: every function takes a SupabaseClient, so the same code works
 * from the browser, server components, and the future Expo app.
 */
import type { SupabaseClient } from "@supabase/supabase-js";

// The client must be created with db.schema = DB_SCHEMA ("laundry"); see lib/supabase/.
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- untyped DB, custom schema
type Client = SupabaseClient<any, any, any>;

/** Turn PostgREST errors into messages a person can act on. */
export function friendlyDbError(e: { code?: string; message: string }): Error {
  if (e.code === "PGRST106" || /schema must be one of/i.test(e.message)) {
    return new Error(
      `The "laundry" schema isn't exposed yet. In Supabase: Project Settings → Data API → Exposed schemas → add "laundry", then save.`,
    );
  }
  if (e.code === "PGRST202" || /could not find the function/i.test(e.message)) {
    return new Error("Database functions are missing. Run the SQL files in supabase/migrations/ in the Supabase SQL Editor.");
  }
  if (e.code === "42501" || /permission denied/i.test(e.message)) {
    return new Error("Permission denied. Re-run supabase/migrations/20261206000300_rls.sql (it grants read access).");
  }
  return new Error(e.message);
}
import type { Service, ServiceUnit, Shop, ShopHours } from "@/types";

import type { LocationQuality } from "@/types";

/** What nearby_shops / get_shop return: one JSON object per shop plus its distance. */
interface ShopRow {
  shop: ShopJson;
  distance_m: number | null;
}

interface ShopJson {
  id: string;
  name: string;
  address: string | null;
  area?: string | null;
  phone: string | null;
  lat: number | null;
  lng: number | null;
  location_quality?: LocationQuality | null;
  avg_rating: number | string | null;
  review_count: number | null;
  listed_rating?: number | string | null;
  listed_review_count?: number | null;
  rating_source?: string | null;
  photos: string[] | null;
  has_self_service: boolean | null;
  has_dropoff: boolean | null;
  has_pickup_delivery: boolean | null;
  is_busy: boolean | null;
  hours_text?: string | null;
  services_text?: string | null;
  facebook_url?: string | null;
  source?: string | null;
  services: Array<{ id: string; name: string; price: number | string; unit: ServiceUnit; min_quantity: number | string | null }> | null;
  hours: ShopHours[] | null;
}

const num = (v: number | string | null | undefined): number | null =>
  v == null || v === "" ? null : Number(v);
const text = (v: string | null | undefined): string | null => (v && v.trim() ? v.trim() : null);

/** Before migration 20261207000200 the functions returned flat rows: accept both shapes. */
type LegacyShopRow = ShopJson & { distance_m: number | null };

export function mapShopRow(row: ShopRow | LegacyShopRow): Shop {
  const r: ShopJson = "shop" in row && row.shop ? row.shop : (row as LegacyShopRow);
  const lat = num(r.lat);
  const lng = num(r.lng);
  const mapped = lat != null && lng != null;
  return {
    id: r.id,
    name: r.name,
    address: text(r.address),
    area: text(r.area),
    phone: text(r.phone),
    lat: mapped ? lat : null,
    lng: mapped ? lng : null,
    location_quality: mapped ? (r.location_quality === "approximate" ? "approximate" : "exact") : "missing",
    distance_m: mapped ? num(row.distance_m) : null,
    avg_rating: num(r.avg_rating),
    review_count: r.review_count ?? 0,
    listed_rating: num(r.listed_rating),
    listed_review_count: r.listed_review_count ?? null,
    rating_source: text(r.rating_source),
    hours_text: text(r.hours_text),
    services_text: text(r.services_text),
    facebook_url: safeHttpUrl(r.facebook_url),
    source: text(r.source),
    photos: r.photos ?? [],
    has_self_service: !!r.has_self_service,
    has_dropoff: r.has_dropoff ?? true,
    has_pickup_delivery: !!r.has_pickup_delivery,
    is_busy: !!r.is_busy,
    services: (r.services ?? []).map(
      (s): Service => ({
        id: s.id,
        name: s.name,
        price: Number(s.price),
        unit: s.unit,
        min_quantity: num(s.min_quantity),
      }),
    ),
    hours: (r.hours ?? []).map((h) => ({ ...h, is_closed: !!h.is_closed })),
  };
}

/** Only http(s) links leave the app (no javascript: or other schemes from data). */
function safeHttpUrl(v: string | null | undefined): string | null {
  const t = text(v);
  if (!t) return null;
  try {
    const u = new URL(t);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

export interface NearbyParams {
  lat: number;
  lng: number;
  radiusM: number;
}

/** Verified shops within radiusM metres, nearest first. */
export async function nearbyShops(client: Client, p: NearbyParams): Promise<Shop[]> {
  const { data, error } = await client.rpc("nearby_shops", {
    lat: p.lat,
    lng: p.lng,
    radius_m: Math.round(p.radiusM),
  });
  if (error) throw friendlyDbError(error);
  return ((data ?? []) as ShopRow[]).map(mapShopRow);
}

/** One shop by id, or null if missing/unverified. */
export async function getShop(client: Client, id: string): Promise<Shop | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await client.rpc("get_shop", { shop_id: id });
  if (error) throw friendlyDbError(error);
  const row = (data as ShopRow[] | null)?.[0];
  return row ? mapShopRow(row) : null;
}

export function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
