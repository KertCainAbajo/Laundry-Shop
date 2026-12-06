"use client";

import { Heart } from "lucide-react";
import { useSyncExternalStore } from "react";
import type { Shop } from "@/types";
import { favoritesSnapshot, subscribeStorage, toggleFavorite } from "@/lib/storage";
import { cn } from "@/lib/utils";

export function useIsFavorite(id: string): boolean {
  const raw = useSyncExternalStore(subscribeStorage, favoritesSnapshot, () => "[]");
  return raw.includes(`"id":"${id}"`);
}

export function FavoriteButton({ shop, className }: { shop: Pick<Shop, "id" | "name" | "address" | "lat" | "lng">; className?: string }) {
  const fav = useIsFavorite(shop.id);
  return (
    <button
      type="button"
      onClick={() => toggleFavorite({ id: shop.id, name: shop.name, address: shop.address, lat: shop.lat, lng: shop.lng })}
      aria-pressed={fav}
      aria-label={fav ? `Remove ${shop.name} from favorites` : `Save ${shop.name} to favorites`}
      className={cn(
        "inline-flex size-10 items-center justify-center rounded-full border bg-background hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
        className,
      )}
    >
      <Heart className={cn("size-5", fav ? "fill-red-500 text-red-500" : "text-foreground")} />
    </button>
  );
}
