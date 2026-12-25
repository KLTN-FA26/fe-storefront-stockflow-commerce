import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { formatNumber } from "@/lib/format/number";
import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";

import { isReturned, isUnderReview } from "../lifecycle";
import { currentQuoteRequest } from "../quote-request-queries";
import { reservedQuoteDesignIds } from "../quote-request-rules";
import { answeringQuote } from "./quote-request-status";

import type { Design, DesignProject, ProjectQuoteRequest } from "../types";

/** What a project waits for, told from its designs and its quote requests. */
export type StandingKind =
  | "closed"
  | "quoted"
  | "drafting"
  | "merging"
  | "asked"
  | "ready"
  | "returned"
  | "review"
  | "drafts"
  | "empty";

export interface ProjectStanding {
  kind: StandingKind;
  /** Its designs by where each stands; a returned one is not counted among the drafts. */
  approved: number;
  waiting: number;
  returned: number;
  drafts: number;
  /** Approved designs that no request and no quote in play holds: what a quote can be asked for now. */
  free: number;
  request: ProjectQuoteRequest | null;
  quote: { id: string; number: string } | null;
  /** The design to go on with: one an open request waits for, else one sent back, else the draft touched last. */
  resume: Design | null;
}

function kindOf(
  project: Pick<DesignProject, "status">,
  counts: Pick<ProjectStanding, "approved" | "waiting" | "returned" | "drafts">,
  request: ProjectQuoteRequest | null,
  quote: ProjectStanding["quote"],
  back: Design | null,
): StandingKind {
  if (project.status === "ARCHIVED") return "closed";
  if (quote) return "quoted";
  if (request?.closedOutcome === "QUOTED" || request?.closedOutcome === "MERGED") return "drafting";
  // Asked, but one of its designs is with the customer again: nothing goes on until that one is sent.
  if (back) return isReturned(back) ? "returned" : "drafts";
  if (request?.status === "OPEN") return isPendingMergeAsk(request) ? "merging" : "asked";
  // An approved design can be asked for at once, whatever the others still wait for.
  if (counts.approved > 0) return "ready";
  if (counts.returned > 0) return "returned";
  if (counts.waiting > 0) return "review";
  return counts.drafts > 0 ? "drafts" : "empty";
}

export function projectStanding(
  project: Pick<DesignProject, "status">,
  designs: readonly Design[],
  requests: readonly ProjectQuoteRequest[] | undefined,
): ProjectStanding {
  const live = designs.filter((design) => design.status !== "ARCHIVED");
  const returned = live.filter(isReturned);
  const drafts = live.filter((design) => design.status === "DRAFT" && !isReturned(design));
  const approved = live.filter((design) => design.status === "APPROVED");
  const reserved = reservedQuoteDesignIds(requests);
  const request = currentQuoteRequest(requests);
  const quote = request ? answeringQuote(request) : null;
  const held = new Set(
    request?.status === "OPEN" ? request.lines.map(({ designId }) => designId) : [],
  );
  const back = [...returned, ...drafts].find((design) => held.has(design.id)) ?? null;
  const counts = {
    approved: approved.length,
    waiting: live.filter((design) => isUnderReview(design.status)).length,
    returned: returned.length,
    drafts: drafts.length,
  };
  return {
    kind: kindOf(project, counts, request, quote, back),
    ...counts,
    free: approved.filter((design) => !reserved.has(design.id)).length,
    request,
    quote,
    resume: back ?? returned[0] ?? drafts[0] ?? null,
  };
}

const countOf = ({ approved, waiting, returned, drafts }: ProjectStanding) =>
  approved + waiting + returned + drafts;

/** Where a project stands, in the words its shelf and its own page share. */
export function standingName(standing: ProjectStanding): string {
  const { kind, approved, returned, request } = standing;
  const all = countOf(standing);
  switch (kind) {
    case "closed":
      return "Đã đóng";
    case "quoted":
      return "Đã có báo giá";
    case "drafting":
      return "Đang soạn báo giá";
    case "merging":
      return M.waiting(request?.merge?.quoteNumber);
    case "asked":
      return "Đang chờ báo giá";
    case "ready":
      return approved < all
        ? `Đã duyệt ${formatNumber(approved)}/${formatNumber(all)} bản`
        : all > 1
          ? `Đã duyệt cả ${formatNumber(all)} bản`
          : "Bản thiết kế đã duyệt";
    case "returned":
      return `Cần sửa ${formatNumber(returned)} bản`;
    case "review":
      return "Đang duyệt";
    case "drafts":
      return "Đang thiết kế";
    case "empty":
      return "Chưa có bản thiết kế";
  }
}

/** What else its designs wait for, beside the name of where it stands: "1 bản cần sửa, 2 bản nháp". */
export function standingRest(standing: ProjectStanding): string | null {
  const { kind, waiting, returned, drafts } = standing;
  if (kind !== "ready") {
    const all = countOf(standing);
    return all > 0 ? `${formatNumber(all)} bản` : null;
  }
  const rest = [
    returned > 0 ? `${formatNumber(returned)} bản cần sửa` : null,
    waiting > 0 ? `${formatNumber(waiting)} bản đang duyệt` : null,
    drafts > 0 ? `${formatNumber(drafts)} bản nháp` : null,
  ].filter((part) => part !== null);
  return rest.length > 0 ? rest.join(", ") : null;
}

/** The project waits for the customer, not for us. */
const THEIRS: ReadonlySet<StandingKind> = new Set([
  "quoted",
  "ready",
  "returned",
  "drafts",
  "empty",
]);
export const waitsOnCustomer = ({ kind }: ProjectStanding) => THEIRS.has(kind);
