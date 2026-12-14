import { api } from "@/lib/api/client";

import {
  customerCreditPageDtoSchema,
  customerCreditTotalsDtoSchema,
  type CustomerCreditPage,
  type CustomerCreditTotals,
} from "./schemas";

const BASE = "/customer-credits/me";
const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

/** GET /customer-credits/me/summary (payment-refunds:READ scope OWN): tổng còn lại của khoản trừ. */
export async function getMyCreditTotals(signal?: AbortSignal): Promise<CustomerCreditTotals> {
  const { data } = await api.get<unknown>(`${BASE}/summary`, withSignal(signal));
  return customerCreditTotalsDtoSchema.parse(data);
}

/** GET /customer-credits/me (payment-refunds:READ scope OWN): các khoản trừ của khách, mới thay đổi trước. */
export async function listMyCredits(
  params: { page: number; size: number },
  signal?: AbortSignal,
): Promise<CustomerCreditPage> {
  const { data } = await api.get<unknown>(BASE, { params, ...withSignal(signal) });
  return customerCreditPageDtoSchema.parse(data);
}
