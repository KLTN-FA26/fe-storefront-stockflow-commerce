/** Goong's web map style. */
export const GOONG_MAP_STYLE = "https://tiles.goong.io/assets/goong_map_web.json";

/** How close the map comes to a pin it flies to. */
export const GOONG_MAP_ZOOM = 16;

/** Before any point (nothing picked yet): the whole of Vietnam, to tap a spot or zoom in on. */
export const GOONG_MAP_OVERVIEW = {
  center: [106.0, 16.2] as [number, number],
  zoom: 4.5,
} as const;
