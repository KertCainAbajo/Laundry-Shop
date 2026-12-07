"use client";

import { ExternalLink, Info, Map as MapIcon, Navigation, Phone } from "lucide-react";
import Link from "next/link";
import { isMapped, type Shop } from "@/types";
import { splitPhones, telHref } from "@/lib/format";
import { googleMapsDirectionsUrl, googleMapsSearchUrl } from "@/lib/routes";
import { directionsHref } from "@/lib/url-state";
import { cn } from "@/lib/utils";

const base =
  "disabled:cursor-not-allowed disabled:opacity-50 inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
export const primaryAction = cn(base, "bg-primary text-primary-foreground hover:bg-primary/90");
export const secondaryAction = cn(base, "border bg-background text-primary hover:bg-primary/5");

/**
 * Directions · Call · Google Maps · Facebook · (Details).
 * Shops listed without a location get no in-app directions; "Google Maps" then searches by name.
 */
export function ShopActions({
  shop,
  onDirections,
  onDetails,
  className,
}: {
  shop: Shop;
  /** In-app directions on the map page; when absent, links to /?directions=… */
  onDirections?: () => void;
  onDetails?: () => void;
  className?: string;
}) {
  const mapped = isMapped(shop);
  const phone = splitPhones(shop.phone)[0];
  const external = { target: "_blank", rel: "noopener noreferrer" } as const;
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {mapped &&
        (onDirections ? (
          <button type="button" className={primaryAction} onClick={onDirections}>
            <Navigation className="size-4" aria-hidden /> Directions
          </button>
        ) : (
          <Link className={primaryAction} href={directionsHref(shop.id)}>
            <Navigation className="size-4" aria-hidden /> Directions
          </Link>
        ))}
      {phone && (
        <a className={mapped ? secondaryAction : primaryAction} href={telHref(phone)} aria-label={`Call ${shop.name}, ${phone}`}>
          <Phone className="size-4" aria-hidden /> Call
        </a>
      )}
      <a
        className={secondaryAction}
        href={mapped ? googleMapsDirectionsUrl(shop, "walk") : googleMapsSearchUrl(shop)}
        {...external}
        aria-label={mapped ? `Directions to ${shop.name} in Google Maps (opens a new tab)` : `Search for ${shop.name} in Google Maps (opens a new tab)`}
      >
        <MapIcon className="size-4" aria-hidden /> Google Maps
      </a>
      {shop.facebook_url && (
        <a className={secondaryAction} href={shop.facebook_url} {...external} aria-label={`${shop.name} on Facebook (opens a new tab)`}>
          <ExternalLink className="size-4" aria-hidden /> Facebook
        </a>
      )}
      {onDetails && (
        <button type="button" className={secondaryAction} onClick={onDetails}>
          <Info className="size-4" aria-hidden /> Details
        </button>
      )}
    </div>
  );
}
