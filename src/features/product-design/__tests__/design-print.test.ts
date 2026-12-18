import { describe, expect, it } from "vitest";

import { designDraftDtoSchema } from "../design-dtos";
import { toDesign } from "../design-mappers";
import { DESIGN_STATUS_META, isReturned, isUnderReview } from "../lifecycle";
import { designDraftDto } from "./fixtures";

// FE-02 §A9 (BE feat/design-print-methods): `print`, `lastReturn`, and SALES_REVIEW ("Chờ Sale xem").
const parse = (overrides: Record<string, unknown>) =>
  toDesign(designDraftDtoSchema.parse(designDraftDto(overrides)), null);

describe("a design's print choice", () => {
  it("reads print with the counted colours, and the confirmed print of an approved design", () => {
    const design = parse({
      status: "APPROVED",
      print: {
        methodCode: "SCREEN",
        methodName: "In lụa",
        layout: "ONE_SIDE",
        countedColours: 2,
        reviewFlags: [],
        confirmed: {
          methodCode: "SCREEN",
          methodName: "In lụa",
          layout: "ONE_SIDE",
          colourCount: 2,
          plateCount: 3,
        },
      },
    });
    expect(design.print).toEqual({
      methodCode: "SCREEN",
      methodName: "In lụa",
      layout: "ONE_SIDE",
      countedColours: 2,
      maxColours: null,
      overLimitPolicy: null,
      confirmed: {
        methodName: "In lụa",
        layout: "ONE_SIDE",
        colourCount: 2,
        plateCount: 3,
        overLimitReason: null,
      },
    });
  });

  it("is null before the customer picks a print method", () => {
    expect(parse({}).print).toBeNull();
  });
});

describe("the last return of a draft", () => {
  const lastReturn = {
    decision: "SALES_RETURNED",
    notes: "Anh muốn in quanh thân, đổi sang offset",
    returnedBy: "0193",
    returnedAt: "2026-12-14T03:10:00Z",
    issues: [{ rule: "OTHER", surfaceCode: "BODY", elementId: "img-1", note: "Logo cần lớn hơn" }],
    suggestedPrintMethodCode: "OFFSET",
    suggestedPrintLayout: "FULL_WRAP",
  };

  it("says Sale returned it, with the issues and the suggested print choice", () => {
    const design = parse({ status: "DRAFT", lastReturn });
    expect(isReturned(design)).toBe(true);
    expect(design.lastReturn).toEqual({
      reason: "Anh muốn in quanh thân, đổi sang offset",
      returnedAt: "2026-12-14T03:10:00Z",
      by: "SALES",
      issues: [
        { rule: "OTHER", surfaceCode: "BODY", elementId: "img-1", note: "Logo cần lớn hơn" },
      ],
      suggestion: { methodCode: "OFFSET", layout: "FULL_WRAP" },
    });
  });

  it("RETURNED is the Production Coordinator; half a suggestion is none", () => {
    const design = parse({
      status: "DRAFT",
      lastReturn: { ...lastReturn, decision: "RETURNED", suggestedPrintLayout: undefined },
    });
    expect(design.lastReturn?.by).toBe("REVIEWER");
    expect(design.lastReturn?.suggestion).toBeNull();
  });

  it("an older BE: reviewNotes still marks the return, by nobody known", () => {
    const design = parse({
      status: "DRAFT",
      reviewNotes: "Sửa logo",
      reviewedAt: "2026-12-01T00:00:00Z",
    });
    expect(design.lastReturn).toMatchObject({
      reason: "Sửa logo",
      by: null,
      issues: [],
      suggestion: null,
    });
  });

  it("only a DRAFT is returned", () => {
    expect(parse({ status: "SALES_REVIEW", lastReturn }).lastReturn).toBeNull();
  });
});

describe("SALES_REVIEW", () => {
  it("parses, reads 'Chờ Sale xem', is locked and counts as under review", () => {
    const design = parse({ status: "SALES_REVIEW" });
    expect(design.status).toBe("SALES_REVIEW");
    expect(DESIGN_STATUS_META.SALES_REVIEW).toMatchObject({
      label: "Chờ Sale xem",
      editable: false,
    });
    expect(DESIGN_STATUS_META.PENDING_REVIEW.label).toBe("Chờ duyệt kỹ thuật");
    expect(isUnderReview("SALES_REVIEW")).toBe(true);
    expect(isUnderReview("PENDING_REVIEW")).toBe(true);
    expect(isUnderReview("DRAFT")).toBe(false);
  });
});

describe("a 422 finding's level (FE-02 §A8)", () => {
  it("only BLOCK fails; REVIEW reads 'Cần soát:', NOTE is a note; no level (older BE) fails", async () => {
    const { toPreflightIssues } = await import("../design-mappers");
    const issues = toPreflightIssues([
      { rule: "PRINT_FILE_BLEED", level: "BLOCK", values: { bleedMm: 3 } },
      { rule: "SPECIAL_INK", level: "REVIEW", values: { hex: "#C0C0C0" } },
      { rule: "TEXT_TOO_SMALL", level: "NOTE", values: { sizePt: 5.5, minPt: 6 } },
      { rule: "EMPTY_DESIGN" },
    ]);
    expect(issues.map((issue) => issue.level)).toEqual(["fail", "note", "note", "fail"]);
    expect(issues[0]?.message).toBe(
      "File in thiếu phần tràn lề 3 mm. Hãy xuất lại file rồi gửi lại.",
    );
    expect(issues[1]?.message).toBe(
      "Cần soát: Mực #C0C0C0 là mực đặc biệt: Điều phối sản xuất sẽ kiểm tra.",
    );
    expect(issues[2]?.message).toBe("Chữ 5,5 pt nhỏ hơn mức tối thiểu 6 pt của cách in.");
  });
});
