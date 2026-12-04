import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { getAddressPlace, getAddressSuggestions } from "@/features/customer/address/api";

import { activateMockAdapter } from "./mock-adapter";

activateMockAdapter();

beforeEach(() => {
  // No random 500 from the mock adapter.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => vi.restoreAllMocks());

// kltn-docs 18 BR-13: the demo answers like BE AddressSuggestionController.
describe("Goong address suggestion mock routes, through the feature's own API", () => {
  it("suggests matching addresses (accents ignored) and nothing below 3 characters", async () => {
    const found = await getAddressSuggestions("kcn quang minh");
    expect(found.map((s) => s.description)).toEqual([
      "KCN Quang Minh, Mê Linh, Hà Nội",
      "Lô CN3 KCN Quang Minh, Mê Linh, Hà Nội",
    ]);
    expect(await getAddressSuggestions("KC")).toEqual([]);
    expect(await getAddressSuggestions("không có ở đâu")).toEqual([]);
  });

  it("gives a place's point by its id, and null (204) for a place without one", async () => {
    const [withPoint, , withoutPoint] = [
      ...(await getAddressSuggestions("KCN Quang Minh, Mê Linh")),
      ...(await getAddressSuggestions("Lô CN3")),
    ];
    expect(await getAddressPlace(withPoint!.placeId)).toMatchObject({
      lat: 21.180561,
      lng: 105.76239,
      provinceName: "Thành phố Hà Nội",
    });
    expect(await getAddressPlace(withoutPoint!.placeId)).toBeNull();
  });
});
