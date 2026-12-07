"use client";

import type { GeoJSONSource, Map as MaplibreMap } from "maplibre-gl";
import { useCallback, useMemo, type ReactNode, type Ref } from "react";
import Map, {
  AttributionControl,
  Layer,
  Source,
  type MapLayerMouseEvent,
  type MapRef,
  type ViewStateChangeEvent,
} from "react-map-gl/maplibre";
import type { ExpressionSpecification } from "maplibre-gl";
import type { LatLng, MappedShop, PinStatus, Shop, UserPosition } from "@/types";
import { CLUSTER_PINS, DEFAULT_ZOOM, MAP_ATTRIBUTION, MAP_STYLE_URL } from "@/lib/config";
import { maplibregl } from "@/lib/maplibre";
import { shopsToGeoJson } from "./geojson";
import { addPinImages, hideBasemapPois } from "./pinImages";
import { UserLocationDot } from "./UserLocationDot";

/** pin-open, pin-closed-approx, … (see pinImages.ts). */
const PIN_IMAGE: ExpressionSpecification = ["concat", "pin-", ["get", "status"], ["case", ["get", "approx"], "-approx", ""]];

const SHOP_LAYERS = ["clusters", "shop-pins", "shop-pins-nearest", "shop-pins-active"];

export interface LaundryMapProps {
  ref?: Ref<MapRef>;
  initialCenter: LatLng;
  shops: MappedShop[];
  statusOf: (shop: Shop) => PinStatus;
  selectedId: string | null;
  hoveredId: string | null;
  /** The nearest shop: always drawn full size with a label like "Nearest · 110 m". */
  nearest?: { id: string; label: string } | null;
  user: UserPosition | null;
  /** Extra attribution while a route is shown (e.g. © openrouteservice.org). */
  extraAttribution?: string | null;
  attributionPosition?: "top-right" | "bottom-right";
  onSelectShop: (id: string) => void;
  /** Click on empty map (not a pin or cluster). */
  onMapClick: (at: LatLng) => void;
  /** Fired after the user (not code) pans/zooms. */
  onUserMoveEnd?: (center: LatLng) => void;
  onLoad?: () => void;
  children?: ReactNode;
}

