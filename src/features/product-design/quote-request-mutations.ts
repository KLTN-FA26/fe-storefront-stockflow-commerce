import { useMutation, useQueryClient, type QueryClient } from "@tanstack/react-query";

import { hasErrorCode } from "@/lib/api/describe-error";

import { addProjectQuoteLines, editProjectQuoteRequest, withdrawProjectQuoteRequest } from "./api";
import { isDesignGone } from "./errors";
import { projectKeys } from "./project-queries";
import { designKeys } from "./queries";
import { isQuoteRequestClosed, isQuoteRequestConflict } from "./quote-request-errors";
import type {
  ProjectQuoteEditInput,
  ProjectQuoteRequest,
  ProjectQuoteRequestInput,
  QuoteRequestOutcome,
} from "./types";

// Asking a project for a quote and what each ask re-reads (only a project asks a quote, BE PR
// #560). An ask does not move a design: the project's requests and the histories change (the BE
// writes `QUOTE_REQUESTED`, `PROJECT_QUOTE_REQUESTED`), nothing else. A refusal that says the
// request, a design or the project moved on re-reads them as well.

/** The answer is the request as it is now: the newest of the list (one is open at a time). */
function asked(
  client: QueryClient,
  projectId: string,
  { request }: QuoteRequestOutcome<ProjectQuoteRequest>,
) {
  client.setQueryData<ProjectQuoteRequest[]>(projectKeys.quoteRequests(projectId), (now = []) => [
    request,
    ...now.filter((had) => had.id !== request.id),
  ]);
  void client.invalidateQueries({ queryKey: projectKeys.quoteRequests(projectId) });
  void client.invalidateQueries({ queryKey: projectKeys.history(projectId) });
  for (const line of request.lines) {
    void client.invalidateQueries({ queryKey: designKeys.history(line.designId) });
  }
}

/**
 * A design no longer approved, the project closed elsewhere, a design gone: the project (its
 * designs come with it) and its requests are read again.
 */
function refused(client: QueryClient, projectId: string, error: unknown) {
  if (
    hasErrorCode(error, "DESIGN_PROJECT_ARCHIVED") ||
    hasErrorCode(error, "DESIGN_NOT_APPROVED") ||
    isDesignGone(error)
  ) {
    void client.invalidateQueries({ queryKey: projectKeys.detail(projectId), exact: true });
    void client.invalidateQueries({ queryKey: projectKeys.quoteRequests(projectId) });
  }
}

/**
 * "Thêm vào yêu cầu báo giá của dự án" on a design, and "Yêu cầu báo giá cả dự án" / "Thêm bản vào
 * yêu cầu" on the project page: `quote-request-lines` adds to the open request or opens one.
 */
export function useAddProjectQuoteLines(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectQuoteRequestInput) => addProjectQuoteLines(projectId, input),
    onSuccess: (outcome) => asked(client, projectId, outcome),
    onError: (error) => refused(client, projectId, error),
  });
}

/**
 * "Rút yêu cầu báo giá": the open request closes (`lines: []` with its `requestId` and `version`).
 * A stale version or a request no longer open is read again by the caller, as for an edit.
 */
export function useWithdrawProjectQuoteRequest(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (request: { requestId: string; version: number }) =>
      withdrawProjectQuoteRequest(projectId, request),
    onSuccess: (outcome) => asked(client, projectId, outcome),
    onError: (error) => {
      if (isQuoteRequestConflict(error) || isQuoteRequestClosed(error)) return;
      refused(client, projectId, error);
    },
  });
}

/**
 * "Sửa yêu cầu báo giá cả dự án": every kept line, with the `requestId` and `version` last read.
 * A stale version (409 `CONFLICT`) or a request no longer open is read again by the dialog itself
 * (`fetchProjectQuoteRequests`), which starts again from the request as it is now.
 */
export function useEditProjectQuoteRequest(projectId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: ProjectQuoteEditInput) => editProjectQuoteRequest(projectId, input),
    onSuccess: (outcome) => asked(client, projectId, outcome),
    onError: (error) => {
      if (isQuoteRequestConflict(error) || isQuoteRequestClosed(error)) return;
      refused(client, projectId, error);
    },
  });
}
