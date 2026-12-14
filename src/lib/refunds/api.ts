import { api } from "@/lib/api/client";

import {
  orderPayablesDtoSchema,
  orderRefundDtoSchema,
  type OrderPayables,
  type OrderRefund,
  type PayableChoice,
} from "./schemas";

/**
 * GET /refunds/me/orders/{orderId} (payment-refunds:READ scope OWN): số phải hoàn của đơn do huỷ, đóng
 * phần còn lại hoặc trả hàng (kltn-docs 15 §4.5) và các lần Kế toán đã ghi nhận hoàn.
 */
export async function getMyOrderRefund(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderRefund> {
  const { data } = await api.get<unknown>(
    `/refunds/me/orders/${encodeURIComponent(orderId)}`,
    signal ? { signal } : {},
  );
  return orderRefundDtoSchema.parse(data);
}

export interface ChooseMyPayableInput {
  orderId: string;
  payableId: string;
  choice: PayableChoice;
  version: number;
}

/**
 * POST /orders/me/{orderId}/payables/{payableId}/choice (hợp đồng API P8 §C2; sales-orders:UPDATE scope OWN): khách
 * chọn hoàn hay giữ số tiền phải trả mình làm khoản trừ (TT-11). Trả `OrderPayables` của đơn sau khi ghi.
 */
export async function chooseMyPayable(input: ChooseMyPayableInput): Promise<OrderPayables> {
  const { orderId, payableId, choice, version } = input;
  const { data } = await api.post<unknown>(
    `/orders/me/${encodeURIComponent(orderId)}/payables/${encodeURIComponent(payableId)}/choice`,
    { choice, version },
  );
  return orderPayablesDtoSchema.parse(data);
}
