/**
 * Ca giao thất bại trên chi tiết đơn của khách (P7 — 17 §4.15 bước 62; trước đó D58 §2.K, §3.6; BE
 * `CustomerOrderDeliveryFailure` trong `GET /orders/me/{orderId}`). Khách thấy trạng thái ca, cách giao lại, phí — KHÔNG
 * thấy nhóm lỗi, ghi chú căn cứ của Sale (16 BR-07): schema không đọc các ô đó. Khách KHÔNG thao tác gì trong hệ thống — chọn giao lại hay huỷ phần chưa giao là trao đổi
 * với Sale. Không có nguyên nhân, nhân viên, ghi chú hay số gợi ý phí (dữ liệu nội bộ). Phí chỉ có khi đã thu (`CHARGED`):
 * còn chờ, đã bỏ, hay phí 0 thì cả ba trường phí đều vắng.
 */

import { z } from "zod";

import { beId, isoDate } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

/** BE `CustomerOrderDeliveryFailure.State`; giá trị lạ → UNKNOWN (chỉ hiện "Giao hàng chưa thành công"). */
export const CUSTOMER_DELIVERY_FAILURE_STATES = [
  // P7 (17 §5.7): trạng thái ca mới
  "OPEN",
  "REDELIVERY",
  "AWAITING_CUSTOMER",
  // D58 (ca cũ)
  "AWAITING_DECISION",
  "REDELIVERY_SCHEDULED",
  "REDELIVERED",
  "CANCELLED",
  "RETURNED",
] as const;

export const REDELIVERY_MODES = ["OWN_TRIP", "WITH_NEXT_BATCH"] as const;

/** P7 (17 §4.15 bước 64): quyết định đang hiệu lực của ca, như khách đọc (không nhóm lỗi, không căn cứ). */
export const CUSTOMER_FAILURE_DECISIONS = [
  "REDELIVER_SEPARATE",
  "REDELIVER_WITH_NEXT_BATCH",
  "REDELIVER_NEW_ADDRESS",
  "HOLD_FOR_CUSTOMER",
  "TERMINATE",
] as const;

const money = z.number().nonnegative().nullish();

export const customerDeliveryFailureDtoSchema = z.object({
  shipmentId: beId().nullish(),
  shipmentCode: z.string().nullish(),
  /** P7: đợt của shipment — trang đơn gắn nhãn "giao thất bại" cho đợt này khi ca chưa đóng (17 §5.2, §5.5). */
  deliveryBatchSeq: z.number().int().nullish(),
  state: tolerantEnum(CUSTOMER_DELIVERY_FAILURE_STATES),
  decision: tolerantEnum(CUSTOMER_FAILURE_DECISIONS).nullish(),
  /** P7: hạn khách trả lời (ngày), không reset (GT-4). */
  replyDueOn: isoDate.nullish(),
  /** Đầu ngày SAU ngày cuối khách được trả lời (giờ Việt Nam); vắng khi hàng còn đang về. */
  decisionDueAt: z.iso.datetime({ offset: true }).nullish(),
  redeliveryMode: tolerantEnum(REDELIVERY_MODES).nullish(),
  travelsWithBatchSeq: z.number().int().nullish(),
  redeliveryFeeNet: money,
  redeliveryFeeTax: money,
  redeliveryFeeTotal: money,
  redeliveryShipmentId: beId().nullish(),
});

export type CustomerDeliveryFailure = z.infer<typeof customerDeliveryFailureDtoSchema>;
