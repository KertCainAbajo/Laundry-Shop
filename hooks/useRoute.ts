"use client";

import { useQuery } from "@tanstack/react-query";
import type { LatLng, RouteResult, TravelMode } from "@/types";
import { fetchRoute, RouteFetchError } from "@/lib/routes";

/**
 * Route from `origin` to a shop. The query key is (shop, mode, origin snapshot): the caller
 * only changes the origin snapshot on Directions/re-route — never on every GPS update — so
 * switching Walk ↔ Drive back and forth reuses the cached routes.
 */
export function useRoute(params: { shopId: string; destination: LatLng; mode: TravelMode; origin: LatLng } | null) {
  const originKey = params ? `${params.origin.lat.toFixed(5)},${params.origin.lng.toFixed(5)}` : null;
  return useQuery<RouteResult, Error>({
    queryKey: ["route", params?.shopId, params?.mode, originKey],
    enabled: !!params,
    staleTime: 15 * 60_000,
    // While re-routing to the same shop, keep showing the old line instead of nothing.
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === params?.shopId && prevQuery?.queryKey[2] === params?.mode ? prev : undefined,
    gcTime: 30 * 60_000,
    retry: (count, err) =>
      count < 1 && !(err instanceof RouteFetchError && err.code !== "upstream_error"),
    queryFn: ({ signal }) =>
      fetchRoute({ origin: params!.origin, destination: params!.destination, mode: params!.mode }, signal),
  });
}
