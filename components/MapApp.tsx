"use client";

import { ArrowLeft, Heart } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { MapRef } from "react-map-gl/maplibre";
import { isMapped, RADIUS_OPTIONS, type LatLng, type MappedShop, type RouteStep, type Shop, type TravelMode, type UserPosition } from "@/types";
import {
  DEFAULT_CENTER,
  DEFAULT_CENTER_NAME,
  DEFAULT_ZOOM,
  ORS_ATTRIBUTION,
  OSRM_ATTRIBUTION,
  SERVICE_AREA_NAME,
  SERVICE_AREA_RADIUS_M,
} from "@/lib/config";
import { boundsOf, haversine, latLngToTuple } from "@/lib/geo";
import { countActiveFilters, DEFAULT_FILTERS, parseAt } from "@/lib/url-state";
import { useSearchParams } from "next/navigation";
import { filterShops, nearestOpenShop, pinStatus } from "@/lib/shops";
import { formatKm } from "@/lib/format";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useIsDesktop } from "@/hooks/useMediaQuery";
import { useLiveNavigation } from "@/hooks/useLiveNavigation";
import { useNearbyShops } from "@/hooks/useNearbyShops";
import { useNow } from "@/hooks/useNow";
import { useRoute } from "@/hooks/useRoute";
import { useShop } from "@/hooks/useShop";
import { useSimulatedPosition } from "@/hooks/useSimulatedPosition";
import { useUrlState } from "@/hooks/useUrlState";
import { useWakeLock } from "@/hooks/useWakeLock";
import { useWatchPosition } from "@/hooks/useWatchPosition";
import { LaundryMap } from "./map/LaundryMap";
import { MyLocationButton, NearestOpenButton, SearchAreaButton } from "./map/MapControls";
import { ArrivedCard } from "./directions/ArrivedCard";
import { DevSimControls } from "./directions/DevSimControls";
import { DirectionsPanel } from "./directions/DirectionsPanel";
import { LiveNavBar } from "./directions/LiveNavBar";
import { NextTurnBanner } from "./directions/NextTurnBanner";
import { RouteLine } from "./directions/RouteLine";
import { ShopDetails } from "./shop/ShopDetails";
import { ShopPreviewCard } from "./shop/ShopPreviewCard";
import { BottomSheet, type SheetSnap } from "./BottomSheet";
import { FilterChips } from "./FilterChips";
import { LocationBanner } from "./LocationBanner";
import { MoreFiltersDialog } from "./MoreFiltersDialog";
import { SavedPlacesButton } from "./SavedPlacesButton";
import { SearchBar } from "./SearchBar";
import { ShopList } from "./ShopList";
import { SidePanel } from "./SidePanel";

const NO_ORIGIN = new Error("Turn on location or tap the map to set where you're starting from.");
const EPOCH = new Date(0);

