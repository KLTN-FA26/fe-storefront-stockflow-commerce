import type { DesignDraftDto } from "./design-dtos";
import type { Design } from "./types";

// DTO → domain for a design's print choice and last return (FE-02 §A9, BE feat/design-print-methods).

/** `print` → domain; left out → null. */
export function toDesignPrint(dto: DesignDraftDto["print"]): Design["print"] {
  if (!dto) return null;
  const confirmed = dto.confirmed;
  return {
    methodCode: dto.methodCode,
    methodName: dto.methodName,
    layout: dto.layout,
    countedColours: dto.countedColours ?? null,
    maxColours: dto.maxColours ?? null,
    overLimitPolicy: dto.overLimitPolicy ?? null,
    ...(dto.modelKind ? { modelKind: dto.modelKind } : {}),
    confirmed: confirmed
      ? {
          methodName: confirmed.methodName,
          layout: confirmed.layout,
          colourCount: confirmed.colourCount,
          plateCount: confirmed.plateCount,
          overLimitReason: confirmed.overLimitReason ?? null,
        }
      : null,
  };
}

/** BE decision → who returned it: `SALES_RETURNED` = Sale, `RETURNED` = the Production Coordinator. */
const RETURNED_BY: Readonly<Record<string, "SALES" | "REVIEWER">> = {
  SALES_RETURNED: "SALES",
  RETURNED: "REVIEWER",
};

/**
 * The latest return of a DRAFT: the BE's `lastReturn` when it sends one; else (an older BE) `reviewNotes` +
 * `reviewedAt`, set only when the reviewer returns a design and cleared on approval (F-5), `updatedAt` standing in for a
 * missing `reviewedAt`. Not a DRAFT, or no reason → null.
 */
export function toLastReturn(dto: DesignDraftDto): Design["lastReturn"] {
  if (dto.status !== "DRAFT") return null;
  const last = dto.lastReturn;
  if (last) {
    const reason = last.notes?.trim();
    const issues = (last.issues ?? []).map((issue) => ({
      rule: issue.rule,
      surfaceCode: issue.surfaceCode ?? null,
      elementId: issue.elementId ?? null,
      note: issue.note?.trim() || null,
    }));
    const method = last.suggestedPrintMethodCode;
    const layout = last.suggestedPrintLayout;
    return {
      // The BE requires a note on every return; a blank one still marks the draft returned.
      reason: reason || issues.find((issue) => issue.note)?.note || "—",
      returnedAt: last.returnedAt,
      by: RETURNED_BY[last.decision] ?? null,
      issues,
      suggestion: method && layout ? { methodCode: method, layout } : null,
    };
  }
  const reason = dto.reviewNotes?.trim();
  if (!reason) return null;
  return {
    reason,
    returnedAt: dto.reviewedAt ?? dto.updatedAt ?? "",
    by: null,
    issues: [],
    suggestion: null,
  };
}
