import { ADDRESS_TYPES, geoPointSchema } from "./schemas";
import type {
  AddressFormInput,
  AddressFormValues,
  AddressPlace,
  AddressType,
  CustomerAddressDto,
  GeoPoint,
  SaveAddressRequest,
} from "./types";

export const ADDRESS_TYPE_LABELS: Record<AddressType, string> = {
  SHIPPING: "Giao hàng",
  BILLING: "Xuất hoá đơn",
};

export const EMPTY_ADDRESS_FORM: AddressFormInput = {
  type: "SHIPPING",
  recipientName: "",
  phone: "",
  line1: "",
  line2: "",
  provinceCode: "",
  provinceName: "",
  wardCode: "",
  wardName: "",
  postalCode: "",
  defaultAddress: false,
};

/** A whole, in-bounds point, or null (kltn-docs 18 BR-13: all three or none). */
function wholePoint(value: {
  latitude?: number | null | undefined;
  longitude?: number | null | undefined;
  geoSource?: string | null | undefined;
}): GeoPoint | null {
  const point = geoPointSchema.safeParse({
    latitude: value.latitude ?? undefined,
    longitude: value.longitude ?? undefined,
    geoSource: value.geoSource ?? undefined,
  });
  return point.success ? point.data : null;
}

/**
 * The point to keep for a picked suggestion's place (BR-13), or null when the place gives none the BE
 * would accept — the address is then saved without coordinates rather than refused.
 */
export function placeToGeoPoint(place: AddressPlace | null): GeoPoint | null {
  return place
    ? wholePoint({ latitude: place.lat, longitude: place.lng, geoSource: "GOONG" })
    : null;
}

// Coordinates are kept to 6 decimals (~10 cm), as the suggestions give them.
const roundCoordinate = (value: number) => Math.round(value * 1e6) / 1e6;

/**
 * The point for a pin the customer dragged on the map (source PIN), or null when it lies outside the
 * bounds the BE accepts — the pin then goes back to where it was.
 */
export function pinToGeoPoint(latitude: number, longitude: number): GeoPoint | null {
  return wholePoint({
    latitude: roundCoordinate(latitude),
    longitude: roundCoordinate(longitude),
    geoSource: "PIN",
  });
}

const normalizeRegionName = (name: string) => name.trim().normalize("NFC").toLocaleLowerCase("vi");

/**
 * The one option whose label equals `name` (trim + NFC + Vietnamese lower case), else undefined.
 * kltn-docs 18 BR-13: a province/ward is pre-selected only on exactly one match — no prefix
 * stripping, no fuzzy match.
 */
export function matchSingleOption<T extends { label: string }>(
  options: readonly T[],
  name: string | null | undefined,
): T | undefined {
  if (!name?.trim()) return undefined;
  const wanted = normalizeRegionName(name);
  const found = options.filter((option) => normalizeRegionName(option.label) === wanted);
  return found.length === 1 ? found[0] : undefined;
}

export function toAddressFormInput(address: CustomerAddressDto): AddressFormInput {
  return {
    type: address.type,
    recipientName: address.recipientName,
    phone: address.phone,
    line1: address.line1,
    line2: address.line2 ?? "",
    provinceCode: address.provinceCode,
    provinceName: address.provinceName,
    wardCode: address.wardCode,
    wardName: address.wardName,
    postalCode: address.postalCode ?? "",
    defaultAddress: address.defaultAddress,
    // BR-13: an address already on the map keeps its point until line1 is edited.
    ...wholePoint(address),
  };
}

export function toSaveAddressRequest(
  values: AddressFormValues,
  version: number | null,
): SaveAddressRequest {
  const { latitude, longitude, geoSource, ...rest } = values;
  return {
    ...rest,
    line2: values.line2 || null,
    postalCode: values.postalCode || null,
    countryCode: "VN",
    version,
    // BR-13: the three keys are sent together, or left out — never as nulls.
    ...wholePoint({ latitude, longitude, geoSource }),
  };
}

/** Single-line address in Vietnamese reading order: line1, line2, ward, province. */
export function formatAddressLine(address: CustomerAddressDto): string {
  return [address.line1, address.line2, address.wardName, address.provinceName]
    .filter(Boolean)
    .join(", ");
}

/** Group by type (shipping first), default address first inside each group. */
export function groupAddressesByType(
  addresses: readonly CustomerAddressDto[],
): Array<{ type: AddressType; items: CustomerAddressDto[] }> {
  return ADDRESS_TYPES.map((type) => ({
    type,
    items: addresses
      .filter((address) => address.type === type)
      .sort((a, b) => Number(b.defaultAddress) - Number(a.defaultAddress)),
  })).filter((group) => group.items.length > 0);
}
