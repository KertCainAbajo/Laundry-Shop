/** Client-side route fetching through our own /api/route (the routing key stays on the server). */
import type { RouteApiResponse, RouteErrorCode, RouteRequest, RouteResult } from "@/types";

export class RouteFetchError extends Error {
  constructor(
    public code: RouteErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "RouteFetchError";
  }
}

export async function fetchRoute(req: RouteRequest, signal?: AbortSignal): Promise<RouteResult> {
  let res: Response;
  try {
    res = await fetch("/api/route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
  } catch (e) {
    if (e instanceof Error && e.name === "AbortError") throw e;
    throw new RouteFetchError("upstream_error", "You seem to be offline.");
  }
  const json = (await res.json().catch(() => null)) as RouteApiResponse | null;
  if (!json) throw new RouteFetchError("upstream_error", `Directions failed (${res.status}).`);
  if (!json.ok) throw new RouteFetchError(json.error.code, json.error.message);
  return json.route;
}

/** "Open in Google Maps" link — a plain URL, no API key. */
export function googleMapsDirectionsUrl(dest: { lat: number; lng: number }, mode: "walk" | "drive"): string {
  const travelmode = mode === "drive" ? "driving" : "walking";
  return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=${travelmode}`;
}

/** Google Maps search for a shop without coordinates (name + address) — a plain URL, no API key. */
export function googleMapsSearchUrl(shop: { name: string; address?: string | null; area?: string | null }): string {
  const q = [shop.name, shop.address, shop.area, "Davao City"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
