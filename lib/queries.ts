/**
 * Data access. UI-agnostic: every function takes a SupabaseClient, so the same code works
 * from the browser, server components, and the future Expo app.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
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
export async function nearbyShops(client: SupabaseClient, p: NearbyParams): Promise<Shop[]> {
  const { data, error } = await client.rpc("nearby_shops", {
    lat: p.lat,
    lng: p.lng,
    radius_m: Math.round(p.radiusM),
  });
  if (error) throw new Error(error.message);
  return ((data ?? []) as ShopRow[]).map(mapShopRow);
}

/** One shop by id, or null if missing/unverified. */
export async function getShop(client: SupabaseClient, id: string): Promise<Shop | null> {
  if (!isUuid(id)) return null;
  const { data, error } = await client.rpc("get_shop", { shop_id: id });
  if (error) throw new Error(error.message);
  const row = (data as ShopRow[] | null)?.[0];
  return row ? mapShopRow(row) : null;
}

export function isUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
}
