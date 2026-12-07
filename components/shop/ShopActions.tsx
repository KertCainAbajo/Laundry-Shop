"use client";

import { Info, Navigation, Phone } from "lucide-react";
import Link from "next/link";
import type { Shop } from "@/types";
import { directionsHref } from "@/lib/url-state";
import { cn } from "@/lib/utils";

const base =
  "disabled:cursor-not-allowed disabled:opacity-50 inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";
export const primaryAction = cn(base, "bg-primary text-primary-foreground hover:bg-primary/90");
export const secondaryAction = cn(base, "border bg-background text-primary hover:bg-primary/5");

/** Directions · Call · (Details) */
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
  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      {onDirections ? (
        <button type="button" className={primaryAction} onClick={onDirections}>
          <Navigation className="size-4" aria-hidden /> Directions
        </button>
      ) : (
        <Link className={primaryAction} href={directionsHref(shop.id)}>
          <Navigation className="size-4" aria-hidden /> Directions
        </Link>
      )}
      {shop.phone && (
        <a className={secondaryAction} href={`tel:${shop.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${shop.name}, ${shop.phone}`}>
          <Phone className="size-4" aria-hidden /> Call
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
