/**
 * Lô hàng hoàn về trên chi tiết đơn của khách (D58 §2.K, §3.6; BE `CustomerOrderDeliveryFailure` trong
 * `GET /orders/me/{orderId}`). Khách KHÔNG thao tác gì trong hệ thống — chọn giao lại hay huỷ phần chưa giao là trao đổi
 * với Sale. Không có nguyên nhân, nhân viên, ghi chú hay số gợi ý phí (dữ liệu nội bộ). Phí chỉ có khi đã thu (`CHARGED`):
 * còn chờ, đã bỏ, hay phí 0 thì cả ba trường phí đều vắng.
 */

import { z } from "zod";

import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

/** BE `CustomerOrderDeliveryFailure.State`; giá trị lạ → UNKNOWN (chỉ hiện "Giao hàng chưa thành công"). */
export const CUSTOMER_DELIVERY_FAILURE_STATES = [
  "AWAITING_DECISION",
  "REDELIVERY_SCHEDULED",
  "REDELIVERED",
  "CANCELLED",
  "RETURNED",
] as const;

export const REDELIVERY_MODES = ["OWN_TRIP", "WITH_NEXT_BATCH"] as const;

const money = z.number().nonnegative().nullish();

export const customerDeliveryFailureDtoSchema = z.object({
  shipmentId: beId().nullish(),
  state: tolerantEnum(CUSTOMER_DELIVERY_FAILURE_STATES),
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