export function LaundryMap({
  ref,
  initialCenter,
  shops,
  statusOf,
  selectedId,
  hoveredId,
  nearest = null,
  user,
  extraAttribution,
  attributionPosition = "bottom-right",
  onSelectShop,
  onMapClick,
  onUserMoveEnd,
  onLoad,
  children,
}: LaundryMapProps) {
  const data = useMemo(() => shopsToGeoJson(shops, statusOf), [shops, statusOf]);
  const activeIds = useMemo(() => [selectedId, hoveredId].filter((x): x is string => !!x), [selectedId, hoveredId]);
  // Shops drawn by a special layer below are left out of the plain pin layer.
  const specialIds = useMemo(() => (nearest ? [...activeIds, nearest.id] : activeIds), [activeIds, nearest]);
  const nearestId = nearest && !activeIds.includes(nearest.id) ? nearest.id : "";

  const handleLoad = useCallback(
    async (e: { target: MaplibreMap }) => {
      const map = e.target;
      hideBasemapPois(map);
      await addPinImages(map);
      // If the style is reloaded later, re-add our images.
      map.on("styleimagemissing", () => void addPinImages(map));
      onLoad?.();
    },
    [onLoad],
  );

  const handleClick = useCallback(
    async (e: MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f) {
        onMapClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
        return;
      }
      if (f.layer.id === "clusters") {
        const source = e.target.getSource("shops") as GeoJSONSource | undefined;
        const clusterId = f.properties?.cluster_id as number | undefined;
        if (!source || clusterId == null) return;
        const zoom = await source.getClusterExpansionZoom(clusterId);
        const [lng, lat] = (f.geometry as GeoJSON.Point).coordinates;
        e.target.easeTo({ center: [lng, lat], zoom: zoom + 0.5, duration: 500 });
        return;
      }
      const id = f.properties?.id as string | undefined;
      if (id) onSelectShop(id);
    },
    [onMapClick, onSelectShop],
  );

  const handleMoveEnd = useCallback(
    (e: ViewStateChangeEvent) => {
      // originalEvent is only set for user gestures, not flyTo/fitBounds.
      if (!("originalEvent" in e) || !e.originalEvent) return;
      const c = e.target.getCenter();
      onUserMoveEnd?.({ lat: c.lat, lng: c.lng });
    },
    [onUserMoveEnd],
  );

  const customAttribution = [MAP_ATTRIBUTION, ...(extraAttribution ? [extraAttribution] : [])];

  return (
    <Map
      ref={ref}
      mapLib={maplibregl}
      initialViewState={{ longitude: initialCenter.lng, latitude: initialCenter.lat, zoom: DEFAULT_ZOOM }}
      mapStyle={MAP_STYLE_URL}
      style={{ position: "absolute", inset: 0 }}
      attributionControl={false}
      interactiveLayerIds={SHOP_LAYERS}
      onLoad={handleLoad}
      onClick={handleClick}
      onMoveEnd={handleMoveEnd}
      cursor="auto"
      dragRotate={false}
      touchPitch={false}
      maxZoom={19}
    >
      {/* Remount when the text or position changes: the control reads its options once. */}
      <AttributionControl
        key={`${attributionPosition}|${extraAttribution ?? ""}`}
        position={attributionPosition}
        compact={false}
        customAttribution={customAttribution}
      />

      <Source id="shops" type="geojson" data={data} cluster={CLUSTER_PINS} clusterRadius={48} clusterMaxZoom={14} promoteId="id">
        <Layer
          id="clusters"
          type="circle"
          filter={["has", "point_count"]}
          paint={{
            "circle-color": "#1a6fe0",
            "circle-opacity": 0.9,
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 3,
            "circle-radius": ["step", ["get", "point_count"], 16, 10, 20, 30, 26],
          }}
        />
        <Layer
          id="cluster-count"
          type="symbol"
          filter={["has", "point_count"]}
          layout={{
            "text-field": ["get", "point_count_abbreviated"],
            "text-font": ["Noto Sans Bold"],
            "text-size": 13,
            "text-allow-overlap": true,
          }}
          paint={{ "text-color": "#ffffff" }}
        />
        <Layer
          id="shop-pins"
          type="symbol"
          filter={["all", ["!", ["has", "point_count"]], ["!", ["in", ["get", "id"], ["literal", specialIds]]]]}
          layout={{
            "icon-image": PIN_IMAGE,
            "icon-anchor": "bottom",
            // Smaller pins when zoomed out over the whole city, full size up close.
            "icon-size": ["interpolate", ["linear"], ["zoom"], 10, 0.55, 13, 0.8, 15, 1],
            "icon-allow-overlap": true,
            "text-field": ["step", ["zoom"], "", 14, ["get", "label"]],
            "text-font": ["Noto Sans Bold"],
            "text-size": 11,
            "text-anchor": "top",
            "text-offset": [0, 0.2],
            "text-optional": true,
          }}
          paint={{ "text-color": "#1f2937", "text-halo-color": "#ffffff", "text-halo-width": 1.5 }}
        />
        {/* Nearest shop: full size at every zoom and labelled, so it stands out among the rest. */}
        <Layer
          id="shop-pins-nearest"
          type="symbol"
          filter={["all", ["!", ["has", "point_count"]], ["==", ["get", "id"], nearestId]]}
          layout={{
            "icon-image": PIN_IMAGE,
            "icon-anchor": "bottom",
            "icon-size": 1.2,
            "icon-allow-overlap": true,
            "text-field": nearest?.label ?? "",
            "text-font": ["Noto Sans Bold"],
            "text-size": 12,
            "text-anchor": "top",
            "text-offset": [0, 0.2],
            "text-allow-overlap": true,
          }}
          paint={{ "text-color": "#1d4ed8", "text-halo-color": "#ffffff", "text-halo-width": 2 }}
        />
        {/* Selected / hovered pin: bigger, on top, always labelled. */}
        <Layer
          id="shop-pins-active"
          type="symbol"
          filter={["all", ["!", ["has", "point_count"]], ["in", ["get", "id"], ["literal", activeIds]]]}
          layout={{
            "icon-image": PIN_IMAGE,
            "icon-anchor": "bottom",
            "icon-size": ["case", ["==", ["get", "id"], selectedId ?? ""], 1.45, 1.25],
            "icon-allow-overlap": true,
            "text-field": ["get", "label"],
            "text-font": ["Noto Sans Bold"],
            "text-size": 12,
            "text-anchor": "top",
            "text-offset": [0, 0.2],
            "text-allow-overlap": true,
            "symbol-sort-key": 1,
          }}
          paint={{ "text-color": "#111827", "text-halo-color": "#ffffff", "text-halo-width": 2 }}
        />
      </Source>

      {children}

      {user && <UserLocationDot position={user} />}
    </Map>
  );
}
