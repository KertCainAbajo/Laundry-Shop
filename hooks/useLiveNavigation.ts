"use client";

import { useEffect, useMemo, useRef } from "react";
import type { LatLng, RouteResult, UserPosition } from "@/types";
import { canReroute, hasArrived, isOffRoute, navigationProgress, splitRoute, stepOffsets } from "@/lib/geo";

export interface LiveNavigation {
  progress: ReturnType<typeof navigationProgress>;
  walked: [number, number][];
  remaining: [number, number][];
  arrived: boolean;
  offRoute: boolean;
}

/**
 * Live "follow me" state. Pure derivations from the latest position + route; asks the parent
 * to re-route (at most once per 30 s) when the user is ~50 m off the line.
 */
export function useLiveNavigation(opts: {
  active: boolean;
  route: RouteResult | null;
  position: UserPosition | null;
  destination: LatLng | null;
  onReroute: (from: UserPosition) => void;
}): LiveNavigation | null {
  const { active, route, position, destination, onReroute } = opts;
  const lastReroute = useRef<number | null>(null);

  const offsets = useMemo(() => (route ? stepOffsets(route.coordinates, route.steps) : []), [route]);

  const nav = useMemo<LiveNavigation | null>(() => {
    if (!active || !route || !position || !destination) return null;
    const progress = navigationProgress(position, route.coordinates, route.steps, route.distance_m, route.duration_s, offsets);
    if (!progress) return null;
    const { walked, remaining } = splitRoute(route.coordinates, progress.projection);
    return {
      progress,
      walked,
      remaining,
      arrived: hasArrived(position, destination),
      offRoute: isOffRoute(position, route.coordinates, undefined, position.accuracy),
    };
  }, [active, route, position, destination, offsets]);

  useEffect(() => {
    if (!active) {
      lastReroute.current = null;
      return;
    }
    if (!nav?.offRoute || nav.arrived || !position) return;
    const now = Date.now();
    if (!canReroute(lastReroute.current, now)) return;
    lastReroute.current = now;
    onReroute(position);
  }, [active, nav?.offRoute, nav?.arrived, position, onReroute]);

  return nav;
}
