// A stand-in for @goongmaps/goong-js (WebGL does not exist in jsdom). Use it with
// `vi.mock("@goongmaps/goong-js", () => import("@/test/goong-js-fake"))` and read `goongFake`.
import { vi } from "vitest";

type Listener = (event?: unknown) => void;

class Emitter {
  private listeners = new Map<string, Listener[]>();
  on(type: string, listener: Listener) {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), listener]);
    return this;
  }
  emit(type: string, event?: unknown) {
    for (const listener of this.listeners.get(type) ?? []) listener(event);
  }
}

export class FakeMap extends Emitter {
  container: HTMLElement;
  center: [number, number];
  isLoaded = false;
  flyTo = vi.fn((options: { center: [number, number] }) => {
    this.center = options.center;
    return this;
  });
  remove = vi.fn();
  constructor(options: { container: HTMLElement; center: [number, number] }) {
    super();
    this.container = options.container;
    this.center = options.center;
    goongFake.maps.push(this);
  }
  addControl() {
    return this;
  }
  getZoom() {
    return 12;
  }
  loaded() {
    return this.isLoaded;
  }
  resize() {
    return this;
  }
  /** What the customer does with a tap: a click on the map at that spot. */
  click(latitude: number, longitude: number) {
    this.emit("click", { lngLat: { lat: latitude, lng: longitude } });
  }
}

export class FakeMarker extends Emitter {
  lngLat: [number, number] = [0, 0];
  draggable = false;
  element = document.createElement("div");
  constructor(options?: { draggable?: boolean }) {
    super();
    this.draggable = options?.draggable ?? false;
    goongFake.markers.push(this);
  }
  setLngLat(lngLat: [number, number]) {
    this.lngLat = lngLat;
    return this;
  }
  getLngLat() {
    return { lng: this.lngLat[0], lat: this.lngLat[1] };
  }
  setDraggable(draggable: boolean) {
    this.draggable = draggable;
    return this;
  }
  getElement() {
    return this.element;
  }
  addTo(map: FakeMap) {
    map.container.appendChild(this.element);
    return this;
  }
  remove() {
    this.element.remove();
    return this;
  }
  /** What the customer does with the mouse: move the pin, then let go. */
  drag(latitude: number, longitude: number) {
    this.setLngLat([longitude, latitude]);
    this.emit("dragend");
  }
}

export const goongFake = {
  maps: [] as FakeMap[],
  markers: [] as FakeMarker[],
  supported: true,
  reset() {
    this.maps.length = 0;
    this.markers.length = 0;
    this.supported = true;
    goongjs.accessToken = "";
  },
  /** The pin of the last map made. */
  pin(): FakeMarker {
    const pin = this.markers.at(-1);
    if (!pin) throw new Error("no pin on the map");
    return pin;
  },
  /** Whether a pin stands on the map (made and not removed). */
  hasPin(): boolean {
    return this.markers.some((marker) => marker.element.isConnected);
  },
  map(): FakeMap {
    const map = this.maps.at(-1);
    if (!map) throw new Error("no map");
    return map;
  },
};

const goongjs = {
  accessToken: "",
  Map: FakeMap,
  Marker: FakeMarker,
  NavigationControl: class {},
  supported: () => goongFake.supported,
};

export default goongjs;
