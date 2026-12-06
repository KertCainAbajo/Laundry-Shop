"use client";

import { useMemo } from "react";
import { Layer, Marker, Source } from "react-map-gl/maplibre";
import type { UserPosition } from "@/types";
import { circlePolygon } from "./geojson";

/** Google-Maps-style blue dot, pale accuracy circle, and heading cone when the device reports one. */
export function UserLocationDot({ position }: { position: UserPosition }) {
  const circle = useMemo(
    () => circlePolygon(position, Math.min(Math.max(position.accuracy, 5), 2000)),
    [position],
  );
  return (
    <>
      <Source id="user-accuracy" type="geojson" data={circle}>
        <Layer
          id="user-accuracy-fill"
          type="fill"
          beforeId="clusters"
          paint={{ "fill-color": "#1a73e8", "fill-opacity": 0.12 }}
        />
        <Layer
          id="user-accuracy-line"
          type="line"
          beforeId="clusters"
          paint={{ "line-color": "#1a73e8", "line-opacity": 0.35, "line-width": 1 }}
        />
      </Source>
      <Marker longitude={position.lng} latitude={position.lat} anchor="center" style={{ pointerEvents: "none" }}>
        <div className="relative size-6" role="img" aria-label="Your location">
          {position.heading != null && (
            <div
              className="absolute top-1/2 left-1/2 size-0 border-x-[9px] border-b-[18px] border-x-transparent border-b-[#1a73e8]/60"
              style={{ transform: `translate(-50%, -100%) rotate(${position.heading}deg)`, transformOrigin: "50% 100%" }}
            />
          )}
          <div className="absolute inset-1 rounded-full border-[3px] border-white bg-[#1a73e8] shadow-[0_0_0_1px_rgba(0,0,0,0.15),0_1px_4px_rgba(0,0,0,0.3)]" />
        </div>
      </Marker>
    </>
  );
}
