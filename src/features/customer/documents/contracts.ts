import { z } from "zod";
import { paymentProgressFields } from "@/lib/installments/schemas";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { pageResponseSchema } from "@/lib/api/page-response";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";
import { beId } from "@/lib/validation/primitives";
import { contractStatusSchema } from "@/features/order/contract-document-schemas";

// BE #636: customer contract index; future statuses remain readable.
export const customerContractSchema = z.object({
  ...paymentProgressFields,
  id: beId(),
  contractNumber: z.string(),
  status: contractStatusSchema,
  orderId: beId(),
  orderNumber: z.string(),
  sentAt: z.iso.datetime({ offset: true }).nullish(),
  signedAt: z.iso.datetime({ offset: true }).nullish(),
  totalValue: z.number(),
});
export const customerContractPageSchema = pageResponseSchema(customerContractSchema);
export type ContractListParams = { page: number; size: number; status?: string; search?: string };
export async function listMyContracts(params: ContractListParams, signal?: AbortSignal) {
  const { data } = await api.get<unknown>("/orders/me/contracts", {
    params,
    ...(signal ? { signal } : {}),
  });
  return customerContractPageSchema.parse(data);
}
export function useMyContracts(params: ContractListParams, enabled = true) {
  return useQuery({
    queryKey: ["orders", "me", "contracts", params],
    queryFn: ({ signal }) => listMyContracts(params, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}
