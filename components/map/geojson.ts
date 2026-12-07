import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";
import type { LatLng, LngLatTuple, MappedShop, PinStatus, Shop } from "@/types";
import { formatPrice } from "@/lib/format";
import { cheapestPerKg } from "@/lib/shops";

export interface ShopFeatureProps {
  id: string;
  name: string;
  status: PinStatus;
  /** "₱25/kg" or "" */
  label: string;
  /** Street-level location only: drawn with the hollow "approximate" pin. */
  approx: boolean;
}

/**
 * Pins at exactly the same spot (e.g. several "approximate" shops placed on one street point)
 * would hide each other: fan them out in a small circle (display only, ~12 m).
 */
export function spreadOverlapping(shops: MappedShop[], radiusM = 12): Map<string, LngLatTuple> {
  const groups = new Map<string, MappedShop[]>();
  for (const s of shops) {
    const key = `${s.lat.toFixed(6)},${s.lng.toFixed(6)}`;
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  const out = new Map<string, LngLatTuple>();
  for (const group of groups.values()) {
    group.forEach((s, i) => {
      if (group.length === 1) return out.set(s.id, [s.lng, s.lat]);
      const a = (2 * Math.PI * i) / group.length;
      const dLat = (radiusM / 111_195) * Math.sin(a);
      const dLng = ((radiusM / 111_195) * Math.cos(a)) / Math.cos((s.lat * Math.PI) / 180);
      out.set(s.id, [s.lng + dLng, s.lat + dLat]);
    });
  }
  return out;
}

export function shopsToGeoJson(shops: MappedShop[], statusOf: (s: Shop) => PinStatus): FeatureCollection<Point, ShopFeatureProps> {
  const positions = spreadOverlapping(shops);
  return {
    type: "FeatureCollection",
    features: shops.map((s) => {
      const kg = cheapestPerKg(s);
      return {
        type: "Feature",
        id: s.id,
        geometry: { type: "Point", coordinates: positions.get(s.id) ?? [s.lng, s.lat] },
        properties: {
          id: s.id,
          name: s.name,
          status: statusOf(s),
          label: kg ? formatPrice(kg.price, kg.unit) : "",
          approx: s.location_quality === "approximate",
        },
      };
    }),
  };
}

/** Approximate circle polygon (accuracy ring). */
export function circlePolygon(center: LatLng, radiusM: number, steps = 48): Feature<Polygon> {
  const coords: LngLatTuple[] = [];
  const dLat = radiusM / 111_195;
  const dLng = dLat / Math.cos((center.lat * Math.PI) / 180);
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    coords.push([center.lng + dLng * Math.cos(a), center.lat + dLat * Math.sin(a)]);
  }
  return { type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [coords] } };
}

export function line(coords: LngLatTuple[]): Feature<LineString> {
  return { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: coords } };
}
