import { isReturned } from "./lifecycle";
import type { Design, DesignProject, ProjectQuoteRequest } from "./types";

// The rules of a customer's project quote request (docs 12 §4.8, §4.11; BE `QuoteRequestRules`,
// `DesignProjectController`, PR #560: only a project asks a quote). Client-side only: the BE checks
// every one of them again.

/** The most cartons one request asks (BE `QuoteRequestRules.MAX_CARTONS`); a suggestion only (14 BR-22). */
export const MAX_QUOTE_CARTONS = 1_000_000;

/** A project request names 1 to 20 designs (BE `@Size(min = 1, max = 20)`, docs 12 §4.11.34). */
export const MAX_PROJECT_QUOTE_LINES = 20;

const VN_DAY = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** The calendar day of `at` in Vietnam, `YYYY-MM-DD` (the BE's `BusinessCalendar.date`). */
export function vnDateOf(at: Date): string {
  const parts = VN_DAY.formatToParts(at);
  const part = (type: "year" | "month" | "day") => parts.find((p) => p.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** Today in Vietnam: the earliest desired delivery date a request may name (today itself allowed). */
export const vnToday = () => vnDateOf(new Date());

/**
 * Whether a design can be a line of its project's quote request (BR-25, BE PR #560): one approved,
 * one waiting for review, or a returned draft; a draft never submitted is refused (409
 * `DESIGN_NOT_APPROVED`). A closed project still asks, over its approved designs only (owner
 * decision 2026-12-01; anything else is 409 `DESIGN_PROJECT_ARCHIVED`).
 */
export function mayJoinProjectQuote(
  design: Pick<Design, "status" | "lastReturn">,
  projectStatus: DesignProject["status"],
): boolean {
  if (design.status === "APPROVED") return true;
  if (projectStatus !== "ACTIVE") return false;
  return design.status === "PENDING_REVIEW" || isReturned(design);
}

/**
 * The open request is ready to quote (every line approved: `approvedCount == lineCount`) and adding
 * this design would make the quote wait for its approval: the customer is told before sending.
 */
export const wouldHoldQuote = (
  request: Pick<ProjectQuoteRequest, "approvedCount" | "lineCount"> | null,
  design: Pick<Design, "status">,
): boolean =>
  request !== null &&
  request.lineCount > 0 &&
  request.approvedCount === request.lineCount &&
  design.status !== "APPROVED";
