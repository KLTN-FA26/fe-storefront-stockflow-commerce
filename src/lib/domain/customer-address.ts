import { z } from "zod";
import { beId } from "@/lib/validation/primitives";

export const ADDRESS_TYPES = ["SHIPPING", "BILLING"] as const;
export const addressTypeSchema = z.enum(ADDRESS_TYPES);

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

/** Where a saved address stands on the map, or null when it has no point (BR-13). */
export function addressMapPoint(address: {
  latitude?: number | null | undefined;
  longitude?: number | null | undefined;
}): { latitude: number; longitude: number } | null {
  const { latitude, longitude } = address;
  return typeof latitude === "number" && typeof longitude === "number"
    ? { latitude, longitude }
    : null;
}
