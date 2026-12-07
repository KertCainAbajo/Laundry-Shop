import type { LatLng } from "@/types";

/**
 * Map style. Swap this one constant to use another free style, e.g.
 * "https://tiles.openfreemap.org/styles/bright" or "https://tiles.openfreemap.org/styles/positron".
 */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

/**
 * Reference point when location is refused or unavailable (v1 covers Davao City only): the
 * reference point of supabase/laundry_shops_davao.json, Ostrich St, Marfori Heights 2.
 */
export const DEFAULT_CENTER: LatLng = { lat: 7.07889, lng: 125.59953 };
export const DEFAULT_CENTER_NAME = "Marfori Heights";

/** ~1 km across on a phone. */
export const DEFAULT_ZOOM = 15;

/**
 * Group nearby pins into numbered circles? Off: every shop gets its own pin at every zoom
 * (pins shrink when zoomed out). Turn on if the number of shops grows into the thousands.
 */
export const CLUSTER_PINS = false;
/** Open with every shop in the area pinned ("Any distance"); radius chips narrow it down. */
export const DEFAULT_RADIUS_M = 30000;

/** v1 covers Davao City only. Outside this circle the app shows Davao shops anyway. */
export const SERVICE_AREA_NAME = "Davao City";
export const SERVICE_AREA_RADIUS_M = 30000;

export const TIME_ZONE = "Asia/Manila";

/** Live navigation thresholds (PLAN.md 3c). */
export const OFF_ROUTE_THRESHOLD_M = 50;
export const ARRIVAL_THRESHOLD_M = 30;
export const REROUTE_MIN_INTERVAL_MS = 30_000;

/**
 * Attribution that must stay visible. The OpenFreeMap tile source already adds
 * "OpenFreeMap © OpenMapTiles Data from OpenStreetMap"; we add the OSM credit line.
 */
export const MAP_ATTRIBUTION =
  '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>';
export const ORS_ATTRIBUTION =
  '© <a href="https://openrouteservice.org/" target="_blank" rel="noopener">openrouteservice.org</a>';
export const OSRM_ATTRIBUTION =
  'Routing © <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noopener">FOSSGIS OSRM</a>';

/**
 * Postgres schema holding this app's tables and functions. A separate schema lets the app
 * share a Supabase project with another app. Must be listed in Supabase → Project Settings →
 * Data API → Exposed schemas.
 */
export const DB_SCHEMA = "laundry";
