/** Shop-level helpers: prices, service detection, pin status, filtering. Pure functions. */
import type { PinStatus, Service, Shop, ShopFilters } from "@/types";
import { isOpenAt } from "./hours";
import { isOpen24Text, servicesFromText } from "./listing";

const IRONING = /iron|plantsa/i;
const DRY_CLEAN = /dry\s*-?\s*clean/i;

export function cheapestPerKg(shop: Shop): Service | null {
  return shop.services.filter((s) => s.unit === "kg").sort((a, b) => a.price - b.price)[0] ?? null;
}

/** Cheapest service for the card ("from ₱25/kg"): per-kg first, else lowest load/item price. */
export function headlinePrice(shop: Shop): Service | null {
  return cheapestPerKg(shop) ?? [...shop.services].sort((a, b) => a.price - b.price)[0] ?? null;
}

// Each check reads the structured data and the listing's free text ("Self-service, dry cleaning").
export const hasIroning = (shop: Shop) =>
  shop.services.some((s) => IRONING.test(s.name)) || servicesFromText(shop.services_text).ironing;
export const hasDryClean = (shop: Shop) =>
  shop.services.some((s) => DRY_CLEAN.test(s.name)) || servicesFromText(shop.services_text).dryCleaning;
export const hasSelfService = (shop: Shop) => shop.has_self_service || servicesFromText(shop.services_text).selfService;
export const hasPickupDelivery = (shop: Shop) =>
  shop.has_pickup_delivery || servicesFromText(shop.services_text).pickupDelivery;
export const hasPhone = (shop: Shop) => !!shop.phone?.trim();

/** Open around the clock every day (from the weekly hours, or hours text like "24/7" / "24 hours"). */
export function isOpen24Hours(shop: Shop): boolean {
  if (isOpen24Text(shop.hours_text)) return true;
  const allDay = (t: string | null) => !!t && /^00:00/.test(t);
  return (
    shop.hours.length === 7 &&
    shop.hours.every((h) => !h.is_closed && allDay(h.open_time) && allDay(h.close_time))
  );
}

/** Pin colour: orange = busy (and open), green = open, gray = closed. */
export function pinStatus(shop: Shop, now: Date): PinStatus {
  if (!shop.hours.length) return "unknown";
  if (!isOpenAt(shop.hours, now)) return "closed";
  return shop.is_busy ? "busy" : "open";
}

export function matchesFilters(shop: Shop, f: ShopFilters, now: Date): boolean {
  if (f.q) {
    const q = f.q.trim().toLowerCase();
    if (q && ![shop.name, shop.area, shop.address].some((t) => (t ?? "").toLowerCase().includes(q))) return false;
  }
  if (f.openNow && !isOpenAt(shop.hours, now)) return false;
  if (f.open24 && !isOpen24Hours(shop)) return false;
  if (f.hasPhone && !hasPhone(shop)) return false;
  if (f.selfService && !hasSelfService(shop)) return false;
  if (f.pickup && !hasPickupDelivery(shop)) return false;
  if (f.dropoff && !shop.has_dropoff) return false;
  if (f.ironing && !hasIroning(shop)) return false;
  if (f.dryClean && !hasDryClean(shop)) return false;
  if (f.under30 || f.maxPerKg != null) {
    const kg = cheapestPerKg(shop);
    if (!kg) return false;
    if (f.under30 && kg.price >= 30) return false;
    if (f.maxPerKg != null && kg.price > f.maxPerKg) return false;
  }
  // Shops without a location have no distance: they stay (listed under "Location not mapped").
  if (shop.distance_m != null && shop.distance_m > f.radius) return false;
  return true;
}

export function filterShops<T extends Shop>(shops: T[], f: ShopFilters, now: Date): T[] {
  return shops.filter((s) => matchesFilters(s, f, now));
}

/** Closest shop that is open now (list is already sorted by distance, but don't rely on it). */
export function nearestOpenShop<T extends Shop>(shops: T[], now: Date): T | null {
  return (
    [...shops]
      .filter((s) => isOpenAt(s.hours, now))
      .sort((a, b) => (a.distance_m ?? Infinity) - (b.distance_m ?? Infinity))[0] ?? null
  );
}
