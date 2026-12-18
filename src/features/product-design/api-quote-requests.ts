import { z } from "zod";

import { api } from "@/lib/api/client";

import { withSignal } from "./api-request";
import { quoteOptionsDtoSchema } from "./quote-options-dto";
import { projectQuoteRequestDtoSchema } from "./quote-request-schemas";
import type {
  ProjectQuoteEditInput,
  ProjectQuoteRequest,
  ProjectQuoteRequestInput,
  QuoteRequestOutcome,
} from "./types";

// A customer's quote requests, re-exported by `api.ts`. Only a project asks a quote (owner decision
// 2026-12-01, BE PR #560): `POST/GET /designs/{id}/quote-requests` are gone. The card the sales chat
// shows is posted by the BE after commit (§B.7): nothing here talks to the chat.

const projectPath = (id: string, tail = "") => `/design-projects/${encodeURIComponent(id)}${tail}`;

/** 201: a new request; 200: the open one now asks this (the controllers' `asked.created()`). */
const CREATED = 201;

const linesBody = (input: ProjectQuoteRequestInput) => ({
  lines: input.lines.map(({ designId, cartons, whenAlreadyAsked }) => ({
    designId,
    cartons,
    ...(whenAlreadyAsked ? { whenAlreadyAsked } : {}),
  })),
  ...(!input.destination && input.deliveryAddressId
    ? { deliveryAddressId: input.deliveryAddressId }
    : {}),
  ...(!input.destination && input.desiredDeliveryDate
    ? { desiredDeliveryDate: input.desiredDeliveryDate }
    : {}),
  // Kế hoạch 2 §C: sent only when several dates were suggested; the first is the date above.
  ...(!input.destination && input.desiredDeliveryDates?.length
    ? { desiredDeliveryDates: input.desiredDeliveryDates }
    : {}),
  // HOP-DONG-API 18/12 §10: optional; never with several dates (the BE fills their count).
  ...(!input.destination && input.desiredBatchCount != null && !input.desiredDeliveryDates?.length
    ? { desiredBatchCount: input.desiredBatchCount }
    : {}),
  ...(input.destination ? { destination: input.destination } : {}),
  ...(input.conversationId ? { conversationId: input.conversationId } : {}),
});

async function asked(
  path: string,
  body: object,
): Promise<QuoteRequestOutcome<ProjectQuoteRequest>> {
  const response = await api.post<unknown>(path, body);
  return {
    request: projectQuoteRequestDtoSchema.parse(response.data),
    created: response.status === CREATED,
  };
}

/**
 * `POST /design-projects/{id}/quote-request-lines` `{lines: [{designId, cartons}], desiredDeliveryDate?}`
 * — "Thêm vào yêu cầu báo giá của dự án", on one design or several from the project page. It ADDS:
 * a design already on the open request takes the cartons sent now, every other line stays, and
 * dates left out keep the request's (a merge ask: the waiting ask's); one date replaces the whole
 * list (BE PR #622 `mergeLines` / `askMerge`). 201 opens a request, 200 adds to the open one (or it already
 * asked exactly that). 409 `DESIGN_NOT_APPROVED` / `DESIGN_PROJECT_ARCHIVED` name `details.designIds`.
 * With `destination: {kind: MERGE, quoteId, quoteVersion}` (flow audit §4.3) the lines are a merge
 * ask on that live quote instead: 409 `QUOTE_MERGE_TARGET_CHANGED` / `QUOTE_MERGE_TARGET_INVALID`.
 */
export function addProjectQuoteLines(
  projectId: string,
  input: ProjectQuoteRequestInput,
): Promise<QuoteRequestOutcome<ProjectQuoteRequest>> {
  return asked(projectPath(projectId, "/quote-request-lines"), linesBody(input));
}

/**
 * `POST /design-projects/{id}/quote-requests` `{lines, desiredDeliveryDate?, requestId, version}` —
 * the customer's edit of the open request: it REPLACES every line (a line left out is dropped) and
 * the dates (BE PR #622 `request()`: left out, none; one date, the list is cleared). The form opens
 * on the request's dates, so it always sends what is kept. `requestId` and `version` are always sent together, from the latest
 * read: 409 `CONFLICT` when the request changed since (another tab, a submission, the add button),
 * and nothing is written. Adding a design goes through `addProjectQuoteLines`.
 */
export function editProjectQuoteRequest(
  projectId: string,
  input: ProjectQuoteEditInput,
): Promise<QuoteRequestOutcome<ProjectQuoteRequest>> {
  return asked(projectPath(projectId, "/quote-requests"), {
    ...linesBody(input),
    requestId: input.requestId,
    version: input.version,
  });
}

/**
 * "Rút yêu cầu báo giá" (BR-25.3): the same edit with no line, `{lines: [], requestId, version}`,
 * closes the open request (BE PR #560). Apart from `editProjectQuoteRequest`, whose form wants a
 * line at least.
 */
export function withdrawProjectQuoteRequest(
  projectId: string,
  { requestId, version }: { requestId: string; version: number },
): Promise<QuoteRequestOutcome<ProjectQuoteRequest>> {
  return asked(projectPath(projectId, "/quote-requests"), { lines: [], requestId, version });
}

/** `GET /design-projects/{id}/quote-requests` — the project's requests, newest first (owner only). */
export async function listProjectQuoteRequests(
  projectId: string,
  signal?: AbortSignal,
): Promise<ProjectQuoteRequest[]> {
  const { data } = await api.get<unknown>(
    projectPath(projectId, "/quote-requests"),
    withSignal(signal),
  );
  return z.array(projectQuoteRequestDtoSchema).parse(data);
}

/** Read afresh before sending; the BE remains authoritative if the options change meanwhile. */
export async function getProjectQuoteOptions(
  projectId: string,
  deliveryAddressId?: string,
  signal?: AbortSignal,
) {
  const { data } = await api.get<unknown>(projectPath(projectId, "/quote-options"), {
    params: deliveryAddressId ? { deliveryAddressId } : {},
    ...withSignal(signal),
  });
  return quoteOptionsDtoSchema.parse(data);
}
