/**
 * Mock routes for the BE Goong address suggestions (kltn-docs 18 BR-13, AddressSuggestionController):
 *  - GET /geo/address-suggestions?q=        → 0–5 { placeId, description }; [] below 3 characters;
 *  - GET /geo/address-suggestions/place?placeId= → { formattedAddress, lat, lng, provinceName, wardName },
 *    or 204 when there is no place to give (the customer then types the address by hand).
 * Static and small: enough to demo a pick with a point, a pick without one, and no match.
 */

import type { AxiosRequestConfig } from "axios";

import { registerMockRoute } from "./mock-adapter";

interface MockPlace {
  placeId: string;
  description: string;
  /** null → the place endpoint answers 204. */
  place: {
    formattedAddress: string;
    lat: number;
    lng: number;
    provinceName: string | null;
    wardName: string | null;
  } | null;
}

// Goong place ids carry `/` and `=`; the mock keeps that shape so the query-parameter path is exercised.
const MOCK_PLACES: readonly MockPlace[] = [
  {
    placeId: "mock/kcn-quang-minh==",
    description: "KCN Quang Minh, Mê Linh, Hà Nội",
    place: {
      formattedAddress: "KCN Quang Minh, Mê Linh, Hà Nội",
      lat: 21.180561,
      lng: 105.76239,
      provinceName: "Thành phố Hà Nội",
      wardName: "Xã Quang Minh",
    },
  },
  {
    placeId: "mock/12-nguyen-hue==",
    description: "12 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    place: {
      formattedAddress: "12 Nguyễn Huệ, Phường Sài Gòn, Thành phố Hồ Chí Minh",
      lat: 10.774312,
      lng: 106.703488,
      provinceName: "Thành phố Hồ Chí Minh",
      wardName: "Phường Sài Gòn",
    },
  },
  {
    // A suggestion Goong lists but has no point for: picking it keeps the text, without coordinates.
    placeId: "mock/lo-cn3-quang-minh==",
    description: "Lô CN3 KCN Quang Minh, Mê Linh, Hà Nội",
    place: null,
  },
];

const fold = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .trim();

function queryParam(config: AxiosRequestConfig, name: string): string {
  const raw: unknown = config.params;
  const value = raw && typeof raw === "object" ? (raw as Record<string, unknown>)[name] : undefined;
  return typeof value === "string" ? value : "";
}

const ok = (data: unknown) => ({
  status: 200,
  data: { success: true, data, timestamp: new Date().toISOString() },
  headers: {},
});

export function registerGeoMockRoutes(): void {
  registerMockRoute("GET", "/geo/address-suggestions", (config) => {
    const q = fold(queryParam(config, "q"));
    if (q.length < 3) return ok([]);
    const found = MOCK_PLACES.filter((p) => fold(p.description).includes(q))
      .slice(0, 5)
      .map(({ placeId, description }) => ({ placeId, description }));
    return ok(found);
  });

  registerMockRoute("GET", "/geo/address-suggestions/place", (config) => {
    const placeId = queryParam(config, "placeId");
    const place = MOCK_PLACES.find((p) => p.placeId === placeId)?.place;
    return place ? ok(place) : { status: 204, data: "", headers: {} };
  });
}
