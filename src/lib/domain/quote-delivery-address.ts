// The delivery address a quote's shipping fee was priced for (VC-7, VC-8; HOP-DONG-API §1.7, §3.3 Q2).
// Shared by the quote page and the chat QUOTE card's acceptance dialog (features must not import each
// other), so both read the same snapshot and say the same sentences.

import { z } from "zod";

/**
 * BE QuoteResponse.deliveryAddress: the snapshot Sales took when choosing the address, as the offer was
 * last sent. The snapshot, not the address book, is what the customer accepts and what the order gets.
 * The BE refuses an address without recipient, phone and ward (QUOTE_DELIVERY_ADDRESS_INCOMPLETE), and an
 * address-book entry always has line 1 and a province; Jackson NON_NULL drops every other empty field.
 */
export const quoteDeliveryAddressDtoSchema = z.object({
  recipientName: z.string().min(1),
  phone: z.string().min(1),
  line1: z.string().min(1),
  line2: z.string().nullish(),
  wardCode: z.string().nullish(),
  wardName: z.string().min(1),
  provinceCode: z.string().nullish(),
  provinceName: z.string().min(1),
  countryCode: z.string().nullish(),
  postalCode: z.string().nullish(),
  latitude: z.number().nullish(),
  longitude: z.number().nullish(),
  geoSource: z.string().nullish(),
});

export type QuoteDeliveryAddress = z.infer<typeof quoteDeliveryAddressDtoSchema>;

/** "12 Nguyễn Huệ, Toà Saigon Centre, Phường Sài Gòn, Thành phố Hồ Chí Minh": the order page's shape. */
export function deliveryAddressLine(
  address: Pick<QuoteDeliveryAddress, "line1" | "line2" | "wardName" | "provinceName">,
): string {
  return [address.line1, address.line2, address.wardName, address.provinceName]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(", ");
}

/** The heading of the address on the quote and in both acceptance forms. */
export const QUOTE_DELIVERY_ADDRESS_LABEL = "Địa chỉ giao hàng";

/** VC-8: accepting the quote confirms delivery to that address; the fee was priced for it. */
export const QUOTE_ACCEPT_CONFIRMS_ADDRESS =
  "Chấp nhận báo giá là đồng ý giao tới địa chỉ này. Phí vận chuyển trên báo giá được tính cho địa chỉ này.";

/** VC-8: another address is a new offer, so the customer asks for changes with the "Yêu cầu sửa" button. */
export const QUOTE_OTHER_ADDRESS_HINT =
  "Muốn giao tới địa chỉ khác, hãy bấm Yêu cầu sửa để Sale cập nhật báo giá và tính lại phí vận chuyển.";
