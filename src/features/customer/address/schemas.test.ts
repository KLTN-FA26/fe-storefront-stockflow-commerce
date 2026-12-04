import { describe, expect, it } from "vitest";

import { addressFormSchema, customerAddressDtoSchema, saveAddressRequestSchema } from "./schemas";
import {
  EMPTY_ADDRESS_FORM,
  formatAddressLine,
  groupAddressesByType,
  matchSingleOption,
  pinToGeoPoint,
  placeToGeoPoint,
  toAddressFormInput,
  toSaveAddressRequest,
} from "./selectors";
import type { CustomerAddressDto } from "./types";

const dto: CustomerAddressDto = {
  addressId: "6f1c2a3b-4d5e-4f60-8a71-0b2c3d4e5f60",
  customerId: "9d1e2f3a-4b5c-4d6e-8f70-1a2b3c4d5e6f",
  type: "SHIPPING",
  recipientName: "Nguyễn Hoài Nam",
  phone: "+84908111222",
  line1: "12 Nguyễn Huệ",
  wardCode: "26734",
  wardName: "Phường Sài Gòn",
  provinceCode: "79",
  provinceName: "Thành phố Hồ Chí Minh",
  countryCode: "VN",
  defaultAddress: true,
  version: 2,
};

const validForm = {
  ...EMPTY_ADDRESS_FORM,
  recipientName: "Nguyễn Hoài Nam",
  phone: "0901234567",
  line1: "12 Nguyễn Huệ",
  provinceCode: "79",
  provinceName: "Thành phố Hồ Chí Minh",
  wardCode: "26734",
  wardName: "Phường Sài Gòn",
};

describe("customerAddressDtoSchema (BE CustomerAddressResponse)", () => {
  it("parses a response where NON_NULL dropped line2/postalCode", () => {
    expect(customerAddressDtoSchema.parse(dto)).toEqual(dto);
  });

  it("rejects unknown address types and non-UUID address ids", () => {
    expect(() => customerAddressDtoSchema.parse({ ...dto, type: "HOME" })).toThrow();
    expect(() => customerAddressDtoSchema.parse({ ...dto, addressId: "ADDR-1" })).toThrow();
  });
});

// The 11 numbers the reviewer checked against BE VietnamPhoneValidator.
describe("address phone matches BE VietnamPhoneValidator", () => {
  it.each([
    "0901234567",
    "+84901234567",
    "84901234567",
    "090 123 4567",
    "090.123.4567",
    "02438251234",
  ])("accepts %s", (phone) =>
    expect(addressFormSchema.safeParse({ ...validForm, phone }).success).toBe(true),
  );

  it.each(["0123456789", "0901234", "0901234567890", "0|00000000", "+84 (0) 901234567"])(
    "rejects %s",
    (phone) => expect(addressFormSchema.safeParse({ ...validForm, phone }).success).toBe(false),
  );
});

describe("address form → SaveAddressRequest", () => {
  it("requires ward and province picks with Vietnamese messages", () => {
    const result = addressFormSchema.safeParse({ ...validForm, wardCode: "", wardName: "" });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toContain("Vui lòng chọn phường/xã");
  });

  it("enforces BE size limits", () => {
    expect(
      addressFormSchema.safeParse({ ...validForm, recipientName: "a".repeat(201) }).success,
    ).toBe(false);
    expect(addressFormSchema.safeParse({ ...validForm, postalCode: "1".repeat(21) }).success).toBe(
      false,
    );
  });

  it("sends blank optional fields as null, VN country and the snapshot version", () => {
    const body = toSaveAddressRequest(addressFormSchema.parse({ ...validForm, line2: "  " }), 3);
    expect(body).toMatchObject({ line2: null, postalCode: null, countryCode: "VN", version: 3 });
    expect(saveAddressRequestSchema.parse(body)).toEqual(body);
  });
});

describe("address selectors", () => {
  it("formats line1, line2, ward, province in reading order", () => {
    expect(formatAddressLine({ ...dto, line2: "Tầng 5" })).toBe(
      "12 Nguyễn Huệ, Tầng 5, Phường Sài Gòn, Thành phố Hồ Chí Minh",
    );
  });

  it("groups shipping before billing with the default first", () => {
    const groups = groupAddressesByType([
      { ...dto, addressId: "a", type: "BILLING" },
      { ...dto, addressId: "b", defaultAddress: false },
      { ...dto, addressId: "c" },
    ]);
    expect(groups.map((g) => [g.type, g.items.map((i) => i.addressId)])).toEqual([
      ["SHIPPING", ["c", "b"]],
      ["BILLING", ["a"]],
    ]);
  });
});

describe("address ids the dev BE really sends", () => {
  it("parses an address whose id has no RFC version/variant bits", () => {
    expect(
      customerAddressDtoSchema.safeParse({
        ...dto,
        addressId: "e5c50b95-014a-18a3-7a2b-5fd7a1dcb8ed",
      }).success,
    ).toBe(true);
  });
});

