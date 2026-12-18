import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "@/lib/api/error";

import { projectQuoteFieldErrorsOf, quoteFieldErrorsOf } from "../quote-request-errors";
import {
  mayJoinProjectQuote,
  vnDateOf,
  vnToday,
  areQuoteLinesApproved,
} from "../quote-request-rules";
import {
  projectQuoteFormSchema,
  projectQuoteRequestDtoSchema,
  projectQuoteRequestInputSchema,
  quoteRequestFormSchema,
  quoteRequestInputSchema,
} from "../quote-request-schemas";

// The rules of a quote request (BE `QuoteRequestRules`): 1 to 1,000,000 cartons, a desired date not
// before today in Vietnam (today allowed), 1 to 20 designs named once in a project request.

const D1 = "7d51f000-0000-4000-8000-000000000001";
const D2 = "7d51f000-0000-4000-8000-000000000002";

// 18:30 UTC on 18 Nov is 01:30 on 19 Nov in Vietnam.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-11-18T18:30:00Z"));
});
afterEach(() => vi.useRealTimers());

const messages = (result: { success: boolean; error?: { issues: { message: string }[] } }) =>
  result.success ? [] : (result.error?.issues.map((issue) => issue.message) ?? []);

describe("today in Vietnam", () => {
  it("is the calendar day in Asia/Ho_Chi_Minh, not in UTC", () => {
    expect(vnToday()).toBe("2026-11-19");
    expect(vnDateOf(new Date("2026-11-18T16:59:59Z"))).toBe("2026-11-18");
    expect(vnDateOf(new Date("2026-11-18T17:00:00Z"))).toBe("2026-11-19");
  });
});

describe("quoteRequestInputSchema", () => {
  it.each([1, 120, 1_000_000])("takes %d cartons", (cartons) => {
    expect(quoteRequestInputSchema.safeParse({ cartons }).success).toBe(true);
  });

  it.each([0, -1, 1_000_001, 1.5])("refuses %d cartons", (cartons) => {
    expect(quoteRequestInputSchema.safeParse({ cartons }).success).toBe(false);
  });

  it("takes today in Vietnam and later, refuses the day before (today in UTC)", () => {
    const at = (desiredDeliveryDate: string) =>
      quoteRequestInputSchema.safeParse({ cartons: 1, desiredDeliveryDate });
    expect(at("2026-11-19").success).toBe(true);
    expect(at("2027-01-01").success).toBe(true);
    expect(messages(at("2026-11-18"))).toEqual(["Ngày giao mong muốn phải từ hôm nay trở đi."]);
    expect(at("19/11/2026").success).toBe(false);
  });
});

describe("quoteRequestFormSchema", () => {
  it("turns the typed text into the request: a blank date is no date", () => {
    expect(quoteRequestFormSchema.parse({ cartons: " 120 ", desiredDeliveryDate: "" })).toEqual({
      cartons: 120,
      desiredDeliveryDate: undefined,
    });
    expect(
      quoteRequestFormSchema.parse({ cartons: "5", desiredDeliveryDate: "2026-12-20" }),
    ).toEqual({ cartons: 5, desiredDeliveryDate: "2026-12-20" });
  });

  it("words what is wrong with the cartons", () => {
    const of = (cartons: string) =>
      messages(quoteRequestFormSchema.safeParse({ cartons, desiredDeliveryDate: "" }));
    expect(of("")).toEqual(["Nhập số thùng mong muốn."]);
    expect(of("1,5")).toEqual(["Số thùng là số nguyên dương."]);
    expect(of("0")).toEqual(["Số thùng từ 1 đến 1.000.000."]);
    expect(of("1000001")).toEqual(["Số thùng từ 1 đến 1.000.000."]);
  });
});

describe("project requests", () => {
  it("names 1 to 20 designs, each once", () => {
    const lines = (n: number) =>
      Array.from({ length: n }, (_, i) => ({
        designId: `7d51f000-0000-4000-8000-${String(i).padStart(12, "0")}`,
        cartons: 1,
      }));
    expect(projectQuoteRequestInputSchema.safeParse({ lines: lines(1) }).success).toBe(true);
    expect(projectQuoteRequestInputSchema.safeParse({ lines: lines(20) }).success).toBe(true);
    expect(projectQuoteRequestInputSchema.safeParse({ lines: [] }).success).toBe(false);
    expect(projectQuoteRequestInputSchema.safeParse({ lines: lines(21) }).success).toBe(false);
    const twice = [
      { designId: D1, cartons: 1 },
      { designId: D1, cartons: 2 },
    ];
    expect(messages(projectQuoteRequestInputSchema.safeParse({ lines: twice }))).toEqual([
      "Mỗi thiết kế chỉ chọn một lần trong yêu cầu.",
    ]);
  });

  it("the form sends the chosen rows only, checks their cartons on their row, and one shared date", () => {
    const form = {
      lines: [
        { designId: D1, chosen: true, cartons: "40" },
        { designId: D2, chosen: false, cartons: "" },
      ],
      desiredDeliveryDate: "2026-12-20",
    };
    expect(projectQuoteFormSchema.parse(form)).toEqual({
      lines: [{ designId: D1, cartons: 40 }],
      desiredDeliveryDate: "2026-12-20",
    });

    const wrong = projectQuoteFormSchema.safeParse({
      lines: [
        { designId: D1, chosen: false, cartons: "" },
        { designId: D2, chosen: true, cartons: "0" },
      ],
      desiredDeliveryDate: "2026-11-18",
    });
    expect(wrong.success).toBe(false);
    expect(wrong.error?.issues.map((issue) => [issue.path.join("."), issue.message])).toEqual([
      ["lines.1.cartons", "Số thùng từ 1 đến 1.000.000."],
      ["desiredDeliveryDate", "Ngày giao mong muốn phải từ hôm nay trở đi."],
    ]);

    const none = projectQuoteFormSchema.safeParse({
      lines: [{ designId: D1, chosen: false, cartons: "" }],
      desiredDeliveryDate: "",
    });
    expect(none.error?.issues.map((issue) => issue.path.join("."))).toEqual(["lines"]);
  });
});

