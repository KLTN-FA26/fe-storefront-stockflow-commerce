import { z } from "zod";

import { currencySchema, isoDate } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

/** BE `RefundStanding.Status` — tính ra, không lưu (kltn-docs 15 §5.3). */
export const REFUND_STATUSES = ["NONE", "PENDING", "PARTIALLY_REFUNDED", "REFUNDED"] as const;

/** Một lần đã hoàn (BE `RefundRecordResponse`; khách chỉ thấy bản còn hiệu lực). */
export const refundRecordDtoSchema = z.object({
  refundRecordId: z.string(),
  amount: z.number(),
  currency: currencySchema,
  refundedOn: isoDate,
  reference: z.string(),
});

/**
 * Một lần tất toán của đơn (BE `OrderRefundResponse.Settlement`), chỉ phần khách cần đọc: phí vận
 * chuyển được miễn khi hàng bị đơn vị vận chuyển hoàn về (WF-05 Q-19) — theo tỉ lệ giá trị hàng của
 * chuyến đó, hoặc toàn bộ khi đơn không giao được gì. BE tính, FE chỉ cộng lại để hiện.
 */
export const refundSettlementDtoSchema = z.object({
  kind: z.string().nullish(),
  shippingFeeWaived: z.number().nullish(),
  /**
   * Audit r3 LM-3 (BE r3a): đóng phần còn lại cả lô — phần đợt trả trước khi giao của lô đó còn phải trả (phí khuôn, phí
   * vận chuyển của lô) chuyển sang khoản phải trả khi đóng phần còn lại, đến hạn từ ngày đóng. 0 / vắng với lần khác.
   */
  carriedToFee: z.number().nullish(),
});

/** P8 (hợp đồng API P8 §C1): nguồn của một số tiền phải trả khách. */
export const PAYABLE_SOURCE_LABELS = [
  "ORDER_CANCELLED",
  "REMAINDER_CLOSED",
  "GOODS_RETURNED",
  "SHIPMENT_RETURNED",
  "REDUCTION",
  "FAILURE_TERMINATION",
  "FEE_CANCELLED",
  "SETTLEMENT",
] as const;
export const PAYABLE_CHOICES = ["REFUND", "CREDIT"] as const;
export type PayableChoice = (typeof PAYABLE_CHOICES)[number];
export const CREDIT_STATUSES = ["OPEN", "USED", "REFUNDED"] as const;

/**
 * P8 (15 §4.5, BR-39; TT-1, TT-11, TT-19): một số tiền phải trả khách (BE `CustomerPayable`) và lựa chọn của khách:
 * hoàn hay giữ làm khoản trừ. `choice` vắng = chưa chọn, coi như hoàn (TT-11). Khách không thấy tên người ghi.
 */
export const customerPayableDtoSchema = z.object({
  payableId: z.string(),
  orderId: z.string(),
  sourceKind: z.string(),
  sourceLabel: tolerantEnum(PAYABLE_SOURCE_LABELS).nullish(),
  // settlementId | reductionId | caseId | id khoản phí giao lại đã huỷ (FEE_CANCELLED — GT-44).
  sourceId: z.string().nullish(),
  amount: z.number().nonnegative(),
  choice: tolerantEnum(PAYABLE_CHOICES).nullish(),
  choiceSource: z.string().nullish(),
  chosenAt: z.string().nullish(),
  creditId: z.string().nullish(),
  creditCode: z.string().nullish(),
  creditedAmount: z.number().nullish(),
  // Số không còn phải trả (chỉ còn ở dữ liệu trước 14/12/2026 — GT-43); thẻ Hoàn tiền không hiện.
  cancelled: z.boolean(),
  canChooseCredit: z.boolean(),
  version: z.number().int(),
});

/** Khoản trừ sinh từ đơn (BE `CustomerCreditSummaryItem`). */
export const orderCreditDtoSchema = z.object({
  creditId: z.string(),
  code: z.string(),
  amount: z.number(),
  usedAmount: z.number(),
  refundedAmount: z.number(),
  remaining: z.number(),
  status: tolerantEnum(CREDIT_STATUSES),
});

/** P8 `OrderPayables` — trả về sau khi khách chọn (`POST /orders/me/{orderId}/payables/{payableId}/choice`). */
export const orderPayablesDtoSchema = z.object({
  orderId: z.string(),
  currency: currencySchema,
  refundable: z.number(),
  refunded: z.number(),
  credited: z.number(),
  remaining: z.number(),
  payables: z.array(customerPayableDtoSchema),
  credits: z.array(orderCreditDtoSchema),
});

/** BE `OrderRefundResponse` cho khách: số phải hoàn, đã hoàn, còn lại, các lần hoàn. */
export const orderRefundDtoSchema = z.object({
  orderId: z.string(),
  orderNumber: z.string().nullish(),
  currency: currencySchema,
  refundStatus: tolerantEnum(REFUND_STATUSES),
  refundable: z.number(),
  refunded: z.number(),
  remaining: z.number(),
  records: z.array(refundRecordDtoSchema).nullish(),
  settlements: z.array(refundSettlementDtoSchema).nullish(),
  /** WF-05 BE-51: phí của đơn còn phải trả (phí huỷ phần còn lại); không trừ vào `remaining`. */
  feeOwed: z.number().nullish(),
  /**
   * P8 (15 §5.2): "Đã chuyển thành khoản trừ". `refundable` nay là "Phải hoàn" (mọi số phải trả khách còn hiệu lực),
   * `remaining` là "Còn phải hoàn" = refundable − refunded − credited. Vắng trên BE cũ = 0.
   */
  credited: z.number().nullish(),
  payables: z.array(customerPayableDtoSchema).nullish(),
  credits: z.array(orderCreditDtoSchema).nullish(),
});

/** Tổng phí vận chuyển được miễn qua các lần tất toán (Q-19); 0 khi không có. */
export const shippingFeeWaivedOf = (refund: Pick<OrderRefund, "settlements">): number =>
  (refund.settlements ?? []).reduce(
    (sum, settlement) => sum + Math.max(settlement.shippingFeeWaived ?? 0, 0),
    0,
  );

/** Phần phí của các đợt giao đã đóng chuyển sang khoản phải trả khi đóng phần còn lại (LM-3); 0 khi không có. */
export const carriedToFeeOf = (refund: Pick<OrderRefund, "settlements">): number =>
  (refund.settlements ?? []).reduce(
    (sum, settlement) => sum + Math.max(settlement.carriedToFee ?? 0, 0),
    0,
  );

export type OrderRefund = z.infer<typeof orderRefundDtoSchema>;
export type CustomerPayable = z.infer<typeof customerPayableDtoSchema>;
export type OrderCredit = z.infer<typeof orderCreditDtoSchema>;
export type OrderPayables = z.infer<typeof orderPayablesDtoSchema>;
