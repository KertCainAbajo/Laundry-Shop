import type { Feature, FeatureCollection, LineString, Point, Polygon } from "geojson";
import type { LatLng, LngLatTuple, PinStatus, Shop } from "@/types";
import { formatPrice } from "@/lib/format";
import { cheapestPerKg } from "@/lib/shops";

export interface ShopFeatureProps {
  id: string;
  name: string;
  status: PinStatus;
  /** "₱25/kg" or "" */
  label: string;
}

export function shopsToGeoJson(shops: Shop[], statusOf: (s: Shop) => PinStatus): FeatureCollection<Point, ShopFeatureProps> {
  return {
    type: "FeatureCollection",
    features: shops.map((s) => {
      const kg = cheapestPerKg(s);
      return {
        type: "Feature",
        id: s.id,
        geometry: { type: "Point", coordinates: [s.lng, s.lat] },
        properties: { id: s.id, name: s.name, status: statusOf(s), label: kg ? formatPrice(kg.price, kg.unit) : "" },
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
