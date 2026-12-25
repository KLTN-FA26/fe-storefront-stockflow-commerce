"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/product-design-quote-request-status-text";
import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";

import { cn } from "@/lib/cn";
import { desiredDeliveryText } from "@/lib/domain/desired-delivery-dates";
import { formatDate, formatNumber } from "@/lib/format";

import { Badge } from "@/components/ui/badge";

import { BADGE, TONE_CLASSES } from "./design-status-badge";

import type { KeptDates } from "../quote-request-rules";
import type { ProjectQuoteRequest, QuoteRequestStatus } from "../types";
import type { SemanticTone } from "@/lib/domain/types";

// What every quote-request screen shares: the status badge, the two fields of an ask, how a
// request's facts read, and the notice once it is sent.

/** OPEN waits for the sales staff (info); CLOSED was dropped (muted), or answered (below). */
export const STATUS_META: Record<QuoteRequestStatus, { label: string; tone: SemanticTone }> = {
  UNKNOWN: { label: M.statusUnknown, tone: "neutral" },
  OPEN: { label: FLOW_TEXT.quoteRequestStatusText1, tone: "info" },
  CLOSED: { label: FLOW_TEXT.quoteRequestStatusText2, tone: "muted" },
};

export const QUOTED_META = { label: FLOW_TEXT.quoteRequestStatusText3, tone: "positive" } as const;

/**
 * WF-02 FE-2: closed as QUOTED, but the quote is not the customer's to see yet (still a DRAFT, so
 * the BE sends no `quoteId`). Sale is writing it: not "Đã đóng", which reads as an end.
 */
export const DRAFTING_META = { label: FLOW_TEXT.quoteRequestStatusText4, tone: "info" } as const;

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
 * "Đang chờ báo giá"; "Đã có báo giá" once answered with a named quote; "Sale đang soạn báo giá"
 * when closed as QUOTED before the quote is sent; else "Đã đóng".
 */
export function statusMetaOf(request: ClosedOutcome): { label: string; tone: SemanticTone } {
  if (request.merge?.state === "PENDING" && request.status === "OPEN") return MERGE_WAITING_META;
  if (request.closedOutcome === "MERGED" || request.merge?.state === "ABSORBED") return MERGED_META;
  if (answeringQuote(request)) return QUOTED_META;
  if (request.status === "CLOSED" && request.closedOutcome === "QUOTED") return DRAFTING_META;
  return STATUS_META[request.status];
}

export function QuoteRequestStatusBadge({ request }: { request: ClosedOutcome }) {
  const { label, tone } = statusMetaOf(request);
  return (
    <Badge data-tone={tone} className={cn(BADGE, TONE_CLASSES[tone])}>
      {label}
    </Badge>
  );
}

/**
 * "QT-… → Xem báo giá" beside the "Đã có báo giá" badge of a request Sales answered (SF-UX-10): a
 * closed request read alone looks refused. Nothing when the BE does not name the quote.
 */
export function AnsweringQuoteLink({ request }: { request: ClosedOutcome }) {
  const quote = answeringQuote(request);
  if (!quote) return null;
  return (
    <p className="text-ink-secondary flex flex-wrap items-center gap-x-2 text-sm">
      {quote.number ? <span className="text-ink-primary font-mono">{quote.number}</span> : null}
      <Link
        href={STORE_ROUTES.account.quotes.detail(quote.id)}
        className="text-accent focus-visible:ring-accent inline-flex min-h-11 items-center gap-1 rounded-sm font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
      >
        {FLOW_TEXT.quoteRequestStatusText5}
        <ArrowRight aria-hidden className="size-4" />
      </Link>
    </p>
  );
}

/** "120 thùng". */
export const cartonsLabel = (cartons: number) =>
  FLOW_TEXT.quoteRequestStatusText6(formatNumber(cartons));

/** A `yyyy-MM-dd` as the customer reads it (Asia/Ho_Chi_Minh); "Chưa chọn" without one. */
/** The one date asked, or "Giao 3 đợt: …" when several were suggested (kế hoạch 2 §C). */
export const desiredDateLabel = (
  date: string | null | undefined,
  dates?: readonly string[] | null | undefined,
) => desiredDeliveryText(date, dates, FLOW_TEXT.quoteRequestStatusText7);

/** The date field of an add: it is the project request's one date, shared by every design. */
export const SHARED_DATE_LABEL = FLOW_TEXT.quoteRequestStatusText8;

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
    return FLOW_TEXT.quoteRequestStatusText11(dates.length, formatDate(first), formatDate(last));
  }
  const day = first ?? kept?.desiredDeliveryDate;
  return day ? FLOW_TEXT.quoteRequestStatusText9(formatDate(day)) : null;
}

/** The red asterisk of a required field, drawn after the label (the label's text stays what the field is called). */
export const REQUIRED_MARK = "after:text-danger after:ml-1 after:content-['*']";

export const FIELD_ERROR = "text-danger-ink text-sm";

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
