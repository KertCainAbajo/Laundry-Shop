"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import type { ShopFilters } from "@/types";
import { parseDirections, parseFilters, writeDirections, writeFilters, type DirectionsParams } from "@/lib/url-state";

/** Filters + directions synced with the query string (shareable links). */
export function useUrlState() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const filters = useMemo(() => parseFilters(sp), [sp]);
  const directions = useMemo(() => parseDirections(sp), [sp]);

  const replace = useCallback(
    (next: URLSearchParams) => {
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname],
  );

  const setFilters = useCallback(
    (update: Partial<ShopFilters>) => replace(writeFilters(new URLSearchParams(sp.toString()), { ...filters, ...update })),
    [replace, sp, filters],
  );

  const setDirections = useCallback(
    (d: DirectionsParams | null) => replace(writeDirections(new URLSearchParams(sp.toString()), d)),
    [replace, sp],
  );

  return { filters, setFilters, directions, setDirections };
}
