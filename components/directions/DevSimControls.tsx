"use client";

import { Bug } from "lucide-react";
import { Switch } from "@/components/ui/switch";

/** DEV ONLY (not rendered in production builds): fake a walk along the route to test live mode on a laptop. */
export function DevSimControls({
  simulate,
  onSimulateChange,
  offRoute,
  onToggleOffRoute,
}: {
  simulate: boolean;
  onSimulateChange: (v: boolean) => void;
  offRoute: boolean;
  onToggleOffRoute: () => void;
}) {
  if (process.env.NODE_ENV === "production") return null;
  return (
    <div className="pointer-events-auto space-y-2 rounded-xl border border-dashed border-purple-400 bg-purple-50/95 p-2.5 text-xs text-purple-950 shadow">
      <p className="flex items-center gap-1 font-semibold">
        <Bug className="size-3.5" aria-hidden /> Dev tools
      </p>
      <label className="flex items-center justify-between gap-3">
        Simulate walking
        <Switch checked={simulate} onCheckedChange={onSimulateChange} aria-label="Simulate walking" />
      </label>
      <button
        type="button"
        disabled={!simulate}
        onClick={onToggleOffRoute}
        className="w-full rounded-md border border-purple-300 bg-white px-2 py-1 font-medium disabled:opacity-50"
      >
        {offRoute ? "Back on route" : "Drift 80 m off route"}
      </button>
    </div>
  );
}
