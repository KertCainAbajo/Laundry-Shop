import type { Map as MaplibreMap } from "maplibre-gl";
import type { PinStatus } from "@/types";

export const PIN_COLORS: Record<PinStatus, string> = {
  open: "#16a34a", // green-600
  closed: "#6b7280", // gray-500
  busy: "#ea580c", // orange-600
  unknown: "#2563eb", // blue-600: hours not listed
};

/**
 * Teardrop pin with a washing-machine glyph. 48×60 px drawn at pixelRatio 2 → 24×30 CSS px.
 * Approximate (street-level) locations: white pin with a dashed coloured outline.
 */
function pinSvg(color: string, approx = false): string {
  const body = approx
    ? `fill="#fff" stroke="${color}" stroke-width="3.5" stroke-dasharray="5 3.5"`
    : `fill="${color}" stroke="#fff" stroke-width="3"`;
  const glyphBg = approx ? color : "#fff";
  const glyph = approx ? "#fff" : color;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="60" viewBox="0 0 48 60">
  <path d="M24 57.5C24 57.5 4.5 36.5 4.5 22a19.5 19.5 0 0 1 39 0C43.5 36.5 24 57.5 24 57.5Z" ${body}/>
  <rect x="13" y="10" width="22" height="24" rx="3.5" fill="${glyphBg}"/>
  <line x1="13" y1="17.5" x2="35" y2="17.5" stroke="${glyph}" stroke-width="1.6"/>
  <circle cx="17.3" cy="13.8" r="1.3" fill="${glyph}"/>
  <circle cx="21.3" cy="13.8" r="1.3" fill="${glyph}"/>
  <circle cx="24" cy="25.6" r="5.6" fill="none" stroke="${glyph}" stroke-width="2.4"/>
</svg>`;
}

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image(48, 60);
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

/** Register pin-{status} and pin-{status}-approx (status: open / closed / busy / unknown). Idempotent. */
export async function addPinImages(map: MaplibreMap): Promise<void> {
  await Promise.all(
    (Object.keys(PIN_COLORS) as PinStatus[]).flatMap((status) =>
      [false, true].map(async (approx) => {
        const name = `pin-${status}${approx ? "-approx" : ""}`;
        if (map.hasImage(name)) return;
        const img = await loadSvg(pinSvg(PIN_COLORS[status], approx));
        if (!map.hasImage(name)) map.addImage(name, img, { pixelRatio: 2 });
      }),
    ),
  );
}

/**
 * Hide the base style's own POI icons/labels (shops, cafés…) so laundry pins stand out.
 * OpenFreeMap styles use the OpenMapTiles schema, where these come from the "poi" source-layer
 * (liberty: poi_r1, poi_r7, poi_r20). Transit stops (poi_transit) stay visible — useful for directions.
 */
export function hideBasemapPois(map: MaplibreMap): void {
  for (const layer of map.getStyle().layers ?? []) {
    const sourceLayer = (layer as { "source-layer"?: string })["source-layer"];
    const isPoi = sourceLayer === "poi" || /^poi/i.test(layer.id);
    if (layer.type === "symbol" && isPoi && !/transit/i.test(layer.id)) {
      map.setLayoutProperty(layer.id, "visibility", "none");
    }
  }
}
