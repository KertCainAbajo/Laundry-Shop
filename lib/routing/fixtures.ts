/** Test fixture: a trimmed OpenRouteService GeoJSON response. */
import type { OrsGeoJson } from "./ors";

export const orsSample: OrsGeoJson = {
  features: [
    {
      geometry: {
        type: "LineString",
        coordinates: [
          [120.98, 14.6, 10],
          [120.982, 14.6],
          [120.984, 14.6],
          [120.984, 14.603],
        ],
      },
      properties: {
        summary: { distance: 763.4, duration: 549.6 },
        segments: [
          {
            distance: 763.4,
            duration: 549.6,
            steps: [
              { distance: 430.1, duration: 309.7, type: 11, instruction: "Head east on Dapitan Street", name: "Dapitan Street", way_points: [0, 2] },
              { distance: 333.3, duration: 239.9, type: 0, instruction: "Turn left onto P. Noval Street", name: "P. Noval Street", way_points: [2, 3] },
              { distance: 0, duration: 0, type: 10, instruction: "Arrive at P. Noval Street, on the left", name: "-", way_points: [3, 3] },
            ],
          },
        ],
      },
    },
  ],
};
