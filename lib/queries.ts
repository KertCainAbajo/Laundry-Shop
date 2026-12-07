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

interface ShopRow {
  id: string;
  name: string;
  address: string | null;
  distance_m: number | null;
  lat: number;
  lng: number;
  avg_rating: number | string | null;
  review_count: number | null;
  phone: string | null;
  photos: string[] | null;
  has_self_service: boolean | null;
  has_dropoff: boolean | null;
  has_pickup_delivery: boolean | null;
  is_busy: boolean | null;
  services: Array<{ id: string; name: string; price: number | string; unit: ServiceUnit; min_quantity: number | string | null }> | null;
  hours: ShopHours[] | null;
}

const num = (v: number | string | null | undefined): number | null =>
  v == null || v === "" ? null : Number(v);

export function mapShopRow(r: ShopRow): Shop {
  return {
    id: r.id,
    name: r.name,
    address: r.address,
    phone: r.phone,
    lat: Number(r.lat),
    lng: Number(r.lng),
    distance_m: num(r.distance_m),
    avg_rating: num(r.avg_rating),
    review_count: r.review_count ?? 0,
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
