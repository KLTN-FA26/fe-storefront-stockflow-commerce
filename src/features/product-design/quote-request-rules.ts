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
// `DesignProjectController`, PR #560: only a project asks a quote). Approval eligibility is also
// restricted client-side by the owner decision of 2026-12-05.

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
 * Only approved designs may join a quote request (owner decision 2026-12-05).
 */
export function mayJoinProjectQuote(
  design: Pick<Design, "status" | "lastReturn">,
  _projectStatus: DesignProject["status"],
): boolean {
  return design.status === "APPROVED";
}

/** Submit guard: unknown IDs and designs no longer approved must not be sent. */
export const areQuoteLinesApproved = (
  lines: readonly { designId: string }[],
  designs: readonly Pick<Design, "id" | "status">[],
): boolean =>
  lines.every((line) =>
    designs.some((design) => design.id === line.designId && design.status === "APPROVED"),
  );

/* ── The rows of the project quote dialog ─────────────────────────────── */

/** One row: the designs that can join the request ("add"), or the open request's lines ("edit"). */
export type QuoteRow = {
  design?: Pick<Design, "previewUrl" | "product"> | undefined;
  customerSku?: string | null | undefined;
  designId: string;
  name: string;
  /** The variant, when the project's designs name it. */
  detail?: string | undefined;
  status: DesignStatus;
  returned: boolean;
  returnReason?: string | null | undefined;
  unitsPerCarton?: number | null | undefined;
  /** Not to be chosen: a design not approved. */
  disabled: boolean;
  /** The row's starting values. */
  chosen: boolean;
  cartons: string;
};

/**
 * Approved designs in the page's order. A single fresh one starts chosen.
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
    design,
    customerSku: design.customerSku,
    name: design.name,
    detail: design.variant.label,
    status: design.status,
    returned: isReturned(design),
    unitsPerCarton: design.unitsPerCarton,
    disabled: !!open?.lines.some((line) => line.designId === design.id),
    chosen: fresh.length === 1 && fresh[0]?.id === design.id,
    cartons: "",
  }));
}

/**
 * The open request's lines, with cartons. Unapproved lines start unchosen and locked.
 */
export function editRowsOf(
  designs: readonly Design[],
  request: ProjectQuoteRequest,
  projectStatus: DesignProject["status"],
): QuoteRow[] {
  return request.lines.map((line) => {
    const design = designs.find((candidate) => candidate.id === line.designId);
    const locked =
      line.designStatus !== "APPROVED" ||
      (design !== undefined && !mayJoinProjectQuote(design, projectStatus));
    return {
      designId: line.designId,
      design,
      customerSku: line.customerSku ?? design?.customerSku,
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

/** Designs reserved by an open request or an answered quote cannot be requested again. */
export const reservedQuoteDesignIds = (requests: readonly ProjectQuoteRequest[] | undefined) =>
  new Set(
    (requests ?? []).flatMap((request) =>
      request.status === "OPEN" ||
      request.closedOutcome === "QUOTED" ||
      request.closedOutcome === "MERGED"
        ? request.lines.map((line) => line.designId)
        : [],
    ),
  );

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
