"use client";

import * as maplibregl from "maplibre-gl";

/** Served from public/ (copied by scripts/copy-maplibre-worker.mjs). Must match the installed version. */
export const MAPLIBRE_WORKER_URL = "/maplibre/maplibre-gl-worker.mjs";

if (typeof window !== "undefined") {
  maplibregl.setWorkerUrl(MAPLIBRE_WORKER_URL);
}

export { maplibregl };
