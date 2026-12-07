import { describe, expect, it } from "vitest";
import type { Shop, ShopHours } from "@/types";
import { DEFAULT_FILTERS } from "./url-state";
import { filterShops, headlinePrice, nearestOpenShop, pinStatus } from "./shops";

const allDay = (open: string, close: string): ShopHours[] =>
  Array.from({ length: 7 }, (_, d) => ({ day_of_week: d, open_time: open, close_time: close, is_closed: false }));

const shop = (over: Partial<Shop>): Shop => ({
  id: "x",
  name: "Shop",
  address: null,
  phone: null,
  lat: 0,
  lng: 0,
  distance_m: 100,
  avg_rating: null,
  review_count: 0,
  photos: [],
  has_self_service: false,
  has_dropoff: true,
  has_pickup_delivery: false,
  is_busy: false,
  services: [],
  hours: allDay("08:00", "20:00"),
  ...over,
});

const noon = new Date("2026-12-07T12:00:00+08:00");
const night = new Date("2026-12-07T23:00:00+08:00");

describe("shop helpers", () => {
  const cheap = shop({ id: "cheap", distance_m: 800, services: [{ id: "1", name: "Wash-Dry-Fold", price: 25, unit: "kg", min_quantity: 3 }] });
  const pricey = shop({
    id: "pricey",
    distance_m: 200,
    services: [
      { id: "2", name: "Wash-Dry-Fold", price: 35, unit: "kg", min_quantity: null },
      { id: "3", name: "Ironing", price: 15, unit: "item", min_quantity: null },
    ],
  });
  const lateNight = shop({ id: "late", distance_m: 1500, hours: allDay("07:00", "02:00") });

  it("filters by price, ironing and radius", () => {
    const all = [cheap, pricey, lateNight];
    expect(filterShops(all, { ...DEFAULT_FILTERS, under30: true }, noon).map((s) => s.id)).toEqual(["cheap"]);
    expect(filterShops(all, { ...DEFAULT_FILTERS, ironing: true }, noon).map((s) => s.id)).toEqual(["pricey"]);
    expect(filterShops(all, { ...DEFAULT_FILTERS, radius: 1000 }, noon).map((s) => s.id)).toEqual(["cheap", "pricey"]);
    expect(filterShops(all, { ...DEFAULT_FILTERS, radius: 5000, openNow: true }, night).map((s) => s.id)).toEqual(["late"]);
  });

  it("picks the nearest open shop", () => {
    expect(nearestOpenShop([cheap, pricey, lateNight], noon)?.id).toBe("pricey");
    expect(nearestOpenShop([cheap, pricey, lateNight], night)?.id).toBe("late");
  });

  it("colours pins by status", () => {
    expect(pinStatus(cheap, noon)).toBe("open");
    expect(pinStatus(cheap, night)).toBe("closed");
    expect(pinStatus({ ...cheap, is_busy: true }, noon)).toBe("busy");
    expect(pinStatus({ ...cheap, hours: [] }, noon)).toBe("unknown");
  });

  it("shows per-kg price first", () => {
    expect(headlinePrice(pricey)?.price).toBe(35);
  });
});