describe("the BE's answer", () => {
  const answer = {
    id: "7d51f000-0000-4000-8000-0000000000a1",
    projectId: D2,
    projectName: "Bộ ly",
    customerId: D2,
    status: "OPEN",
    version: 3,
    approvedCount: 1,
    lineCount: 2,
    requestedBy: D2,
    requestedAt: "2026-11-18T03:04:05Z",
    lines: [
      {
        designId: D1,
        designName: "Ly",
        designStatus: "APPROVED",
        customerSku: "LY-1",
        cartons: 120,
      },
      {
        designId: D2,
        designName: "Túi",
        designStatus: "DRAFT",
        returnReason: "Logo bị mờ",
        cartons: 5,
      },
    ],
  };

  it("parses a project request with its version, its counts and a line's return reason", () => {
    const parsed = projectQuoteRequestDtoSchema.parse(answer);
    expect(parsed).toMatchObject({ version: 3, approvedCount: 1, lineCount: 2, status: "OPEN" });
    expect(parsed.lines[1]).toMatchObject({ designStatus: "DRAFT", returnReason: "Logo bị mờ" });
    // The BE leaves a null out.
    expect(parsed.desiredDeliveryDate).toBeUndefined();
    expect(parsed.lines[0]?.returnReason).toBeUndefined();
  });

  it("refuses an answer without the version an edit must send back (BE PR #560)", () => {
    const { version: _version, ...older } = answer;
    expect(projectQuoteRequestDtoSchema.safeParse(older).success).toBe(false);
  });
});

describe("field errors of a refusal", () => {
  it("names a design's ask by its one line, `lines[0]`", () => {
    const refusal = (field: string) =>
      new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ.", [
        { field, message: "Sai", code: "Min" },
      ]);
    expect(quoteFieldErrorsOf(refusal("lines[0].cartons"))).toEqual({ cartons: "Sai" });
    expect(quoteFieldErrorsOf(refusal("desiredDeliveryDate"))).toEqual({
      desiredDeliveryDate: "Sai",
    });
    expect(quoteFieldErrorsOf(refusal("cartons"))).toBeNull();
    expect(quoteFieldErrorsOf(new Error("x"))).toBeNull();
  });

  it("names a project request's lines by the index sent", () => {
    const error = new ApiError(400, "VALIDATION_FAILED", "Dữ liệu không hợp lệ.", [
      { field: "lines[1].cartons", message: "Quá nhiều" },
      { field: "desiredDeliveryDate", message: "Đã qua" },
    ]);
    const found = projectQuoteFieldErrorsOf(error);
    expect(found?.desiredDeliveryDate).toBe("Đã qua");
    expect([...(found?.cartons ?? [])]).toEqual([[1, "Quá nhiều"]]);
  });
});

describe("which designs can join a project's request (BR-25, BE PR #560)", () => {
  const returned = {
    reason: "Sửa",
    returnedAt: "2026-11-17T00:00:00Z",
    by: null,
    issues: [],
    suggestion: null,
  };

  it("in an open project: pending review and drafts cannot be chosen", () => {
    expect(mayJoinProjectQuote({ status: "APPROVED", lastReturn: null }, "ACTIVE")).toBe(true);
    expect(mayJoinProjectQuote({ status: "PENDING_REVIEW", lastReturn: null }, "ACTIVE")).toBe(
      false,
    );
    expect(mayJoinProjectQuote({ status: "DRAFT", lastReturn: returned }, "ACTIVE")).toBe(false);
    expect(mayJoinProjectQuote({ status: "DRAFT", lastReturn: null }, "ACTIVE")).toBe(false);
  });

  it("in a closed project: approved designs only", () => {
    expect(mayJoinProjectQuote({ status: "APPROVED", lastReturn: null }, "ARCHIVED")).toBe(true);
    expect(mayJoinProjectQuote({ status: "PENDING_REVIEW", lastReturn: null }, "ARCHIVED")).toBe(
      false,
    );
    expect(mayJoinProjectQuote({ status: "DRAFT", lastReturn: returned }, "ARCHIVED")).toBe(false);
  });

  it("blocks submission of pending, draft and unknown designs", () => {
    const designs = [
      { id: "approved", status: "APPROVED" as const },
      { id: "pending", status: "PENDING_REVIEW" as const },
      { id: "draft", status: "DRAFT" as const },
    ];
    expect(areQuoteLinesApproved([{ designId: "approved" }], designs)).toBe(true);
    for (const designId of ["pending", "draft", "unknown"]) {
      expect(areQuoteLinesApproved([{ designId: "approved" }, { designId }], designs)).toBe(false);
    }
  });
});
