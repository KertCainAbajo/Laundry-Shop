/** 30 km = "Any distance": the whole service area (lib/config.ts SERVICE_AREA_RADIUS_M; the RPC clamps at 30 km). */
export const ANY_RADIUS = 30000;
export const RADIUS_OPTIONS = [1000, 3000, 5000, 10000, ANY_RADIUS] as const;
export type RadiusOption = (typeof RADIUS_OPTIONS)[number];

export interface ShopFilters {
  q: string;
  openNow: boolean;
  /** Open 24 hours (from weekly hours or hours text). */
  open24: boolean;
  hasPhone: boolean;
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
