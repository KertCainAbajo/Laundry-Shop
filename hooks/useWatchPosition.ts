"use client";

import { useEffect, useState } from "react";
import type { UserPosition } from "@/types";
import { geoErrorStatus, toUserPosition, type GeoStatus } from "./useGeolocation";

/** Continuous location (watchPosition) while `enabled`; cleared when disabled or unmounted. */
export function useWatchPosition(enabled: boolean): { position: UserPosition | null; status: GeoStatus } {
  const [position, setPosition] = useState<UserPosition | null>(null);
  const [status, setStatus] = useState<GeoStatus>("idle");

  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !("geolocation" in navigator)) return;
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setPosition(toUserPosition(p));
        setStatus("granted");
      },
      (err) => setStatus(geoErrorStatus(err)),
      { enableHighAccuracy: true, maximumAge: 2_000, timeout: 20_000 },
    );
    return () => {
      navigator.geolocation.clearWatch(id);
      setPosition(null);
      setStatus("idle");
    };
  }, [enabled]);

  return { position, status };
}
