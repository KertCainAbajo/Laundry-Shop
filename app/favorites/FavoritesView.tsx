"use client";

import { ArrowLeft, Heart, Home, MapPin, Navigation, School, Trash2 } from "lucide-react";
import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { useSavedPlaces } from "@/components/SavedPlacesButton";
import { favoritesSnapshot, removeFavorite, removePlace, subscribeStorage, type FavoriteShop } from "@/lib/storage";
import { atHref, directionsHref } from "@/lib/url-state";

const iconFor = (label: string) => (/school|campus|univ/i.test(label) ? School : /house|home|dorm|boarding|apartment/i.test(label) ? Home : MapPin);
const rowAction =
  "inline-flex size-10 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50";

export function FavoritesView() {
  const raw = useSyncExternalStore(subscribeStorage, favoritesSnapshot, () => "[]");
  const favorites = useMemo<FavoriteShop[]>(() => {
    try {
      return JSON.parse(raw) as FavoriteShop[];
    } catch {
      return [];
    }
  }, [raw]);
  const places = useSavedPlaces();

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-12">
      <nav className="mb-3">
        <Link href="/" className="-ml-2 inline-flex h-10 items-center gap-1 rounded-full px-2 text-sm font-medium hover:bg-muted">
          <ArrowLeft className="size-4" aria-hidden /> Map
        </Link>
      </nav>
      <main className="space-y-8">
        <h1 className="text-2xl font-semibold">Favorites</h1>

        <section className="space-y-2" aria-labelledby="fav-shops">
          <h2 id="fav-shops" className="font-semibold">
            Saved shops
          </h2>
          {favorites.length === 0 ? (
            <p className="flex items-center gap-2 text-sm text-muted-foreground">
              <Heart className="size-4" aria-hidden /> Tap the heart on a shop to save it here.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {favorites.map((f) => (
                <li key={f.id} className="flex items-center gap-1 pr-1">
                  <Link href={`/shop/${f.id}`} className="min-w-0 flex-1 px-3 py-3 hover:bg-muted/60">
                    <span className="block truncate font-medium">{f.name}</span>
                    {f.address && <span className="block truncate text-sm text-muted-foreground">{f.address}</span>}
                  </Link>
                  <Link href={directionsHref(f.id)} aria-label={`Directions to ${f.name}`} className={rowAction}>
                    <Navigation className="size-5 text-primary" />
                  </Link>
                  <button type="button" onClick={() => removeFavorite(f.id)} aria-label={`Remove ${f.name} from favorites`} className={rowAction}>
                    <Trash2 className="size-5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-2" aria-labelledby="fav-places">
          <h2 id="fav-places" className="font-semibold">
            Saved places
          </h2>
          {places.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Save places like &ldquo;My boarding house&rdquo; or &ldquo;School&rdquo; from the bookmark button in the map&apos;s search bar.
            </p>
          ) : (
            <ul className="divide-y rounded-lg border">
              {places.map((p) => {
                const Icon = iconFor(p.label);
                return (
                  <li key={p.id} className="flex items-center gap-1 pr-1">
                    <Link href={atHref(p)} className="flex min-w-0 flex-1 items-center gap-2 px-3 py-3 hover:bg-muted/60">
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="truncate">{p.label}</span>
                      <span className="ml-auto shrink-0 text-sm text-primary">Shops near here</span>
                    </Link>
                    <button type="button" onClick={() => removePlace(p.id)} aria-label={`Delete ${p.label}`} className={rowAction}>
                      <Trash2 className="size-5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        <p className="text-xs text-muted-foreground">Favorites and places are stored in this browser only (no account needed).</p>
      </main>
    </div>
  );
}
