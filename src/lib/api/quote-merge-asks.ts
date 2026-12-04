import { z } from "zod";

import {
  mergeAskRequestDtoSchema,
  type MergeAskRequest,
  type MergeWithdrawalMode,
} from "@/lib/domain/quote-merge-ask";

import { api } from "./client";

// The customer's merge asks (flow audit 2026-12-03 §4), for the quote page and the chat card: the
// project page reads the same requests through its own feature schema. BE DesignProjectController.

export const PROJECT_QUOTE_REQUESTS_PATH = (projectId: string) =>
  `/design-projects/${encodeURIComponent(projectId)}/quote-requests`;
export const MERGE_WITHDRAWAL_PATH = (requestId: string) =>
  `/design-project-quote-requests/${encodeURIComponent(requestId)}/merge-withdrawal`;

/** GET /design-projects/{id}/quote-requests, read for the merge block only (owner only). */
export async function listProjectMergeAsks(
  projectId: string,
  signal?: AbortSignal,
): Promise<MergeAskRequest[]> {
  const { data } = await api.get<unknown>(
    PROJECT_QUOTE_REQUESTS_PATH(projectId),
    signal ? { signal } : {},
  );
  return z.array(mergeAskRequestDtoSchema).parse(data);
}

/**
 * POST /design-project-quote-requests/{id}/merge-withdrawal `{mode}` (§4.5): CLOSE closes the ask,
 * SEPARATE keeps it as the request of its address. 409 QUOTE_MERGE_ASK_NOT_PENDING once Sales
 * decided; 409 QUOTE_REQUEST_DESIGN_ALREADY_ASKED (`details.reason SAME_ADDRESS_HAS_ONE_REQUEST`)
 * for SEPARATE when the address has a request open.
 */
export async function withdrawMergeAsk(
  requestId: string,
  mode: MergeWithdrawalMode,
): Promise<MergeAskRequest> {
  const { data } = await api.post<unknown>(MERGE_WITHDRAWAL_PATH(requestId), { mode });
  return mergeAskRequestDtoSchema.parse(data);
}
