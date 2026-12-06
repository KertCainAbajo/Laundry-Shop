export const RADIUS_OPTIONS = [500, 1000, 3000, 5000] as const;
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
