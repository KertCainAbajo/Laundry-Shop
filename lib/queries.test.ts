import { describe, expect, it } from "vitest";
import { friendlyDbError, mapShopRow } from "./queries";

describe("friendlyDbError", () => {
  it("explains an unexposed schema", () => {
    expect(friendlyDbError({ code: "PGRST106", message: "The schema must be one of the following: public" }).message).toMatch(
      /Exposed schemas → add "laundry"/,
    );
  });
  it("explains missing functions", () => {
    expect(friendlyDbError({ code: "PGRST202", message: "Could not find the function" }).message).toMatch(/supabase\/migrations/);
  });
  it("passes other errors through", () => {
    expect(friendlyDbError({ message: "boom" }).message).toBe("boom");
  });
});

describe("mapShopRow", () => {
  it("coerces numeric strings and fills defaults", () => {
    const s = mapShopRow({
      id: "a", name: "A", address: null, distance_m: 120.5, lat: 14.6, lng: 121, avg_rating: "4.50",
      review_count: null, phone: null, photos: null, has_self_service: null, has_dropoff: null,
      has_pickup_delivery: true, is_busy: null,
      services: [{ id: "s", name: "Wash", price: "25.00", unit: "kg", min_quantity: "3.00" }],
      hours: null,
    });
    expect(s.avg_rating).toBe(4.5);
    expect(s.services[0]).toMatchObject({ price: 25, min_quantity: 3 });
    expect(s).toMatchObject({ review_count: 0, photos: [], has_dropoff: true, has_self_service: false, hours: [] });
  });
});
