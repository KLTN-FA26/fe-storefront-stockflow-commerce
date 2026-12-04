import { isReturned } from "./lifecycle";
import { desiredDatesFormOf } from "./quote-request-date-values";
import type {
  Design,
  DesignProject,
  DesignStatus,
  ProjectQuoteFormValues,
  ProjectQuoteRequest,
} from "./types";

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

/* ── The rows of the project quote dialog ─────────────────────────────── */

/** One row: the designs that can join the request ("add"), or the open request's lines ("edit"). */
export type QuoteRow = {
  designId: string;
  name: string;
  /** The variant, when the project's designs name it. */
  detail?: string | undefined;
  status: DesignStatus;
  returned: boolean;
  returnReason?: string | null | undefined;
  unitsPerCarton?: number | null | undefined;
  /** Not to be chosen: a design not approved in a closed project. */
  disabled: boolean;
  /** The row's starting values. */
  chosen: boolean;
  cartons: string;
};

/**
 * The designs that can join the request and are not on it yet, in the page's order (an approved,
 * waiting or returned design; approved only in a closed project). A single one starts chosen.
 */
export function addRowsOf(
  designs: readonly Design[],
  open: ProjectQuoteRequest | null,
  projectStatus: DesignProject["status"],
): QuoteRow[] {
  const rows = designs.filter((design) => mayJoinProjectQuote(design, projectStatus));
  const fresh = rows.filter((design) => !open?.lines.some((line) => line.designId === design.id));
  return rows.map((design) => ({
    designId: design.id,
    name: design.name,
    detail: design.variant.label,
    status: design.status,
    returned: isReturned(design),
    unitsPerCarton: design.unitsPerCarton,
    disabled: false,
    chosen: fresh.length === 1 && fresh[0]?.id === design.id,
    cartons: "",
  }));
}

/**
 * The lines of the open request, each kept with its cartons. In a closed project a line whose
 * design is not approved cannot be kept (409 `DESIGN_PROJECT_ARCHIVED`): it starts unchosen, locked.
 */
export function editRowsOf(
  designs: readonly Design[],
  request: ProjectQuoteRequest,
  projectStatus: DesignProject["status"],
): QuoteRow[] {
  return request.lines.map((line) => {
    const design = designs.find((candidate) => candidate.id === line.designId);
    const locked = projectStatus !== "ACTIVE" && line.designStatus !== "APPROVED";
    return {
      designId: line.designId,
      name: line.designName,
      detail: design?.variant.label,
      status: line.designStatus,
      returned: line.designStatus === "DRAFT" && !!line.returnReason,
      returnReason: line.returnReason,
      unitsPerCarton: design?.unitsPerCarton,
      disabled: locked,
      chosen: !locked,
      cartons: String(line.cartons),
    };
  });
}

/** The dialog's starting values: the rows, and the dates of the request edited (none on an add). */
export const formValuesOf = (
  rows: readonly QuoteRow[],
  request?: Pick<ProjectQuoteRequest, "desiredDeliveryDate" | "desiredDeliveryDates"> | null,
): ProjectQuoteFormValues => ({
  lines: rows.map(({ designId, chosen, cartons }) => ({ designId, chosen, cartons })),
  ...desiredDatesFormOf(request?.desiredDeliveryDate, request?.desiredDeliveryDates),
});

/** The dates a request holds, as an add that sends none keeps them. */
export type KeptDates = Pick<ProjectQuoteRequest, "desiredDeliveryDate" | "desiredDeliveryDates">;

/**
 * What an add sending no date keeps (BE PR #622 `addLines` / `askMerge`: dates left out keep the
 * request's, one date replaces the whole list): the address's open request, or — when the lines go
 * into a live quote — the merge ask waiting on it. Null when nothing is kept (no request yet, or a
 * new merge ask); undefined when the waiting merge ask is not read yet, so no date is claimed.
 */
export function keptDatesOf(
  openRequest: KeptDates | null | undefined,
  mergeTarget: { pendingMergeAsk?: string | null | undefined } | null,
  requests: readonly (KeptDates & { id: string })[] | undefined,
): KeptDates | null | undefined {
  if (!mergeTarget) return openRequest ?? null;
  if (!mergeTarget.pendingMergeAsk) return null;
  if (!requests) return undefined;
  return requests.find((request) => request.id === mergeTarget.pendingMergeAsk) ?? null;
}
