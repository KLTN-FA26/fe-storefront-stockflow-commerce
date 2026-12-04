// @goongmaps/goong-js ships no types: the part of its (mapbox-gl v1) API the address map uses.
declare module "@goongmaps/goong-js" {
  type LngLatLike = [number, number];

  interface LngLat {
    lng: number;
    lat: number;
  }

  interface MapOptions {
    container: HTMLElement;
    style: string;
    center: LngLatLike;
    zoom: number;
    attributionControl?: boolean;
    cooperativeGestures?: boolean;
  }

  interface Evented {
    on(type: string, listener: (event?: unknown) => void): this;
  }

  class Map implements Evented {
    constructor(options: MapOptions);
    on(type: string, listener: (event?: unknown) => void): this;
    addControl(control: unknown, position?: string): this;
    flyTo(options: { center: LngLatLike; zoom?: number; essential?: boolean }): this;
    getZoom(): number;
    loaded(): boolean;
    resize(): this;
    remove(): void;
  }

  class Marker implements Evented {
    constructor(options?: { draggable?: boolean; color?: string });
    on(type: string, listener: (event?: unknown) => void): this;
    setLngLat(lngLat: LngLatLike): this;
    getLngLat(): LngLat;
    setDraggable(draggable: boolean): this;
    getElement(): HTMLElement;
    addTo(map: Map): this;
    remove(): this;
  }

  class NavigationControl {
    constructor(options?: { showCompass?: boolean; showZoom?: boolean });
  }

  const goongjs: {
    accessToken: string;
    Map: typeof Map;
    Marker: typeof Marker;
    NavigationControl: typeof NavigationControl;
    supported(options?: { failIfMajorPerformanceCaveat?: boolean }): boolean;
  };
  export default goongjs;
  export type { Map, Marker, LngLat, NavigationControl };
}
