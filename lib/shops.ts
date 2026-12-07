/** Shop-level helpers: prices, service detection, pin status, filtering. Pure functions. */
import type { PinStatus, Service, Shop, ShopFilters } from "@/types";
import { isOpenAt } from "./hours";

const IRONING = /iron|plantsa/i;
const DRY_CLEAN = /dry\s*-?\s*clean/i;

export function cheapestPerKg(shop: Shop): Service | null {
  return shop.services.filter((s) => s.unit === "kg").sort((a, b) => a.price - b.price)[0] ?? null;
}

/** Cheapest service for the card ("from ₱25/kg"): per-kg first, else lowest load/item price. */
export function headlinePrice(shop: Shop): Service | null {
  return cheapestPerKg(shop) ?? [...shop.services].sort((a, b) => a.price - b.price)[0] ?? null;
}

export const hasIroning = (shop: Shop) => shop.services.some((s) => IRONING.test(s.name));
export const hasDryClean = (shop: Shop) => shop.services.some((s) => DRY_CLEAN.test(s.name));

/** Pin colour: orange = busy (and open), green = open, gray = closed. */
export function pinStatus(shop: Shop, now: Date): PinStatus {
  if (!shop.hours.length) return "unknown";
  if (!isOpenAt(shop.hours, now)) return "closed";
  return shop.is_busy ? "busy" : "open";
}

export function matchesFilters(shop: Shop, f: ShopFilters, now: Date): boolean {
  if (f.q) {
    const q = f.q.trim().toLowerCase();
    if (q && !shop.name.toLowerCase().includes(q) && !(shop.address ?? "").toLowerCase().includes(q)) return false;
  }
  if (f.openNow && !isOpenAt(shop.hours, now)) return false;
  if (f.selfService && !shop.has_self_service) return false;
  if (f.pickup && !shop.has_pickup_delivery) return false;
  if (f.dropoff && !shop.has_dropoff) return false;
  if (f.ironing && !hasIroning(shop)) return false;
  if (f.dryClean && !hasDryClean(shop)) return false;
  if (f.under30 || f.maxPerKg != null) {
    const kg = cheapestPerKg(shop);
    if (!kg) return false;
    if (f.under30 && kg.price >= 30) return false;
    if (f.maxPerKg != null && kg.price > f.maxPerKg) return false;
  }
  if (shop.distance_m != null && shop.distance_m > f.radius) return false;
  return true;
}

export function filterShops(shops: Shop[], f: ShopFilters, now: Date): Shop[] {
  return shops.filter((s) => matchesFilters(s, f, now));
}

/** Closest shop that is open now (list is already sorted by distance, but don't rely on it). */
export function nearestOpenShop(shops: Shop[], now: Date): Shop | null {
  return (
    [...shops]
      .filter((s) => isOpenAt(s.hours, now))
      .sort((a, b) => (a.distance_m ?? Infinity) - (b.distance_m ?? Infinity))[0] ?? null
  );
}
