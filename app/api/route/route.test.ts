import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { orsSample } from "@/lib/routing/fixtures";

const body = (o: object) =>
  new Request("http://localhost/api/route", {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify(o),
  });

const valid = { origin: { lat: 14.6, lng: 120.98 }, destination: { lat: 14.603, lng: 120.984 }, mode: "walk" };

describe("POST /api/route", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.unstubAllEnvs();
  });
  afterEach(() => vi.unstubAllGlobals());

  it("returns 400 for invalid input", async () => {
    const { POST } = await import("./route");
    const res = await POST(body({ origin: { lat: "x" } }));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("invalid_request");
  });

  it("returns a clear error when the key is missing", async () => {
    vi.stubEnv("ORS_API_KEY", "");
    const { POST } = await import("./route");
    const res = await POST(body(valid));
    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.error.code).toBe("missing_key");
    expect(json.error.message).toMatch(/ORS_API_KEY/);
  });

  it("calls ORS with the key server-side and maps the response", async () => {
    vi.stubEnv("ORS_API_KEY", "test-key");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(orsSample), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { POST } = await import("./route");
    const res = await POST(body(valid));
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.route.distance_m).toBe(763.4);
    expect(json.route.steps).toHaveLength(3);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson");
    expect((init.headers as Record<string, string>).Authorization).toBe("test-key");
    expect(JSON.parse(init.body as string).coordinates).toEqual([
      [120.98, 14.6],
      [120.984, 14.603],
    ]);

    // Second identical request is served from the cache.
    await POST(body(valid));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("uses driving-car for drive mode", async () => {
    vi.stubEnv("ORS_API_KEY", "k");
    const fetchMock = vi.fn(async () => new Response(JSON.stringify(orsSample), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const { POST } = await import("./route");
    await POST(body({ ...valid, mode: "drive" }));
    expect((fetchMock.mock.calls[0] as unknown as [string])[0]).toContain("/driving-car/geojson");
  });

  it("reports the daily limit", async () => {
    vi.stubEnv("ORS_API_KEY", "k");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: "Quota exceeded" }), { status: 429 })));
    const { POST } = await import("./route");
    const res = await POST(body(valid));
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe("quota_exceeded");
  });

  it("rate-limits one IP", async () => {
    vi.stubEnv("ORS_API_KEY", "k");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(orsSample), { status: 200 })));
    const { POST } = await import("./route");
    const req = (i: number) =>
      new Request("http://localhost/api/route", {
        method: "POST",
        headers: { "x-forwarded-for": "1.2.3.4" },
        body: JSON.stringify({ ...valid, origin: { lat: 14.6 + i * 0.001, lng: 120.98 } }),
      });
    let last: Response | undefined;
    for (let i = 0; i < 31; i++) last = await POST(req(i));
    expect(last!.status).toBe(429);
    expect((await last!.json()).error.code).toBe("rate_limited");
  });
});

describe("POST /api/route placeholder key", () => {
  it("treats the .env.example placeholder as missing", async () => {
    vi.resetModules();
    vi.stubEnv("ORS_API_KEY", "your-openrouteservice-key");
    const { POST } = await import("./route");
    const res = await POST(body(valid));
    expect((await res.json()).error.code).toBe("missing_key");
    vi.unstubAllEnvs();
  });
});
