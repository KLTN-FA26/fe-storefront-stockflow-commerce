import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { orderProgressDtoSchema, type OrderProgress } from "./order-progress-schemas";

/**
 * GET /fulfillment/orders/me/{orderId}/progress (BE OrderProgressController#mine, `sales-orders:READ`
 * scope OWN, which the CUSTOMER role holds): the customer's own order by delivery batch. Another
 * customer's order, or a DRAFT one, answers 404: null here, and the page keeps its derived stepper.
 */
export async function getMyOrderProgress(
  orderId: string,
  signal?: AbortSignal,
): Promise<OrderProgress | null> {
  try {
    const { data } = await api.get<unknown>(
      `/fulfillment/orders/me/${encodeURIComponent(orderId)}/progress`,
      signal ? { signal } : {},
    );
    return orderProgressDtoSchema.parse(data);
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}
