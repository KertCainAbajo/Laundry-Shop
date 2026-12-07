"use client";
/** localStorage favorites and saved places (v1, no account). Safe to call during SSR (no-ops). */
import type { LatLng } from "@/types";

export interface SavedPlace extends LatLng {
  id: string;
  label: string;
}

export interface FavoriteShop {
  id: string;
  name: string;
  address: string | null;
  /** null for shops listed without a location. */
  lat: number | null;
  lng: number | null;
  savedAt: number;
}

const FAVORITES_KEY = "lsf:favorites:v1";
const PLACES_KEY = "lsf:saved-places:v1";
const EVENT = "lsf-storage";

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked (private mode): ignore.
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Subscribe to changes in this tab and other tabs (for useSyncExternalStore). */
export function subscribeStorage(cb: () => void): () => void {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** Raw snapshots (strings, so useSyncExternalStore gets stable values). */
export const favoritesSnapshot = () =>
  typeof window === "undefined" ? "[]" : (window.localStorage.getItem(FAVORITES_KEY) ?? "[]");
export const placesSnapshot = () =>
  typeof window === "undefined" ? "[]" : (window.localStorage.getItem(PLACES_KEY) ?? "[]");

export const getFavorites = () => read<FavoriteShop[]>(FAVORITES_KEY, []);
export const isFavorite = (id: string) => getFavorites().some((f) => f.id === id);

export function toggleFavorite(shop: Omit<FavoriteShop, "savedAt">): boolean {
  const list = getFavorites();
  const exists = list.some((f) => f.id === shop.id);
  write(FAVORITES_KEY, exists ? list.filter((f) => f.id !== shop.id) : [{ ...shop, savedAt: Date.now() }, ...list]);
  return !exists;
}

export function removeFavorite(id: string) {
  write(FAVORITES_KEY, getFavorites().filter((f) => f.id !== id));
}

export const getSavedPlaces = () => read<SavedPlace[]>(PLACES_KEY, []);

export function savePlace(place: Omit<SavedPlace, "id"> & { id?: string }): SavedPlace {
  const id = place.id ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const entry: SavedPlace = { id, label: place.label.trim() || "Saved place", lat: place.lat, lng: place.lng };
  const list = getSavedPlaces().filter((p) => p.id !== id);
  write(PLACES_KEY, [...list, entry]);
  return entry;
}

export function removePlace(id: string) {
  write(PLACES_KEY, getSavedPlaces().filter((p) => p.id !== id));
}

export const SUGGESTED_PLACE_LABELS = ["My boarding house", "School"] as const;
