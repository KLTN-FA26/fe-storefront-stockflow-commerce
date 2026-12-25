"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";

import { formatDate } from "@/lib/format";

import type { KeptDates } from "../quote-request-rules";
import type { ProjectQuoteRequest, QuoteRequestStatus } from "../types";
import type { SemanticTone } from "@/lib/domain/types";

// What every quote-request screen shares: where a request stands in words, and how its facts read.

/** OPEN waits for the sales staff (info); CLOSED was dropped (muted), or answered (below). */
export const STATUS_META: Record<QuoteRequestStatus, { label: string; tone: SemanticTone }> = {
  UNKNOWN: { label: M.statusUnknown, tone: "neutral" },
  OPEN: { label: "Đang chờ báo giá", tone: "info" },
  CLOSED: { label: "Đã đóng", tone: "muted" },
};

export const QUOTED_META = { label: "Đã có báo giá", tone: "positive" } as const;

/**
 * WF-02 FE-2: closed as QUOTED, but the quote is not the customer's to see yet (still a DRAFT, so
 * the BE sends no `quoteId`). It is being written: not "Đã đóng", which reads as an end.
 */
export const DRAFTING_META = { label: "Đang soạn báo giá", tone: "info" } as const;

/** Flow audit §4: a merge ask waits for Sales; one merged closed into the quote that took it. */
export const MERGE_WAITING_META = { label: M.statusWaiting, tone: "info" } as const;

export const MERGED_META = { label: M.statusMerged, tone: "positive" } as const;

/** What a request's closing says about it (R5-5): the fields the BE may not send yet. */
export type ClosedOutcome = Pick<
  ProjectQuoteRequest,
  "status" | "closedOutcome" | "quoteId" | "quoteNumber"
> &
  Partial<Pick<ProjectQuoteRequest, "merge">>;

/** Closed by a quote: QUOTED, or MERGED into a live quote (flow audit §4.1, RequestOutcomes). */
export const ANSWERED = new Set(["QUOTED", "MERGED"]);

/** The quote that answered a closed request, when the BE names it; null otherwise. */
export function answeringQuote(request: ClosedOutcome): { id: string; number: string } | null {
  if (
    request.status !== "CLOSED" ||
    !ANSWERED.has(request.closedOutcome ?? "") ||
    !request.quoteId
  ) {
    return null;
  }
  return { id: request.quoteId, number: request.quoteNumber?.trim() || "" };
}

/**
 * "Đang chờ báo giá"; "Đã có báo giá" once answered with a named quote; "Đang soạn báo giá" when
 * closed as QUOTED before the quote is sent; else "Đã đóng".
 */
export function statusMetaOf(request: ClosedOutcome): { label: string; tone: SemanticTone } {
  if (request.merge?.state === "PENDING" && request.status === "OPEN") return MERGE_WAITING_META;
  if (request.closedOutcome === "MERGED" || request.merge?.state === "ABSORBED") return MERGED_META;
  if (answeringQuote(request)) return QUOTED_META;
  if (request.status === "CLOSED" && request.closedOutcome === "QUOTED") return DRAFTING_META;
  return STATUS_META[request.status];
}

/**
 * The way to the quote that answered a request (SF-UX-10): a closed request read alone looks refused. Nothing when the
 * BE does not name the quote.
 */
export function AnsweringQuoteLink({ request }: { request: ClosedOutcome }) {
  const quote = answeringQuote(request);
  if (!quote) return null;
  return (
    <p className="text-note mt-3">
      <Link
        href={STORE_ROUTES.account.quotes.detail(quote.id)}
        className="text-ink-primary inline-flex min-h-11 items-center rounded-[var(--r-sm)] font-semibold tabular-nums underline underline-offset-4"
      >
        Xem báo giá{quote.number ? ` ${quote.number}` : ""}
      </Link>
    </p>
  );
}

/** The one date a request asks for, shared by every design in it. */
export const DESIRED_DATE_LABEL = "Ngày giao mong muốn";

/**
 * Under the date of an add (`quote-request-lines`): a date left blank keeps the request's dates (BE
 * PR #622), so the field starts blank and says what is kept — every batch when several were
 * suggested, not only the first. Nothing kept: no hint (the picker starts from today anyway).
 */
export function sharedDateHint(kept: KeptDates | null | undefined): string | null {
  const dates = kept?.desiredDeliveryDates ?? [];
  const [first] = dates;
  const last = dates.at(-1);
  if (dates.length > 1 && first && last) {
    return `Để trống thì giữ ${dates.length} đợt, từ ${formatDate(first)} đến ${formatDate(last)}`;
  }
  const day = first ?? kept?.desiredDeliveryDate;
  return day ? `Để trống thì giữ ngày ${formatDate(day)}` : null;
}

/** The red asterisk of a required field, close after its `Label` (whose text stays what the field is called). */
export const REQUIRED_MARK = "after:text-danger after:-ml-1 after:content-['*']";

export const FIELD_ERROR = "text-danger-ink text-note";

export const DIALOG_CONTENT =
  "bg-bg-surface border-border-default max-h-[90dvh] gap-4 overflow-y-auto rounded-[var(--r-xl)] border p-[var(--card-pad)] shadow-[var(--sh-lg)] ring-0";

export const ACTION_BUTTON = "min-h-11 rounded-[var(--r-md)] px-4";

/**
 * A form dialog whose buttons never scroll away (UX round 3, K5): the content is a column that does
 * not scroll, the fields between the header and the footer scroll (`DIALOG_SCROLL_BODY`).
 */
export const DIALOG_CONTENT_FIXED_FOOTER = `${DIALOG_CONTENT} flex flex-col overflow-hidden`;
export const DIALOG_FORM = "flex min-h-0 flex-1 flex-col gap-4";
// One column no wider than the dialog: a long address in the select must not widen the body past it.
export const DIALOG_SCROLL_BODY =
  "-mx-1 grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] content-start gap-4 overflow-y-auto px-1";
// The footer band reaches the dialog's edges: the dialog pads with --card-pad, not the primitive's 1rem.
export const DIALOG_FIXED_FOOTER =
  "-mx-[var(--card-pad)] -mb-[var(--card-pad)] shrink-0 gap-2 rounded-b-[var(--r-xl)] px-[var(--card-pad)]";
