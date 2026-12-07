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
  const base = {
    id: "a", name: "A", address: null, lat: 7.07, lng: 125.6, avg_rating: "4.50",
    review_count: null, phone: null, photos: null, has_self_service: null, has_dropoff: null,
    has_pickup_delivery: true, is_busy: null,
    services: [{ id: "s", name: "Wash", price: "25.00", unit: "kg" as const, min_quantity: "3.00" }],
    hours: null,
  };

  it("coerces numeric strings and fills defaults", () => {
    const s = mapShopRow({ shop: base, distance_m: 120.5 });
    expect(s.avg_rating).toBe(4.5);
    expect(s.services[0]).toMatchObject({ price: 25, min_quantity: 3 });
    expect(s).toMatchObject({
      review_count: 0, photos: [], has_dropoff: true, has_self_service: false, hours: [],
      distance_m: 120.5, location_quality: "exact", listed_rating: null, facebook_url: null,
    });
  });

  it("reads listing fields and shops without a location", () => {
    const s = mapShopRow({
      shop: {
        ...base, lat: null, lng: null, location_quality: "missing", area: " Talomo ", address: "",
        listed_rating: "4.5", listed_review_count: 2, rating_source: "LaundryAtlas",
        hours_text: "Mon-Sat 8am-5pm", facebook_url: "https://www.facebook.com/x",
      },
      distance_m: null,
    });
    expect(s).toMatchObject({
      lat: null, lng: null, location_quality: "missing", distance_m: null, area: "Talomo", address: null,
      listed_rating: 4.5, listed_review_count: 2, hours_text: "Mon-Sat 8am-5pm", facebook_url: "https://www.facebook.com/x",
    });
  });

  it("drops unsafe links", () => {
    expect(mapShopRow({ shop: { ...base, facebook_url: "javascript:alert(1)" }, distance_m: 0 }).facebook_url).toBeNull();
  });

  it("still reads the old flat row shape", () => {
    expect(mapShopRow({ ...base, distance_m: 50 })).toMatchObject({ id: "a", distance_m: 50, lat: 7.07 });
  });
});
