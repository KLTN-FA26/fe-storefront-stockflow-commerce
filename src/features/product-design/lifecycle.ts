import type { SemanticTone } from "@/lib/domain/types";

import type { Design, DesignStatus } from "./types";

// The lifecycle of docs 12 §4 (spec 2026-11-09 §3) + FE-02 §2 (BE feat/design-print-methods): DRAFT → SALES_REVIEW
// (Sale looks first) → PENDING_REVIEW (the Production Coordinator) → APPROVED. Sale or the coordinator returning it,
// or the customer withdrawing it while Sale has not decided, sends it back to DRAFT; a deleted DRAFT is ARCHIVED.
// Client-side gating only: the server decides and re-checks every move.

/** Where a design may go from each status (spec §3.2). */
export const DESIGN_TRANSITIONS: Record<DesignStatus, readonly DesignStatus[]> = {
  // save (version + 1, docs 12 BR-11), submit on a preflight Pass (BR-05, BR-07) - to Sale first (FE-02 §A8),
  // delete (BR-16)
  DRAFT: ["DRAFT", "SALES_REVIEW", "ARCHIVED"],
  // Sale forwards it to the coordinator or returns it; the customer withdraws it (FE-02 §A10)
  SALES_REVIEW: ["PENDING_REVIEW", "DRAFT"],
  // the reviewer (Production Coordinator) approves (BR-08) or returns it with a reason (BR-06)
  PENDING_REVIEW: ["APPROVED", "DRAFT"],
  // final and read-only (BR-09); a change is a new DRAFT made by a revision (BR-12)
  APPROVED: [],
  // never restored (BR-16)
  ARCHIVED: [],
};

/** Waiting for a decision - Sale's (`SALES_REVIEW`) or the Production Coordinator's (`PENDING_REVIEW`), FE-02 §2. */
export const isUnderReview = (status: DesignStatus): boolean =>
  status === "SALES_REVIEW" || status === "PENDING_REVIEW";

/** No way out of these (spec §3.2). */
export const TERMINAL_STATUSES: ReadonlySet<DesignStatus> = new Set(["APPROVED", "ARCHIVED"]);

export type DesignAction =
  "edit" | "rename" | "save" | "submit" | "delete" | "createRevision" | "withdraw";

/**
 * What the customer may do in each status (spec §3.1). A DRAFT is theirs to change; PENDING_REVIEW
 * is locked while it is reviewed (docs 12 BR-07); an APPROVED design only seeds a revision (BR-12).
 * A quote is asked through the design's project (`mayJoinProjectQuote`, BE PR #560), not here.
 * `submit` is further blocked while preflight fails (BR-05): the studio knows that, not this table.
 */
const ACTIONS: Record<DesignStatus, readonly DesignAction[]> = {
  DRAFT: ["edit", "rename", "save", "submit", "delete"],
  // locked while Sale looks at it; the customer may take it back until Sale decides (FE-02 §A10)
  SALES_REVIEW: ["withdraw"],
  PENDING_REVIEW: [],
  APPROVED: ["createRevision"],
  ARCHIVED: [],
};

export const allowedActions = (design: Pick<Design, "status">): readonly DesignAction[] =>
  ACTIONS[design.status];

/**
 * Label, tone (special > danger > positive > warning > info > muted > neutral), whether the studio
 * lets the customer edit, and a one-line "what happens next". ARCHIVED is never listed or opened.
 */
export const DESIGN_STATUS_META: Record<
  DesignStatus,
  { label: string; tone: SemanticTone; editable: boolean; hint: string }
> = {
  DRAFT: {
    label: "Bản nháp",
    tone: "neutral",
    editable: true,
    hint: "Thiết kế được lưu tự động. Khi xong, bấm Gửi duyệt.",
  },
  SALES_REVIEW: {
    label: "Chờ Sale xem",
    tone: "info",
    editable: false,
    hint: "Sale đang xem thiết kế trước khi chuyển sang duyệt kỹ thuật. Bạn nhận thông báo khi có kết quả.",
  },
  PENDING_REVIEW: {
    label: "Chờ duyệt kỹ thuật",
    tone: "info",
    editable: false,
    hint: "Điều phối sản xuất đang duyệt kỹ thuật. Bạn nhận thông báo khi có kết quả.",
  },
  APPROVED: {
    label: "Đã duyệt",
    tone: "positive",
    editable: false,
    hint: "Thiết kế đã duyệt và không sửa được nữa. Muốn thay đổi, hãy tạo bản sửa.",
  },
  ARCHIVED: {
    label: "Đã xóa",
    tone: "muted",
    editable: false,
    hint: "Bản nháp đã xóa.",
  },
};

/** The secondary badge of a returned draft (spec §3.1). */
export const RETURNED_META: { label: string; tone: SemanticTone } = {
  label: "Bị trả lại",
  tone: "warning",
};

/** A DRAFT Sale or the reviewer (Production Coordinator) sent back: it carries the latest return (docs 12 BR-06). */
export const isReturned = (design: Pick<Design, "status" | "lastReturn">): boolean =>
  design.status === "DRAFT" && design.lastReturn !== null;
