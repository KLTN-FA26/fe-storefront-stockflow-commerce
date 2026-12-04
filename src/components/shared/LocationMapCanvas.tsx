"use client";

import "@goongmaps/goong-js/dist/goong-js.css";

import goongjs from "@goongmaps/goong-js";
import { useEffect, useRef } from "react";

import { GOONG_MAP_STYLE, GOONG_MAP_ZOOM } from "@/lib/map/config";

import type { Map as GoongMap, Marker as GoongMarker } from "@goongmaps/goong-js";

export interface MapPoint {
  latitude: number;
  longitude: number;
}

export interface LocationMapCanvasProps {
  apiKey: string;
  point: MapPoint;
  draggable: boolean;
  pinLabel: string;
  /** A dragged pin; `false` puts the pin back where it was (the point was refused). */
  onPinMove?: ((point: MapPoint) => boolean) | undefined;
  /** No WebGL, or the map could not start (e.g. a refused key): the map is taken away. */
  onFail: () => void;
}

// ~1 cm: a point the pin already stands on is not flown to again.
const SAME_POINT = 1e-7;
const at = (point: MapPoint): [number, number] => [point.longitude, point.latitude];

/**
 * The Goong map itself. Loaded only in the browser, on demand (see `LocationMap`), so goong-js never
 * reaches the server render nor the bundles of pages without a map.
 */
export default function LocationMapCanvas({
  apiKey,
  point,
  draggable,
  pinLabel,
  onPinMove,
  onFail,
}: LocationMapCanvasProps) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<GoongMap | null>(null);
  const marker = useRef<GoongMarker | null>(null);
  // Latest props for the listeners bound once, when the map is made.
  const latest = useRef({ point, onPinMove, onFail });
  useEffect(() => {
    latest.current = { point, onPinMove, onFail };
  });

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    if (!goongjs.supported()) {
      latest.current.onFail();
      return;
    }
    goongjs.accessToken = apiKey;
    const start = latest.current.point;
    const created = new goongjs.Map({
      container: element,
      style: GOONG_MAP_STYLE,
      center: at(start),
      zoom: GOONG_MAP_ZOOM,
    });
    created.addControl(new goongjs.NavigationControl({ showCompass: false }));
    // An error before the map ever loaded (key refused, style unreachable) leaves an empty box: drop it.
    created.on("error", () => {
      if (!created.loaded()) latest.current.onFail();
    });
    const pin = new goongjs.Marker().setLngLat(at(start)).addTo(created);
    const pinElement = pin.getElement();
    pinElement.setAttribute("role", "img");
    pinElement.setAttribute("aria-label", pinLabel);
    pin.on("dragend", () => {
      const { lng, lat } = pin.getLngLat();
      const accepted = latest.current.onPinMove?.({ latitude: lat, longitude: lng }) ?? false;
      if (!accepted) pin.setLngLat(at(latest.current.point));
    });
    map.current = created;
    marker.current = pin;
    return () => {
      created.remove();
      map.current = null;
      marker.current = null;
    };
  }, [apiKey, pinLabel]);

  useEffect(() => {
    marker.current?.setDraggable(draggable);
  }, [draggable]);

  // A new point (a picked suggestion): fly there with the pin. A point the pin was dragged to stays put.
  const { latitude, longitude } = point;
  useEffect(() => {
    const pin = marker.current;
    const shown = map.current;
    if (!pin || !shown) return;
    const now = pin.getLngLat();
    if (Math.abs(now.lat - latitude) < SAME_POINT && Math.abs(now.lng - longitude) < SAME_POINT)
      return;
    pin.setLngLat([longitude, latitude]);
    shown.flyTo({ center: [longitude, latitude], zoom: Math.max(shown.getZoom(), GOONG_MAP_ZOOM) });
  }, [latitude, longitude]);

  return <div ref={container} className="size-full" />;
}