// kltn-docs 18 BR-13: latitude, longitude and geoSource travel together, inside Vietnam.
describe("address coordinates (BR-13)", () => {
  const point = { latitude: 21.180561, longitude: 105.76239, geoSource: "GOONG" as const };
  const request = toSaveAddressRequest(addressFormSchema.parse(validForm), null);

  it("parses an older response without the three fields, and one with nulls", () => {
    expect(customerAddressDtoSchema.safeParse(dto).success).toBe(true);
    expect(
      customerAddressDtoSchema.safeParse({
        ...dto,
        latitude: null,
        longitude: null,
        geoSource: null,
      }).success,
    ).toBe(true);
    expect(customerAddressDtoSchema.parse({ ...dto, ...point })).toMatchObject(point);
  });

  it.each([
    ["latitude only", { latitude: 21.18 }],
    ["latitude and longitude", { latitude: 21.18, longitude: 105.76 }],
    ["geoSource only", { geoSource: "GOONG" }],
  ])("refuses a partial point in the form and the request: %s", (_case, partial) => {
    expect(addressFormSchema.safeParse({ ...validForm, ...partial }).success).toBe(false);
    expect(saveAddressRequestSchema.safeParse({ ...request, ...partial }).success).toBe(false);
  });

  it("accepts all three or none", () => {
    expect(addressFormSchema.safeParse(validForm).success).toBe(true);
    expect(addressFormSchema.safeParse({ ...validForm, ...point }).success).toBe(true);
    expect(saveAddressRequestSchema.safeParse({ ...request, ...point }).success).toBe(true);
  });

  it.each([
    { latitude: 5.9 },
    { latitude: 24.1 },
    { longitude: 101.9 },
    { longitude: 118.1 },
    { geoSource: "GOOGLE" },
  ])("refuses a point outside Vietnam or from another source: %o", (change) => {
    expect(saveAddressRequestSchema.safeParse({ ...request, ...point, ...change }).success).toBe(
      false,
    );
  });

  it("leaves the three keys out of the request when there is no point (never nulls)", () => {
    for (const key of ["latitude", "longitude", "geoSource"])
      expect(request).not.toHaveProperty(key);
    expect(saveAddressRequestSchema.parse(request)).not.toHaveProperty("latitude");
  });

  it("sends the point when the form has one", () => {
    const body = toSaveAddressRequest(addressFormSchema.parse({ ...validForm, ...point }), 1);
    expect(body).toMatchObject(point);
    expect(saveAddressRequestSchema.parse(body)).toMatchObject(point);
  });

  it("carries a saved point into the edit form", () => {
    expect(toAddressFormInput({ ...dto, ...point })).toMatchObject(point);
    expect(toAddressFormInput({ ...dto, latitude: null, longitude: null })).not.toHaveProperty(
      "latitude",
    );
  });

  it("keeps a place's point only when the BE would accept it", () => {
    expect(placeToGeoPoint({ lat: 21.180561, lng: 105.76239 })).toEqual(point);
    expect(placeToGeoPoint({ lat: 48.85, lng: 2.35 })).toBeNull();
    expect(placeToGeoPoint(null)).toBeNull();
  });
});

// BR-13: province / ward pre-selected only on exactly one match (trim + NFC + Vietnamese lower case).
describe("matchSingleOption (BR-13)", () => {
  const options = [
    { value: "01", label: "Thành phố Hà Nội" },
    { value: "79", label: "Thành phố Hồ Chí Minh" },
  ];

  it("matches after trim, NFC and lower case", () => {
    expect(matchSingleOption(options, "  thành phố hà nội ")?.value).toBe("01");
    // Decomposed (NFD) input still equals the composed label.
    expect(matchSingleOption(options, "Thành phố Hà Nội".normalize("NFD"))?.value).toBe("01");
  });

  it("does not strip prefixes nor match fuzzily", () => {
    expect(matchSingleOption(options, "Hà Nội")).toBeUndefined();
    expect(matchSingleOption(options, "Thanh pho Ha Noi")).toBeUndefined();
  });

  it("gives nothing for no name or for two matching entries", () => {
    expect(matchSingleOption(options, null)).toBeUndefined();
    expect(matchSingleOption(options, " ")).toBeUndefined();
    expect(
      matchSingleOption(
        [...options, { value: "99", label: "THÀNH PHỐ HÀ NỘI" }],
        "Thành phố Hà Nội",
      ),
    ).toBeUndefined();
  });
});

// Flow audit 2026-12-03 Việc 2: a dragged pin is saved as PIN; a picked suggestion stays GOONG.
describe("pinToGeoPoint", () => {
  it("keeps a dragged pin inside Vietnam as PIN, rounded to 6 decimals", () => {
    expect(pinToGeoPoint(10.77431249, 106.70348851)).toEqual({
      latitude: 10.774312,
      longitude: 106.703489,
      geoSource: "PIN",
    });
  });

  it("refuses a pin outside the bounds the BE accepts", () => {
    expect(pinToGeoPoint(48.85, 2.35)).toBeNull();
    expect(pinToGeoPoint(10.77, 120)).toBeNull();
  });

  it("lets a PIN point through the save request and the edit form", () => {
    const pin = { latitude: 21.024772, longitude: 105.856934, geoSource: "PIN" } as const;
    const body = toSaveAddressRequest(addressFormSchema.parse({ ...validForm, ...pin }), 1);
    expect(body).toMatchObject(pin);
    expect(saveAddressRequestSchema.safeParse(body).success).toBe(true);
    expect(toAddressFormInput({ ...dto, ...pin })).toMatchObject(pin);
    expect(placeToGeoPoint({ lat: 21.02, lng: 105.85 })?.geoSource).toBe("GOONG");
  });
});
