export type ServiceUnit = "kg" | "load" | "item";

export interface Service {
  id: string;
  name: string;
  price: number;
  unit: ServiceUnit;
  min_quantity: number | null;
}

/** One row per day; day_of_week 0 = Sunday. Times are "HH:MM" or "HH:MM:SS" (Asia/Manila). */
export interface ShopHours {
  day_of_week: number;
  open_time: string | null;
  close_time: string | null;
  is_closed: boolean;
}

/** exact = the shop's own pin; approximate = street-level only; missing = no coordinates. */
export type LocationQuality = "exact" | "approximate" | "missing";

export interface Shop {
  id: string;
  name: string;
  address: string | null;
  /** Neighbourhood / district, e.g. "Talomo", "Marfori Heights". */
  area: string | null;
  phone: string | null;
  /** null when location_quality is "missing": the shop is listed but not on the map. */
  lat: number | null;
  lng: number | null;
  location_quality: LocationQuality;
  /** Distance from the search point in metres (only on nearby results; null if not mapped). */
  distance_m: number | null;
  /** The app's own reviews (v2). */
  avg_rating: number | null;
  review_count: number;
  /** Rating copied from a public listing, e.g. 4.8 from 4 reviews on LaundryAtlas. */
  listed_rating: number | null;
  listed_review_count: number | null;
  rating_source: string | null;
  /** Hours and services as written in the listing (kept even when they can't be parsed). */
  hours_text: string | null;
  services_text: string | null;
  facebook_url: string | null;
  /** Where the listing came from, e.g. "OpenStreetMap; LaundryAtlas". */
  source: string | null;
  photos: string[];
  has_self_service: boolean;
  has_dropoff: boolean;
  has_pickup_delivery: boolean;
  is_busy: boolean;
  services: Service[];
  hours: ShopHours[];
}

/** "unknown" = the shop has no hours listed yet (e.g. imported from OpenStreetMap). */
export type PinStatus = "open" | "closed" | "busy" | "unknown";

/** A shop with coordinates (can be pinned, measured and routed to). */
export type MappedShop = Shop & { lat: number; lng: number };

export function isMapped(shop: Shop): shop is MappedShop {
  return shop.lat != null && shop.lng != null;
}
