/** 20 km = "Any distance": covers the whole service area (the RPC clamps at 20 km). */
export const ANY_RADIUS = 20000;
export const RADIUS_OPTIONS = [500, 1000, 3000, 5000, ANY_RADIUS] as const;
export type RadiusOption = (typeof RADIUS_OPTIONS)[number];

export interface ShopFilters {
  q: string;
  openNow: boolean;
  selfService: boolean;
  pickup: boolean;
  /** "Under ₱30/kg" chip. */
  under30: boolean;
  ironing: boolean;
  dropoff: boolean;
  dryClean: boolean;
  /** Max price per kg from "More filters"; null = any. */
  maxPerKg: number | null;
  radius: RadiusOption;
}
