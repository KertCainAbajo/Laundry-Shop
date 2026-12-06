import { Suspense } from "react";
import { MapApp } from "@/components/MapApp";

function MapSkeleton() {
  return (
    <div className="flex h-dvh w-full" aria-busy="true" aria-label="Loading map">
      <div className="hidden w-[400px] shrink-0 space-y-3 border-r p-3 md:block">
        <div className="h-12 animate-pulse rounded-full bg-muted" />
        <div className="h-9 w-3/4 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="flex-1 animate-pulse bg-sky-50" />
    </div>
  );
}

export default function Home() {
  // MapApp reads filters/directions from the query string, so it renders inside Suspense.
  return (
    <Suspense fallback={<MapSkeleton />}>
      <MapApp />
    </Suspense>
  );
}
