import { z } from "zod";

import { addressTypeSchema } from "@/lib/domain/customer-address";
import { requiredString, vietnamPhone } from "@/lib/validation/primitives";

// Mirrors BE customer.internal.domain.AddressType. Default address is tracked per type.
export {
  ADDRESS_TYPES,
  addressTypeSchema,
  customerAddressDtoSchema,
} from "@/lib/domain/customer-address";

// ── Address suggestions & coordinates — kltn-docs 18 BR-13 (decided 2026-12-01) ──
// BR-13: suggestions from 3 typed characters, asked once typing pauses, at most 5 (BE caps it too).
export const ADDRESS_SUGGESTION_RULES = { minChars: 3, maxItems: 5, debounceMs: 300 } as const;

// BR-13: GOONG = the point of a picked Goong suggestion; PIN = the customer dragged the pin on the map
// (BE SaveAddressRequest.geoSource @Pattern("GOONG|PIN"), flow audit 2026-12-03 Việc 2).
export const GEO_SOURCES = ["GOONG", "PIN"] as const;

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
