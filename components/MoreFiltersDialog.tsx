"use client";

import { useState } from "react";
import type { ShopFilters } from "@/types";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type Draft = Pick<ShopFilters, "maxPerKg" | "under30" | "dropoff" | "ironing">;

export function MoreFiltersDialog({
  open,
  onOpenChange,
  filters,
  onApply,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  filters: ShopFilters;
  onApply: (update: Draft) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {open && <MoreFiltersForm filters={filters} onApply={(d) => { onApply(d); onOpenChange(false); }} />}
      </DialogContent>
    </Dialog>
  );
}

function MoreFiltersForm({ filters, onApply }: { filters: ShopFilters; onApply: (d: Draft) => void }) {
  const [max, setMax] = useState(filters.maxPerKg != null ? String(filters.maxPerKg) : "");
  const [dropoff, setDropoff] = useState(filters.dropoff);
  const [under30, setUnder30] = useState(filters.under30);
  const [ironing, setIroning] = useState(filters.ironing);
  const maxNum = Number(max);
  const valid = max === "" || (Number.isFinite(maxNum) && maxNum > 0);

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) return;
        onApply({ maxPerKg: max === "" ? null : maxNum, under30, dropoff, ironing });
      }}
    >
      <DialogHeader>
        <DialogTitle>More filters</DialogTitle>
        <DialogDescription>Narrow down shops by price and services.</DialogDescription>
      </DialogHeader>
      <div className="grid gap-2">
        <Label htmlFor="max-per-kg">Max price per kg (₱)</Label>
        <Input
          id="max-per-kg"
          inputMode="decimal"
          placeholder="Any price"
          value={max}
          onChange={(e) => setMax(e.target.value.replace(/[^\d.]/g, ""))}
          aria-invalid={!valid}
          aria-describedby="max-per-kg-help"
        />
        <p id="max-per-kg-help" className="text-xs text-muted-foreground">
          Only shops with a per-kg service at or below this price.
        </p>
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="f-dropoff">Drop-off service</Label>
        <Switch id="f-dropoff" checked={dropoff} onCheckedChange={setDropoff} />
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="f-u30">Under ₱30/kg</Label>
        <Switch id="f-u30" checked={under30} onCheckedChange={setUnder30} />
      </div>
      <div className="flex items-center justify-between gap-4">
        <Label htmlFor="f-iron">Ironing / pressing</Label>
        <Switch id="f-iron" checked={ironing} onCheckedChange={setIroning} />
      </div>
      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={() => onApply({ maxPerKg: null, under30: false, dropoff: false, ironing: false })}
        >
          Reset
        </Button>
        <Button type="submit" disabled={!valid}>
          Apply
        </Button>
      </DialogFooter>
    </form>
  );
}
