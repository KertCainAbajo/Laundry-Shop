export interface LatLng {
  lat: number;
  lng: number;
}

/** GeoJSON order: [longitude, latitude]. */
export type LngLatTuple = [number, number];

export interface UserPosition extends LatLng {
  /** Accuracy radius in metres. */
  accuracy: number;
  /** Degrees clockwise from north, when the device reports it. */
  heading: number | null;
  speed: number | null;
  timestamp: number;
}
