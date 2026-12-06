"use client";

import { Bookmark, Home, MapPin, School, Trash2 } from "lucide-react";
import { useMemo, useState, useSyncExternalStore } from "react";
import type { LatLng } from "@/types";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  placesSnapshot,
  removePlace,
  savePlace,
  subscribeStorage,
  SUGGESTED_PLACE_LABELS,
  type SavedPlace,
} from "@/lib/storage";

export function useSavedPlaces(): SavedPlace[] {
  const raw = useSyncExternalStore(subscribeStorage, placesSnapshot, () => "[]");
  return useMemo(() => {
    try {
      return JSON.parse(raw) as SavedPlace[];
    } catch {
      return [];
    }
  }, [raw]);
}

const iconFor = (label: string) => (/school|campus|univ/i.test(label) ? School : /house|home|dorm|boarding|apartment/i.test(label) ? Home : MapPin);

/** Saved places ("My boarding house", "School"): pick one to re-center the map and search there. */
export function SavedPlacesButton({ current, onPick }: { current: LatLng | null; onPick: (p: SavedPlace) => void }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  const places = useSavedPlaces();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Saved places"
        title="Saved places"
        className="inline-flex size-9 items-center justify-center rounded-full hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Bookmark className="size-5" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Saved places</DialogTitle>
            <DialogDescription>Pick a place to search for laundry shops around it. Saved on this device only.</DialogDescription>
          </DialogHeader>
          {places.length > 0 ? (
            <ul className="divide-y rounded-lg border">
              {places.map((p) => {
                const Icon = iconFor(p.label);
                return (
                  <li key={p.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      className="flex min-w-0 flex-1 items-center gap-2 px-3 py-2.5 text-left hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-inset focus-visible:ring-ring/50"
                      onClick={() => {
                        onPick(p);
                        setOpen(false);
                      }}
                    >
                      <Icon className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                      <span className="truncate">{p.label}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removePlace(p.id)}
                      aria-label={`Delete ${p.label}`}
                      className="mr-1 inline-flex size-9 items-center justify-center rounded-full hover:bg-muted"
                    >
                      <Trash2 className="size-4" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">No saved places yet.</p>
          )}
          {current ? (
            <form
              className="space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (!label.trim()) return;
                savePlace({ label, lat: current.lat, lng: current.lng });
                setLabel("");
              }}
            >
              <label htmlFor="place-label" className="text-sm font-medium">
                Save your current location as…
              </label>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_PLACE_LABELS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setLabel(s)}
                    className="rounded-full border px-3 py-1 text-sm hover:bg-muted"
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <Input id="place-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. My boarding house" maxLength={40} />
                <button type="submit" disabled={!label.trim()} className="shrink-0 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground disabled:opacity-50">
                  Save
                </button>
              </div>
            </form>
          ) : (
            <p className="text-sm text-muted-foreground">Turn on location or tap the map to set a spot you can save.</p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
