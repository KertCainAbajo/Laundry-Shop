"use client";

import { useMemo } from "react";
import { Layer, Source } from "react-map-gl/maplibre";
import type { LngLatTuple } from "@/types";
import { line } from "@/components/map/geojson";

/** Blue route line; in live mode the walked part is drawn gray. Sits under the pins. */
export function RouteLine({
  remaining,
  walked,
  dashed = false,
}: {
  remaining: LngLatTuple[];
  walked?: LngLatTuple[] | null;
  /** Straight-line fallback when routing failed. */
  dashed?: boolean;
}) {
  const remainingData = useMemo(() => line(remaining), [remaining]);
  const walkedData = useMemo(() => line(walked ?? []), [walked]);
  return (
    <>
      <Source id="route-walked" type="geojson" data={walkedData}>
        <Layer
          id="route-walked-line"
          type="line"
          beforeId="clusters"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": "#9ca3af", "line-width": 6 }}
        />
      </Source>
      <Source id="route" type="geojson" data={remainingData}>
        <Layer
          id="route-casing"
          type="line"
          beforeId="clusters"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={{ "line-color": "#0b4fb3", "line-width": dashed ? 0 : 9 }}
        />
        <Layer
          id="route-line"
          type="line"
          beforeId="clusters"
          layout={{ "line-cap": "round", "line-join": "round" }}
          paint={
            dashed
              ? { "line-color": "#1a73e8", "line-width": 4, "line-dasharray": [1.5, 1.5] }
              : { "line-color": "#1a73e8", "line-width": 6 }
          }
        />
      </Source>
    </>
  );
}
