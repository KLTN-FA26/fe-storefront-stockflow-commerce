import { api } from "@/lib/api/client";

import { quoteRequestProgressDtoSchema } from "./schemas";
import type { QuoteRequestProgress } from "./types";

/**
 * GET /design-project-quote-requests/mine/{requestId}/progress (BE QuoteRequestProgressController#mine,
 * `sales-quotes:READ`, which the CUSTOMER role holds): where the customer's own quote request stands,
 * in five steps. Another customer's request, or none, answers 404; a staff token 403.
 */
export async function getQuoteRequestProgress(
  requestId: string,
  signal?: AbortSignal,
): Promise<QuoteRequestProgress> {
  const { data } = await api.get<unknown>(
    `/design-project-quote-requests/mine/${encodeURIComponent(requestId)}/progress`,
    signal ? { signal } : {},
  );
  return quoteRequestProgressDtoSchema.parse(data);
}
