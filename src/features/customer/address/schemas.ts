import { z } from "zod";

import { beId, requiredString, vietnamPhone } from "@/lib/validation/primitives";

// Mirrors BE customer.internal.domain.AddressType. Default address is tracked per type.
export const ADDRESS_TYPES = ["SHIPPING", "BILLING"] as const;
export const addressTypeSchema = z.enum(ADDRESS_TYPES);

// ── Address suggestions & coordinates — kltn-docs 18 BR-13 (decided 2026-12-01) ──
// BR-13: suggestions from 3 typed characters, asked once typing pauses, at most 5 (BE caps it too).
export const ADDRESS_SUGGESTION_RULES = { minChars: 3, maxItems: 5, debounceMs: 300 } as const;

// BR-13: a point comes only from a picked Goong suggestion, so GOONG is the only source.
export const GEO_SOURCES = ["GOONG"] as const;

// BR-13 bounds, as BE SaveAddressRequest / GeoPoint (Vietnam, islands included).
const latitudeSchema = z.number().min(6).max(24);
const longitudeSchema = z.number().min(102).max(118);

/** A whole point on the map, as saved with an address (BR-13). */
export const geoPointSchema = z.object({
  latitude: latitudeSchema,
  longitude: longitudeSchema,
  geoSource: z.enum(GEO_SOURCES),
});

const optionalGeoShape = {
  latitude: latitudeSchema.optional(),
  longitude: longitudeSchema.optional(),
  geoSource: z.enum(GEO_SOURCES).optional(),
};

export const GEO_FIELDS = ["latitude", "longitude", "geoSource"] as const;

/** BR-13: latitude, longitude and geoSource travel together — all three or none (BE answers 400 otherwise). */
export function isGeoWhole(value: {
  latitude?: number | undefined;
  longitude?: number | undefined;
  geoSource?: string | undefined;
}): boolean {
  const given = GEO_FIELDS.filter((field) => value[field] !== undefined).length;
  return given === 0 || given === GEO_FIELDS.length;
}

const GEO_WHOLE_ISSUE = {
  message: "Vị trí trên bản đồ không đầy đủ",
  path: ["latitude"],
};

// DTO — BE AddressSuggestionResponse (GET /geo/address-suggestions?q=).
export const addressSuggestionDtoSchema = z.object({
  placeId: z.string().min(1),
  description: z.string().min(1),
});

// DTO — BE AddressSuggestionPlaceResponse (GET /geo/address-suggestions/place?placeId=); NON_NULL.
export const addressPlaceDtoSchema = z.object({
  formattedAddress: z.string().nullable().optional(),
  lat: z.number(),
  lng: z.number(),
  provinceName: z.string().nullable().optional(),
  wardName: z.string().nullable().optional(),
});

// ── DTO — mirrors BE CustomerAddressResponse (NON_NULL: optional fields may be absent) ──
export const customerAddressDtoSchema = z.object({
  addressId: beId(),
  // Kept as string like customerProfileSchema.customerId (dev mock uses non-UUID ids).
  customerId: z.string().min(1),
  type: addressTypeSchema,
  recipientName: z.string().min(1),
  phone: z.string().min(1),
  line1: z.string().min(1),
  line2: z.string().nullable().optional(),
  wardCode: z.string().min(1),
  wardName: z.string().min(1),
  provinceCode: z.string().min(1),
  provinceName: z.string().min(1),
  countryCode: z.string().min(1),
  postalCode: z.string().nullable().optional(),
  defaultAddress: z.boolean(),
  version: z.number().int().nonnegative(),
  // BR-13: null (or absent under NON_NULL, and from an older BE) when the address is not on the map.
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  geoSource: z.string().nullable().optional(),
});

// ── Request — mirrors BE SaveAddressRequest bean validation ──
const requiredPhone = z.string().trim().min(1).pipe(vietnamPhone);

export const saveAddressRequestSchema = z
  .object({
    type: addressTypeSchema,
    recipientName: z.string().trim().min(1).max(200),
    phone: requiredPhone,
    line1: z.string().trim().min(1).max(255),
    line2: z.string().trim().max(255).nullable(),
    wardCode: z.string().trim().min(1).max(20),
    wardName: z.string().trim().min(1).max(120),
    provinceCode: z.string().trim().min(1).max(20),
    provinceName: z.string().trim().min(1).max(120),
    countryCode: z.literal("VN"),
    postalCode: z.string().trim().max(20).nullable(),
    defaultAddress: z.boolean(),
    // BE: @PositiveOrZero Long, optional — sent so a stale edit gets 409 OPTIMISTIC_LOCK.
    version: z.number().int().nonnegative().nullable(),
    // BR-13: optional point of the picked suggestion; left out (not null) when there is none.
    ...optionalGeoShape,
  })
  // BR-13 (kltn-docs 18): all three or none.
  .refine(isGeoWhole, GEO_WHOLE_ISSUE);

// ── Form — field names equal BE field names so server fieldErrors map 1:1 ──
export const addressFormSchema = z
  .object({
    type: addressTypeSchema,
    recipientName: requiredString("Tên người nhận là bắt buộc").max(200, "Tối đa 200 ký tự"),
    phone: requiredString("Số điện thoại là bắt buộc").pipe(vietnamPhone),
    line1: requiredString("Địa chỉ chi tiết là bắt buộc").max(255, "Tối đa 255 ký tự"),
    line2: z.string().trim().max(255, "Tối đa 255 ký tự"),
    provinceCode: requiredString("Vui lòng chọn tỉnh/thành").max(20),
    provinceName: requiredString("Vui lòng chọn tỉnh/thành").max(120),
    wardCode: requiredString("Vui lòng chọn phường/xã").max(20),
    wardName: requiredString("Vui lòng chọn phường/xã").max(120),
    postalCode: z.string().trim().max(20, "Tối đa 20 ký tự"),
    defaultAddress: z.boolean(),
    // BR-13: set only by picking a suggestion, cleared when line1 is edited; never required to save.
    ...optionalGeoShape,
  })
  // BR-13 (kltn-docs 18): all three or none.
  .refine(isGeoWhole, GEO_WHOLE_ISSUE);

export const ADDRESS_FORM_FIELDS = Object.keys(addressFormSchema.shape) as ReadonlyArray<
  keyof z.input<typeof addressFormSchema>
>;
