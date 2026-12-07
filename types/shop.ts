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

export interface Shop {
  id: string;
  name: string;
  address: string | null;
  phone: string | null;
  lat: number;
  lng: number;
  /** Distance from the search point in metres (only on nearby results). */
  distance_m: number | null;
  avg_rating: number | null;
  review_count: number;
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
