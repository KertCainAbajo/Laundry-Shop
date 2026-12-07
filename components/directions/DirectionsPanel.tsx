"use client";

import { AlertTriangle, ArrowLeft, ExternalLink, MapPin, Navigation, X } from "lucide-react";
import type { MappedShop, RouteResult, RouteStep, TravelMode } from "@/types";
import { arrivalWarning } from "@/lib/arrival";
import { formatDistance, formatDuration } from "@/lib/format";
import { googleMapsDirectionsUrl } from "@/lib/routes";
import { useNow } from "@/hooks/useNow";
import { OpenBadge } from "@/components/shop/OpenBadge";
import { primaryAction, secondaryAction } from "@/components/shop/ShopActions";
import { StepsList } from "./StepsList";
import { TravelModeChips } from "./TravelModeChips";

/** Route preview (PLAN.md 3c): From → To, Walk/Drive, "8 min (650 m)", warning, steps, Start · Google Maps · Close. */
export function DirectionsPanel({
  shop,
  originLabel,
  mode,
  onModeChange,
  route,
  loading,
  error,
  straightLineM,
  activeStepIndex,
  live,
  onStart,
  onClose,
  onStepClick,
}: {
  shop: MappedShop;
  originLabel: string;
  mode: TravelMode;
  onModeChange: (m: TravelMode) => void;
  route: RouteResult | undefined;
  loading: boolean;
  error: Error | null;
  /** Shown when the route request fails. */
  straightLineM: number | null;
  activeStepIndex?: number;
  live: boolean;
  onStart: () => void;
  onClose: () => void;
  onStepClick: (step: RouteStep, index: number) => void;
}) {
  const now = useNow();
  const warning = route && now ? arrivalWarning(shop.hours, now, route.duration_s) : null;
  const gmaps = googleMapsDirectionsUrl(shop, mode);

  return (
    <section aria-label={`Directions to ${shop.name}`} className="flex flex-col gap-4">
      <div className="flex items-start gap-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close directions"
          className="-ml-2 inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ArrowLeft className="size-5" />
        </button>
        <dl className="min-w-0 flex-1 space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <dt className="w-10 shrink-0 text-muted-foreground">From</dt>
            <dd className="flex min-w-0 items-center gap-1.5 truncate">
              <span className="size-2.5 shrink-0 rounded-full bg-[#1a73e8] ring-2 ring-[#1a73e8]/30" aria-hidden />
              {originLabel}
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="w-10 shrink-0 text-muted-foreground">To</dt>
            <dd className="flex min-w-0 items-center gap-1.5 font-medium">
              <MapPin className="size-3.5 shrink-0 text-red-600" aria-hidden />
              <span className="truncate">{shop.name}</span>
            </dd>
          </div>
        </dl>
      </div>

      <TravelModeChips value={mode} onChange={onModeChange} />

      <div aria-live="polite" className="space-y-1">
        {loading && !route && (
          <div className="space-y-2" aria-label="Loading route">
            <div className="h-6 w-40 animate-pulse rounded bg-muted" />
            <div className="h-4 w-52 animate-pulse rounded bg-muted" />
          </div>
        )}
        {route && (
          <p className="text-2xl font-semibold text-[#188038]">
            {formatDuration(route.duration_s)}{" "}
            <span className="text-lg font-normal text-muted-foreground">({formatDistance(route.distance_m)})</span>
          </p>
        )}
        {error && !route && (
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <p className="font-medium">Couldn&apos;t get a route.</p>
            <p>{error.message}</p>
            {straightLineM != null && (
              <p className="mt-1">
                Straight-line distance: <strong>{formatDistance(straightLineM)}</strong>
              </p>
            )}
          </div>
        )}
        <OpenBadge hours={shop.hours} hoursText={shop.hours_text} isBusy={shop.is_busy} />
        {warning && (
          <p className="flex items-start gap-1.5 text-sm text-amber-800">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {warning}
          </p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {!live && (
          <button type="button" className={primaryAction} onClick={onStart} disabled={!route}>
            <Navigation className="size-4" aria-hidden /> Start
          </button>
        )}
        <a className={secondaryAction} href={gmaps} target="_blank" rel="noopener noreferrer">
          <ExternalLink className="size-4" aria-hidden /> Open in Google Maps
        </a>
        <button type="button" className={secondaryAction} onClick={onClose}>
          <X className="size-4" aria-hidden /> Close
        </button>
      </div>

      {route && route.steps.length > 0 && (
        <div>
          <h3 className="mb-1 text-sm font-semibold">Steps</h3>
          <StepsList steps={route.steps} activeIndex={activeStepIndex} onStepClick={onStepClick} />
        </div>
      )}
    </section>
  );
}