export function MapApp() {
  const isDesktop = useIsDesktop();
  const geo = useGeolocation();
  const { filters, setFilters, directions, setDirections } = useUrlState();
  const now = useNow();
  const nowDate = now ?? EPOCH;
  const mapRef = useRef<MapRef>(null);

  const [mapLoaded, setMapLoaded] = useState(false);
  const [manualLocation, setManualLocation] = useState<UserPosition | null>(null);
  const searchParams = useSearchParams();
  // ?at=lat,lng (from a saved place) sets the initial search point.
  const [initialAt] = useState(() => parseAt(searchParams));
  const [searchCenter, setSearchCenter] = useState<LatLng | null>(initialAt);
  const [pannedCenter, setPannedCenter] = useState<LatLng | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [panelView, setPanelView] = useState<"list" | "details">("list");
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>("peek");
  const [moreOpen, setMoreOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [routeOrigin, setRouteOrigin] = useState<LatLng | null>(null);
  const [arrivedDismissed, setArrivedDismissed] = useState(false);
  const [simulate, setSimulate] = useState(false);
  const [simOffset, setSimOffset] = useState(0);

  // ---- Location -------------------------------------------------------------------------
  const userPos: UserPosition | null = geo.position ?? manualLocation;
  const geoSettled = geo.status !== "idle" && geo.status !== "locating";
  const locationOff = !geo.position && geoSettled;
  /** v1 is Davao-only: if you're outside the service area we still search Davao. */
  const userInArea = !!userPos && haversine(userPos, DEFAULT_CENTER) <= SERVICE_AREA_RADIUS_M;
  /** Where we search: explicit (search area / saved place) → you (in Davao) → Davao center. */
  const center =
    searchCenter ?? (userInArea ? userPos : userPos || geoSettled ? DEFAULT_CENTER : null);

  const flashNotice = useCallback((msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice((n) => (n === msg ? null : n)), 4000);
  }, []);

  // ---- Shops ----------------------------------------------------------------------------
  const nearby = useNearbyShops(center, filters.radius);
  const allShops = useMemo(() => nearby.data ?? [], [nearby.data]);
  const shopsById = useMemo(() => new Map(allShops.map((s) => [s.id, s])), [allShops]);

  // Shops with coordinates get a pin and a distance; the rest are listed under "Location not mapped".
  const mappedShops = useMemo(() => allShops.filter(isMapped), [allShops]);
  const unmappedShops = useMemo(() => allShops.filter((s) => !isMapped(s)), [allShops]);

  const visibleShops = useMemo(() => {
    const list = filterShops(mappedShops, filters, nowDate);
    if (!userPos) return list;
    // Straight-line (Haversine) distance from *you*, even after "Search this area".
    return list
      .map((s) => ({ ...s, distance_m: haversine(userPos, s) }))
      .sort((a, b) => (a.distance_m ?? 0) - (b.distance_m ?? 0));
  }, [mappedShops, filters, nowDate, userPos]);

  const visibleUnmapped = useMemo(
    () => filterShops(unmappedShops, filters, nowDate).sort((a, b) => a.name.localeCompare(b.name)),
    [unmappedShops, filters, nowDate],
  );

  // visibleShops is sorted nearest first (from you, or from the map centre without location).
  const nearestPin = useMemo(() => {
    const s = visibleShops[0];
    if (!s) return null;
    return { id: s.id, label: s.distance_m != null ? `Nearest · ${formatKm(s.distance_m)}` : "Nearest" };
  }, [visibleShops]);

  const minuteKey = Math.floor(nowDate.getTime() / 60_000);
  const statusOf = useCallback(
    (s: Shop) => pinStatus(s, new Date(minuteKey * 60_000)),
    [minuteKey],
  );

  // ---- Directions -----------------------------------------------------------------------
  const dirShopKnown = directions ? shopsById.get(directions.shopId) : undefined;
  const dirShopQuery = useShop(directions?.shopId ?? null, dirShopKnown);
  const dirShopAny = dirShopKnown ?? dirShopQuery.data ?? null;
  /** Directions need coordinates: a shop listed without a location can't be routed to. */
  const dirShop = dirShopAny && isMapped(dirShopAny) ? dirShopAny : null;
  const mode: TravelMode = directions?.mode ?? "walk";
  const origin: LatLng | null = routeOrigin ?? userPos;

  const route = useRoute(
    directions && dirShop && origin ? { shopId: dirShop.id, destination: dirShop, mode, origin } : null,
  );
  const routeData = route.data;

  const watch = useWatchPosition(live && !simulate);
  const simPos = useSimulatedPosition({
    enabled: live && simulate,
    coordinates: routeData?.coordinates ?? null,
    offsetM: simOffset,
  });
  const livePos = simPos ?? watch.position ?? userPos;
  const shownUser = live ? livePos : userPos;

  const onReroute = useCallback((p: UserPosition) => {
    setRouteOrigin({ lat: p.lat, lng: p.lng });
    setSimOffset(0);
  }, []);
  const nav = useLiveNavigation({ active: live, route: routeData ?? null, position: livePos, destination: dirShop, onReroute });
  useWakeLock(live);

  const selectedShop = (selectedId && (shopsById.get(selectedId) ?? (dirShop?.id === selectedId ? dirShop : undefined))) || null;

  // ---- Camera ---------------------------------------------------------------------------
  const flewToUser = useRef(false);
  useEffect(() => {
    if (!mapLoaded || !initialAt) return;
    flewToUser.current = true; // don't jump away from the saved place when GPS arrives
    mapRef.current?.jumpTo({ center: [initialAt.lng, initialAt.lat], zoom: DEFAULT_ZOOM });
  }, [mapLoaded, initialAt]);
  // On open: once shops load, fit the map so every pin (and you, if you're in Davao) is visible.
  useEffect(() => {
    if (!mapLoaded || flewToUser.current || directions || !nearby.data) return;
    flewToUser.current = true;
    const pts = nearby.data.filter(isMapped).map((s) => latLngToTuple(s));
    if (userPos && userInArea) pts.push(latLngToTuple(userPos));
    const map = mapRef.current;
    if (!map || pts.length === 0) return;
    if (pts.length === 1) {
      map.flyTo({ center: pts[0], zoom: DEFAULT_ZOOM, duration: 900 });
      return;
    }
    map.fitBounds(boundsOf(pts), {
      padding: isDesktop ? 60 : { top: 140, bottom: 140, left: 30, right: 30 },
      maxZoom: 16,
      duration: 900,
    });
  }, [mapLoaded, nearby.data, directions, userPos, userInArea, isDesktop]);

  const routeKey = routeData ? `${directions?.shopId}:${mode}:${route.dataUpdatedAt}` : null;
  const fittedKey = useRef<string | null>(null);
  useEffect(() => {
    if (!mapLoaded || live || !routeData || !routeKey || fittedKey.current === routeKey) return;
    fittedKey.current = routeKey;
    const vh = window.innerHeight;
    mapRef.current?.fitBounds(boundsOf(routeData.coordinates), {
      padding: isDesktop ? 80 : { top: 90, bottom: Math.round(vh * 0.5) + 24, left: 40, right: 40 },
      maxZoom: 17,
      duration: 800,
    });
  }, [mapLoaded, live, routeData, routeKey, isDesktop]);

  useEffect(() => {
    if (!live || !livePos || !mapLoaded) return;
    mapRef.current?.easeTo({
      center: [livePos.lng, livePos.lat],
      zoom: Math.max(mapRef.current.getZoom(), 17),
      padding: { top: 140, bottom: 180, left: 0, right: 0 },
      duration: 700,
    });
  }, [live, livePos, mapLoaded]);

  // ---- Actions --------------------------------------------------------------------------
  const flyTo = useCallback((p: LatLng, zoom?: number) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({ center: [p.lng, p.lat], zoom: Math.max(zoom ?? map.getZoom(), 15), duration: 700 });
  }, []);

  const selectShop = useCallback(
    (id: string, opts: { fly?: boolean; details?: boolean } = {}) => {
      setSelectedId(id);
      const shop = shopsById.get(id);
      if (opts.fly && shop && isMapped(shop)) flyTo(shop, 16);
      if (isDesktop || opts.details) {
        setPanelView("details");
        if (!isDesktop) setSheetSnap("full");
      } else {
        setPanelView("list");
        setSheetSnap("peek");
      }
    },
    [flyTo, isDesktop, shopsById],
  );

  const clearSelection = useCallback(() => {
    setSelectedId(null);
    setPanelView("list");
  }, []);

  const startDirections = useCallback(
    (shop: MappedShop) => {
      setRouteOrigin(null);
      setLive(false);
      setSelectedId(shop.id);
      setPanelView("list");
      setSheetSnap("half");
      setDirections({ shopId: shop.id, mode: directions?.shopId === shop.id ? mode : "walk" });
      if (!userPos && geoSettled) flashNotice(NO_ORIGIN.message);
    },
    [directions?.shopId, flashNotice, geoSettled, mode, setDirections, userPos],
  );

  const closeDirections = useCallback(() => {
    setLive(false);
    setSimulate(false);
    setSimOffset(0);
    setRouteOrigin(null);
    setDirections(null);
    setSheetSnap("peek");
    mapRef.current?.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 300 });
  }, [setDirections]);

  const startLive = useCallback(() => {
    setArrivedDismissed(false);
    setLive(true);
    setSheetSnap("peek");
  }, []);

  const endLive = useCallback(() => {
    setLive(false);
    setSimulate(false);
    setSimOffset(0);
    mapRef.current?.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 300 });
  }, []);

  const handleMapClick = useCallback(
    (at: LatLng) => {
      if (live) return;
      if (selectedId && !directions) {
        clearSelection();
        return;
      }
      if (!geo.position && geoSettled) {
        setManualLocation({ ...at, accuracy: 0, heading: null, speed: null, timestamp: 0 });
        setSearchCenter(null);
        setPannedCenter(null);
      }
    },
    [clearSelection, directions, geo.position, geoSettled, live, selectedId],
  );

  const handleUserMoveEnd = useCallback((c: LatLng) => setPannedCenter(c), []);

  const showSearchArea =
    !directions &&
    !live &&
    !!pannedCenter &&
    !!center &&
    haversine(pannedCenter, center) > Math.max(250, Math.min(filters.radius, 3000) * 0.35);

  const searchThisArea = () => {
    if (!pannedCenter) return;
    setSearchCenter(pannedCenter);
    setPannedCenter(null);
  };

  const goToMyLocation = () => {
    if (userPos) flyTo(userPos, Math.max(DEFAULT_ZOOM, mapRef.current?.getZoom() ?? 0));
    setSearchCenter(null);
    setPannedCenter(null);
    geo.request(); // ask again if denied, or refresh the fix
  };

  const nearestOpen = () => {
    const pool = userPos ? mappedShops.map((s) => ({ ...s, distance_m: haversine(userPos, s) })) : mappedShops;
    const shop = nearestOpenShop(pool, nowDate);
    if (!shop) {
      flashNotice("No open shops nearby right now. Try a bigger radius.");
      return;
    }
    startDirections(shop);
  };

  const onStepClick = (step: RouteStep) => flyTo({ lng: step.location[0], lat: step.location[1] }, 17);

  // Escape: close preview / details / directions preview.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || (e.target as HTMLElement)?.closest?.("[role=dialog]")) return;
      if (live) return;
      if (directions) closeDirections();
      else if (selectedId) clearSelection();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [clearSelection, closeDirections, directions, live, selectedId]);

  // ---- Derived UI bits ------------------------------------------------------------------
  const activeFilterCount = countActiveFilters(filters) + (filters.q ? 1 : 0);
  const nextRadius = RADIUS_OPTIONS.find((r) => r > filters.radius) ?? null;
  const moreCount =
    (filters.maxPerKg != null ? 1 : 0) + (filters.dropoff ? 1 : 0) + (filters.under30 ? 1 : 0) + (filters.ironing ? 1 : 0);
  // While we're still finding the user's location, show "loading", not "turn on location".
  const routeError = !origin ? (geoSettled ? NO_ORIGIN : null) : (route.error ?? dirShopQuery.error ?? null);
  const straightLineM = origin && dirShop ? haversine(origin, dirShop) : null;
  const fallbackLine = !routeData && route.isError && origin && dirShop ? [latLngToTuple(origin), latLngToTuple(dirShop)] : null;
  const extraAttribution =
    routeData?.provider === "openrouteservice" ? ORS_ATTRIBUTION : routeData?.provider === "osrm" ? OSRM_ATTRIBUTION : null;
  const originLabel = geo.position ? "Your location" : manualLocation ? "Pinned location" : "Not set";
  const nextStep = nav && nav.progress && routeData && nav.progress.nextStepIndex >= 0 ? routeData.steps[nav.progress.nextStepIndex] : null;
  const showArrived = live && nav?.arrived && !arrivedDismissed && dirShop;

  const header = (
    <>
      <SearchBar
        value={filters.q}
        onChange={(q) => setFilters({ q })}
        trailing={
          <>
            <SavedPlacesButton
              current={userPos}
              onPick={(p) => {
                setSearchCenter(p);
                setPannedCenter(null);
                flyTo(p, DEFAULT_ZOOM);
              }}
            />
            <Link
              href="/favorites"
              aria-label="Favorites"
              title="Favorites"
              className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <Heart className="size-5" />
            </Link>
          </>
        }
      />
      <FilterChips filters={filters} onChange={setFilters} onMoreFilters={() => setMoreOpen(true)} moreCount={moreCount} />
    </>
  );

  const list = (
    <ShopList
      shops={visibleShops}
      unmapped={visibleUnmapped}
      distanceFrom={userPos ? null : DEFAULT_CENTER_NAME}
      loading={!center || (nearby.isPending && nearby.fetchStatus !== "idle")}
      error={nearby.error}
      radius={filters.radius}
      hasFilters={activeFilterCount - (filters.radius !== DEFAULT_FILTERS.radius ? 1 : 0) > 0}
      selectedId={selectedId}
      onSelect={(s) => selectShop(s.id, { fly: true, details: true })}
      onHover={isDesktop ? setHoveredId : undefined}
      onRetry={() => void nearby.refetch()}
      onWiderRadius={nextRadius ? () => setFilters({ radius: nextRadius }) : null}
      onClearFilters={() => setFilters({ ...DEFAULT_FILTERS, radius: filters.radius })}
    />
  );

  const directionsPanel = directions && dirShop && (
    <DirectionsPanel
      shop={dirShop}
      originLabel={originLabel}
      mode={mode}
      onModeChange={(m) => setDirections({ shopId: dirShop.id, mode: m })}
      route={routeData}
      loading={route.isFetching || (!origin && !geoSettled)}
      error={routeError}
      straightLineM={straightLineM}
      activeStepIndex={nav?.progress?.nextStepIndex}
      live={live}
      onStart={startLive}
      onClose={closeDirections}
      onStepClick={onStepClick}
    />
  );

  const directionsLoading = directions && !dirShop && (
    <div className="space-y-3 p-4" aria-busy="true">
      {dirShopAny && !dirShop ? (
        <>
          <p className="text-sm">
            <strong>{dirShopAny.name}</strong> is listed without a map location, so directions aren&apos;t available.
            Call ahead to ask where it is.
          </p>
          <button type="button" className="rounded-full border px-3 py-1.5 text-sm" onClick={closeDirections}>
            Back to the map
          </button>
        </>
      ) : dirShopQuery.error || (dirShopQuery.isFetched && !dirShopQuery.data) ? (
        <>
          <p className="text-sm">That shop couldn&apos;t be found.</p>
          <button type="button" className="rounded-full border px-3 py-1.5 text-sm" onClick={closeDirections}>
            Back to the map
          </button>
        </>
      ) : (
        <>
          <div className="h-5 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-64 animate-pulse rounded bg-muted" />
        </>
      )}
    </div>
  );

  const details = selectedShop && (
    <div className="p-4">
      <button
        type="button"
        onClick={clearSelection}
        className="mb-3 -ml-2 inline-flex h-9 items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <ArrowLeft className="size-4" aria-hidden /> Back to list
      </button>
      <ShopDetails
        shop={selectedShop}
        onDirections={isMapped(selectedShop) ? () => startDirections(selectedShop) : undefined}
      />
    </div>
  );

  const panelBody = directions ? (
    <div className="p-4">{directionsPanel || directionsLoading}</div>
  ) : panelView === "details" && details ? (
    details
  ) : (
    list
  );

  const map = (
    <LaundryMap
      ref={mapRef}
      initialCenter={DEFAULT_CENTER}
      shops={visibleShops}
      statusOf={statusOf}
      selectedId={directions?.shopId ?? selectedId}
      hoveredId={hoveredId}
      nearest={directions ? null : nearestPin}
      user={shownUser}
      extraAttribution={extraAttribution}
      attributionPosition={isDesktop ? "bottom-right" : "top-right"}
      onSelectShop={(id) => (directions ? undefined : selectShop(id))}
      onMapClick={handleMapClick}
      onUserMoveEnd={handleUserMoveEnd}
      onLoad={() => setMapLoaded(true)}
    >
      {routeData ? (
        <RouteLine remaining={nav?.remaining ?? routeData.coordinates} walked={nav?.walked} />
      ) : fallbackLine ? (
        <RouteLine remaining={fallbackLine} dashed />
      ) : null}
    </LaundryMap>
  );

  const liveOverlays = live && routeData && nav?.progress && (
    <>
      <div className="pointer-events-none absolute inset-x-3 top-3 z-20 mx-auto max-w-md">
        <NextTurnBanner step={nextStep} distanceM={nav.progress.distanceToNextStep} rerouting={route.isFetching} />
      </div>
      <div className="pointer-events-none absolute inset-x-3 bottom-3 z-20 mx-auto max-w-md space-y-2" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
        {showArrived && dirShop ? (
          <ArrivedCard
            shop={dirShop}
            onDone={() => {
              setArrivedDismissed(true);
              endLive();
              closeDirections();
            }}
          />
        ) : (
          <LiveNavBar remainingS={nav.progress.remainingDuration} remainingM={nav.progress.remainingDistance} onEnd={endLive} />
        )}
      </div>
    </>
  );

  const devTools = live && (
    <div className="pointer-events-none absolute top-52 right-3 z-20 w-44">
      <DevSimControls
        simulate={simulate}
        onSimulateChange={setSimulate}
        offRoute={simOffset !== 0}
        onToggleOffRoute={() => setSimOffset((o) => (o === 0 ? 80 : 0))}
      />
    </div>
  );

  const banners = (
    <>
      {locationOff && !live && (
        <LocationBanner status={geo.status} onRetry={geo.request} manualSet={!!manualLocation} fallbackName={DEFAULT_CENTER_NAME} />
      )}
      {userPos && !userInArea && !live && (
        <p role="status" className="pointer-events-auto rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-950 shadow-md ring-1 ring-sky-200">
          Laundry Shop Finder covers <strong>{SERVICE_AREA_NAME}</strong> for now — showing shops there.
        </p>
      )}
      {notice && (
        <p role="status" className="pointer-events-auto rounded-full bg-gray-900 px-4 py-2 text-center text-sm text-white shadow-lg">
          {notice}
        </p>
      )}
      {showSearchArea && (
        <div className="flex justify-center">
          <SearchAreaButton onClick={searchThisArea} loading={nearby.isFetching} />
        </div>
      )}
    </>
  );

  const moreFilters = (
    <MoreFiltersDialog open={moreOpen} onOpenChange={setMoreOpen} filters={filters} onApply={(d) => setFilters(d)} />
  );

  // ---- Desktop --------------------------------------------------------------------------
  if (isDesktop) {
    return (
      <div className="flex h-dvh w-full overflow-hidden">
        <SidePanel header={directions ? null : header}>{panelBody}</SidePanel>
        <main className="relative min-w-0 flex-1">
          <h1 className="sr-only">Laundry Shop Finder map</h1>
          {map}
          <div className="pointer-events-none absolute inset-x-0 top-3 z-10 mx-auto flex max-w-md flex-col gap-2 px-3">
            {!live && banners}
          </div>
          {!live && (
            <div className="pointer-events-none absolute right-3 bottom-10 z-10 flex flex-col items-end gap-3">
              <MyLocationButton onClick={goToMyLocation} active={!!geo.position} />
            </div>
          )}
          {!live && !directions && (
            <div className="pointer-events-none absolute bottom-8 left-1/2 z-10 -translate-x-1/2">
              <NearestOpenButton onClick={nearestOpen} disabled={mappedShops.length === 0} />
            </div>
          )}
          {liveOverlays}
          {devTools}
        </main>
        {moreFilters}
      </div>
    );
  }

  // ---- Phone ----------------------------------------------------------------------------
  const showPreview = !directions && !live && selectedShop && panelView === "list";
  // Phone stacking, top to bottom: search + chips → attribution (must stay visible) → banners.
  const attribTop = live ? 150 : directions ? 8 : 118;
  const sheetTitle = directions
    ? "Directions"
    : panelView === "details" && selectedShop
      ? selectedShop.name
      : nearby.data
        ? `${visibleShops.length + visibleUnmapped.length} laundry ${visibleShops.length + visibleUnmapped.length === 1 ? "shop" : "shops"}`
        : "Laundry shops nearby";

  return (
    <main
      className="relative h-dvh w-full overflow-hidden"
      style={{ ["--attrib-top" as string]: `${attribTop}px` }}
    >
      <h1 className="sr-only">Laundry Shop Finder map</h1>
      {map}

      {!live && !directions && (
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 space-y-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div className="pointer-events-auto">{header}</div>
        </div>
      )}
      {!live && (
        <div
          className="pointer-events-none absolute inset-x-0 z-10 flex flex-col gap-2 px-3"
          style={{ top: attribTop + 44 }}
        >
          {banners}
        </div>
      )}

      {!live && !showPreview && sheetSnap === "peek" && (
        <div className="pointer-events-none absolute inset-x-3 z-10 flex items-end justify-between" style={{ bottom: 116 }}>
          {!directions ? <NearestOpenButton onClick={nearestOpen} disabled={mappedShops.length === 0} /> : <span />}
          <MyLocationButton onClick={goToMyLocation} active={!!geo.position} />
        </div>
      )}

      {showPreview && selectedShop && (
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-30" style={{ marginBottom: "env(safe-area-inset-bottom)" }}>
          <ShopPreviewCard
            shop={selectedShop}
            onClose={clearSelection}
            onDirections={isMapped(selectedShop) ? () => startDirections(selectedShop) : undefined}
            onDetails={() => selectShop(selectedShop.id, { details: true })}
          />
        </div>
      )}

      {!live && !showPreview && (
        <BottomSheet snap={sheetSnap} onSnapChange={setSheetSnap} title={sheetTitle}>
          {panelBody}
        </BottomSheet>
      )}

      {liveOverlays}
      {devTools}
      {moreFilters}
    </main>
  );
}
