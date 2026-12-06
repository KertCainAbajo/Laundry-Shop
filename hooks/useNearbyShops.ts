"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { LatLng } from "@/types";
import { getSupabaseEnv, SUPABASE_NOT_CONFIGURED } from "@/lib/env";
import { nearbyShops } from "@/lib/queries";
import { getBrowserSupabase } from "@/lib/supabase/client";

/** Shops around `center` (null = wait). Center is rounded (~11 m) so tiny moves reuse the cache. */
export function useNearbyShops(center: LatLng | null, radiusM: number) {
  const lat = center ? Math.round(center.lat * 1e4) / 1e4 : null;
  const lng = center ? Math.round(center.lng * 1e4) / 1e4 : null;
  return useQuery({
    queryKey: ["nearby-shops", lat, lng, radiusM],
    enabled: lat != null && lng != null,
    placeholderData: keepPreviousData,
    staleTime: 2 * 60_000,
    queryFn: async () => {
      if (!getSupabaseEnv()) throw new Error(SUPABASE_NOT_CONFIGURED);
      return nearbyShops(getBrowserSupabase(), { lat: lat!, lng: lng!, radiusM });
    },
  });
}
