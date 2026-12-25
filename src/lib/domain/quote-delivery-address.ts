// The delivery address of a quote (VC-7, VC-8; HOP-DONG-API §1.7, §3.3 Q2): its price includes delivery there.
// Shared by the quote page and the chat QUOTE card's acceptance dialog (features must not import each
// other), so both read the same snapshot and say the same sentences.

import { z } from "zod";

/**
 * BE QuoteResponse.deliveryAddress: the snapshot Sales took when choosing the address, as the offer was
 * last sent. The snapshot, not the address book, is what the customer accepts and what the order gets.
 * The BE refuses to send a quote whose address lacks recipient, phone or ward
 * (QUOTE_DELIVERY_ADDRESS_INCOMPLETE), yet every field stays `.nullish()` (HOP-DONG-API §6): one
 * incomplete snapshot must not make the whole quote unreadable, so the page shows what there is.
 */
export const quoteDeliveryAddressDtoSchema = z.object({
  recipientName: z.string().nullish(),
  phone: z.string().nullish(),
  line1: z.string().nullish(),
  line2: z.string().nullish(),
  wardCode: z.string().nullish(),
  wardName: z.string().nullish(),
  provinceCode: z.string().nullish(),
  provinceName: z.string().nullish(),
  countryCode: z.string().nullish(),
  postalCode: z.string().nullish(),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  geoSource: z.string().nullish(),
});

export type QuoteDeliveryAddress = z.infer<typeof quoteDeliveryAddressDtoSchema>;

/**
 * "12 Nguyễn Huệ, Tòa Saigon Centre, Phường Sài Gòn, Thành phố Hồ Chí Minh": the order page's shape; a
 * part the snapshot lacks is left out.
 */
export function deliveryAddressLine(
  address: Pick<QuoteDeliveryAddress, "line1" | "line2" | "wardName" | "provinceName">,
): string {
  return [address.line1, address.line2, address.wardName, address.provinceName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

/** Whether the snapshot has anything to show: a recipient, a phone or a part of the address. */
export function hasDeliveryAddress(
  address:
    | Pick<
        QuoteDeliveryAddress,
        "recipientName" | "phone" | "line1" | "line2" | "wardName" | "provinceName"
      >
    | null
    | undefined,
): boolean {
  if (!address) return false;
  return Boolean(
    address.recipientName?.trim() || address.phone?.trim() || deliveryAddressLine(address),
  );
}

/** The heading of the address on the quote and in both acceptance forms. */
export const QUOTE_DELIVERY_ADDRESS_LABEL = "Địa chỉ giao hàng";

/** The price of a quote includes delivery to its address (owner 18/12). */
export const QUOTE_ADDRESS_IN_PRICE = "Giá đã gồm giao tới địa chỉ này.";

/** VC-8: accepting the quote confirms delivery to that address. */
export const QUOTE_ACCEPT_CONFIRMS_ADDRESS = `Chấp nhận báo giá là đồng ý giao tới địa chỉ này. ${QUOTE_ADDRESS_IN_PRICE}`;
