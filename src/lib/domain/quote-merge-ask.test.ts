import { describe, expect, it } from "vitest";

import {
  NOT_MERGEABLE_FALLBACK,
  NOT_MERGEABLE_REASON_LABELS,
  QUOTE_MERGE_LABELS as M,
} from "@/constants/quote-merge";

import {
  mergeAskSummary,
  notMergeableText,
  pendingMergeAskOn,
  quoteMergeAskDtoSchema,
} from "./quote-merge-ask";

const QUOTE = "5a1e0000-0000-4000-8000-000000000001";
const OTHER = "5a1e0000-0000-4000-8000-000000000002";

describe("mergeAskSummary", () => {
  it("says what became of the ask, in one line", () => {
    const ask = (extra: Record<string, unknown>) =>
      quoteMergeAskDtoSchema.parse({ quoteId: QUOTE, quoteNumber: "QT-1", ...extra });
    expect(mergeAskSummary(ask({ state: "PENDING" }))?.text).toBe(M.waiting("QT-1"));
    expect(mergeAskSummary(ask({ state: "ABSORBED", mergedIntoQuoteNumber: "QT-2" }))?.text).toBe(
      M.merged("QT-2"),
    );
    expect(mergeAskSummary(ask({ state: "DECLINED", declineReason: "Đã chốt" }))).toEqual({
      state: "DECLINED",
      text: M.declined,
      reason: "Đã chốt",
    });
    expect(mergeAskSummary(ask({ state: "WITHDRAWN" }))?.text).toBe(M.withdrawn);
    expect(mergeAskSummary(null)).toBeNull();
  });

  it("finds the waiting ask on one quote only", () => {
    const requests = [
      { id: "a", merge: quoteMergeAskDtoSchema.parse({ quoteId: OTHER, state: "PENDING" }) },
      { id: "b", merge: quoteMergeAskDtoSchema.parse({ quoteId: QUOTE, state: "DECLINED" }) },
      { id: "c", merge: quoteMergeAskDtoSchema.parse({ quoteId: QUOTE, state: "PENDING" }) },
    ];
    expect(pendingMergeAskOn(requests, QUOTE)?.id).toBe("c");
    expect(pendingMergeAskOn([], QUOTE)).toBeNull();
  });
});

describe("notMergeableText", () => {
  it("words every reason the BE gives, and a fallback for one it does not know", () => {
    for (const reason of [
      "EXPIRED",
      "CANCELLED",
      "ACCEPTED_CONVERT_FIRST",
      "CUSTOMER_SIGNED",
      "SIGNED",
      "ORDER_NOT_DRAFT",
      "ORDER_CANCELLED",
      "OTHER_ADDRESS",
      "LEGACY",
      "SUPPLEMENT",
      "SUPPLEMENT_REQUIRED",
    ]) {
      expect(NOT_MERGEABLE_REASON_LABELS[reason], reason).toBeTruthy();
      expect(notMergeableText(reason)).toBe(NOT_MERGEABLE_REASON_LABELS[reason]);
    }
    expect(notMergeableText("SOMETHING_NEW")).toBe(NOT_MERGEABLE_FALLBACK);
    expect(notMergeableText(null)).toBe(NOT_MERGEABLE_FALLBACK);
  });
});
