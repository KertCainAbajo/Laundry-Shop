"use client";

import { AlertCircle, SearchX } from "lucide-react";
import { ANY_RADIUS, type Shop } from "@/types";
import { formatDistance } from "@/lib/format";
import { ShopCard, ShopCardSkeleton } from "./shop/ShopCard";

export function ShopList({
  shops,
  loading,
  error,
  radius,
  hasFilters,
  selectedId,
  onSelect,
  onHover,
  onRetry,
  onWiderRadius,
  onClearFilters,
}: {
  shops: Shop[];
  loading: boolean;
  error: Error | null;
  radius: number;
  hasFilters: boolean;
  selectedId: string | null;
  onSelect: (shop: Shop) => void;
  onHover?: (id: string | null) => void;
  onRetry: () => void;
  onWiderRadius: (() => void) | null;
  onClearFilters: () => void;
}) {
  if (loading) {
    return (
      <div aria-busy="true" aria-label="Loading nearby shops">
        {Array.from({ length: 4 }, (_, i) => (
          <ShopCardSkeleton key={i} />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div role="alert" className="m-4 space-y-2 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900">
        <p className="flex items-center gap-2 font-semibold">
          <AlertCircle className="size-4" aria-hidden /> Couldn&apos;t load shops
        </p>
        <p className="break-words">{error.message}</p>
        <button type="button" onClick={onRetry} className="rounded-full border border-red-300 bg-white px-3 py-1.5 font-medium hover:bg-red-100">
          Try again
        </button>
      </div>
    );
  }
  if (shops.length === 0) {
    return (
      <div className="m-4 space-y-3 text-center text-sm">
        <SearchX className="mx-auto size-8 text-muted-foreground" aria-hidden />
        <p className="font-medium">
          {hasFilters
            ? "No shops match these filters."
            : radius >= ANY_RADIUS
              ? "No laundry shops listed in this area yet."
              : `No laundry shops within ${formatDistance(radius)} — try a bigger radius`}
        </p>
        <div className="flex justify-center gap-2">
          {hasFilters && (
            <button type="button" onClick={onClearFilters} className="rounded-full border px-3 py-1.5 font-medium hover:bg-muted">
              Clear filters
            </button>
          )}
          {onWiderRadius && (
            <button type="button" onClick={onWiderRadius} className="rounded-full bg-primary px-3 py-1.5 font-medium text-primary-foreground hover:bg-primary/90">
              Search a bigger area
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <>
      <p className="px-4 pt-2 text-xs text-muted-foreground" aria-live="polite">
        {shops.length} {shops.length === 1 ? "shop" : "shops"} · nearest first
      </p>
      <ul className="divide-y">
        {shops.map((s) => (
          <li key={s.id}>
            <ShopCard shop={s} selected={s.id === selectedId} onSelect={onSelect} onHover={onHover} />
          </li>
        ))}
      </ul>
    </>
  );
}
