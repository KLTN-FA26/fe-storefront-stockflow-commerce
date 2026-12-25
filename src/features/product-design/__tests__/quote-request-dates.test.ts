import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DESIRED_DATES_LABELS as D } from "@/constants/desired-delivery-dates";

import { ApiError } from "@/lib/api/error";
import { desiredDeliveryText } from "@/lib/domain/desired-delivery-dates";

import { desiredDatesFormOf, sortedDates } from "../quote-request-date-values";
import { dateRefusalsOf, projectQuoteFieldErrorsOf } from "../quote-request-errors";
import { sharedDateHint } from "../components/quote-request-status";
import { formValuesOf, keptDatesOf } from "../quote-request-rules";
import {
  projectQuoteFormSchema,
  projectQuoteRequestDtoSchema,
  projectQuoteRequestInputSchema,
  quoteRequestFormSchema,
} from "../quote-request-schemas";

// Kế hoạch 2 §C: "Tôi muốn giao nhiều đợt" — 2 to 20 dates, none before today in Vietnam, none twice,
// sent sorted with the first as `desiredDeliveryDate`. Only a hint to Sales.

const D1 = "7d51f000-0000-4000-8000-000000000001";
const PAST = "Ngày giao mong muốn phải từ hôm nay trở đi.";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  // 01:30 on 19 Nov 2026 in Vietnam.
  vi.setSystemTime(new Date("2026-11-18T18:30:00Z"));
});
afterEach(() => vi.useRealTimers());

const issues = (result: { success: boolean; error?: { issues: readonly unknown[] } }) =>
  result.success
    ? []
    : (result.error?.issues ?? []).map((issue) => {
        const { path, message } = issue as { path: PropertyKey[]; message: string };
        return [path.join("."), message];
      });

const project = (dates: Partial<{ multipleDates: boolean; deliveryDates: string[] }>) => ({
  lines: [{ designId: D1, chosen: true, cartons: "10" }],
  desiredDeliveryDate: "2026-11-25",
  ...dates,
});

describe("the form's dates", () => {
  it("sends the list sorted, its first date as desiredDeliveryDate", () => {
    expect(
      projectQuoteFormSchema.parse(
        project({ multipleDates: true, deliveryDates: ["2026-12-20", "2026-11-19", "2027-01-05"] }),
      ),
    ).toEqual({
      lines: [{ designId: D1, cartons: 10 }],
      desiredDeliveryDate: "2026-11-19",
      desiredDeliveryDates: ["2026-11-19", "2026-12-20", "2027-01-05"],
    });
  });

  it("with the switch off sends the one date and no list", () => {
    expect(
      projectQuoteFormSchema.parse(
        project({ multipleDates: false, deliveryDates: ["2026-12-01"] }),
      ),
    ).toEqual({ lines: [{ designId: D1, cartons: 10 }], desiredDeliveryDate: "2026-11-25" });
  });

  it("says on each row what is wrong: blank, past, twice", () => {
    const result = projectQuoteFormSchema.safeParse(
      project({
        multipleDates: true,
        deliveryDates: ["2026-12-01", "", "2026-11-18", "2026-12-01"],
      }),
    );
    expect(issues(result)).toEqual([
      ["deliveryDates.1", D.missing],
      ["deliveryDates.2", PAST],
      ["deliveryDates.3", D.duplicate],
    ]);
  });

  it("asks two dates at least and twenty at most", () => {
    expect(
      issues(
        projectQuoteFormSchema.safeParse(
          project({ multipleDates: true, deliveryDates: ["2026-12-01"] }),
        ),
      ),
    ).toEqual([["deliveryDates", D.tooFew]]);
    const many = Array.from({ length: 21 }, (_, i) => `2027-01-${String(i + 1).padStart(2, "0")}`);
    expect(
      issues(
        projectQuoteFormSchema.safeParse(project({ multipleDates: true, deliveryDates: many })),
      ),
    ).toEqual([["deliveryDates", D.tooMany]]);
  });

  it("checks a design's ask the same way, with its cartons in the same pass", () => {
    const result = quoteRequestFormSchema.safeParse({
      cartons: "0",
      desiredDeliveryDate: "",
      multipleDates: true,
      deliveryDates: ["2026-12-01", "2026-12-01"],
    });
    expect(issues(result)).toEqual([
      ["cartons", "Số thùng từ 1 đến 1.000.000."],
      ["deliveryDates.1", D.duplicate],
    ]);
    expect(
      quoteRequestFormSchema.parse({
        cartons: "3",
        desiredDeliveryDate: "",
        multipleDates: true,
        deliveryDates: ["2026-12-09", "2026-12-01"],
      }),
    ).toEqual({
      cartons: 3,
      desiredDeliveryDate: "2026-12-01",
      desiredDeliveryDates: ["2026-12-01", "2026-12-09"],
    });
  });

  it("keeps blanks last when sorting", () => {
    expect(sortedDates(["2026-12-09", "", "2026-12-01"])).toEqual(["2026-12-01", "2026-12-09", ""]);
  });

  it("opens an edit on the request's list when it suggested several dates", () => {
    expect(desiredDatesFormOf("2026-12-01", ["2026-12-01", "2026-12-09"])).toEqual({
      desiredDeliveryDate: "2026-12-01",
      multipleDates: true,
      deliveryDates: ["2026-12-01", "2026-12-09"],
      desiredBatchCount: "",
    });
    expect(desiredDatesFormOf("2026-12-01", undefined)).toMatchObject({ multipleDates: false });
    expect(formValuesOf([], null)).toMatchObject({ desiredDeliveryDate: "", multipleDates: false });
  });
});

describe("the request's input and answer", () => {
  it("takes 0..20 dates, refuses a duplicate", () => {
    const lines = [{ designId: D1, cartons: 1 }];
    expect(
      projectQuoteRequestInputSchema.safeParse({ lines, desiredDeliveryDates: ["2026-12-01"] })
        .success,
    ).toBe(true);
    expect(
      projectQuoteRequestInputSchema.safeParse({
        lines,
        desiredDeliveryDates: ["2026-12-01", "2026-12-01"],
      }).success,
    ).toBe(false);
  });

  it("reads desiredDeliveryDates when sent, and an answer without it", () => {
    const answer = {
      id: D1,
      projectId: D1,
      projectName: "Bộ ly",
      status: "OPEN",
      version: 0,
      approvedCount: 0,
      lineCount: 0,
      requestedAt: "2026-11-18T10:00:00Z",
      lines: [],
    };
    expect(projectQuoteRequestDtoSchema.parse(answer).desiredDeliveryDates).toBeUndefined();
    expect(
      projectQuoteRequestDtoSchema.parse({ ...answer, desiredDeliveryDates: ["2026-12-01"] })
        .desiredDeliveryDates,
    ).toEqual(["2026-12-01"]);
  });
});

describe("a refusal of the dates", () => {
  it("goes under the list's rows, and the BE's desiredDeliveryDate under the first row", () => {
    const error = new ApiError(400, "VALIDATION_FAILED", "Invalid", [
      { field: "desiredDeliveryDate", message: PAST },
      { field: "desiredDeliveryDates", message: D.tooMany },
      { field: "desiredDeliveryDates[1]", message: D.duplicate },
    ]);
    const found = projectQuoteFieldErrorsOf(error);
    expect(found).not.toBeNull();
    expect(dateRefusalsOf(found!, true)).toEqual([
      ["deliveryDates.0", PAST],
      ["deliveryDates", D.tooMany],
      ["deliveryDates.1", D.duplicate],
    ]);
    expect(dateRefusalsOf({ desiredDeliveryDate: PAST }, false)).toEqual([
      ["desiredDeliveryDate", PAST],
    ]);
  });
});

describe("how the dates read", () => {
  it("names the batches when several, else the one date, else the fallback", () => {
    expect(desiredDeliveryText("2026-12-01", ["2026-12-01", "2026-12-09"], "—")).toBe(
      "Giao 2 đợt: 01/12/2026, 09/12/2026",
    );
    expect(desiredDeliveryText("2026-12-01", undefined, "—")).toBe("01/12/2026");
    expect(desiredDeliveryText(null, null, "—")).toBe("—");
  });
});

describe("what an add with no date keeps (BE PR #622 addLines / askMerge)", () => {
  const several = {
    desiredDeliveryDate: "2027-01-10",
    desiredDeliveryDates: ["2027-01-10", "2027-01-20", "2027-02-05"],
  };
  const waiting = {
    id: "7d51f000-0000-4000-8000-0000000000b1",
    desiredDeliveryDate: "2027-03-01",
    desiredDeliveryDates: null,
  };

  it("says every batch of a request that suggested several, not only the first date", () => {
    expect(sharedDateHint(several)).toBe("Để trống thì giữ 3 đợt, từ 10/01/2027 đến 05/02/2027");
    expect(sharedDateHint({ desiredDeliveryDate: "2027-01-10" })).toBe(
      "Để trống thì giữ ngày 10/01/2027",
    );
    expect(sharedDateHint(null)).toBeNull();
  });

  it("keeps the open request's dates for an ordinary add", () => {
    expect(keptDatesOf(several, null, undefined)).toBe(several);
    expect(keptDatesOf(null, null, undefined)).toBeNull();
  });

  it("keeps the waiting merge ask's dates, not the open request's, when merging into a quote", () => {
    expect(keptDatesOf(several, { pendingMergeAsk: waiting.id }, [waiting])).toBe(waiting);
    // A new merge ask keeps nothing: the BE takes the dates sent, or none.
    expect(keptDatesOf(several, { pendingMergeAsk: null }, [waiting])).toBeNull();
    // Not read yet: no date is claimed.
    expect(keptDatesOf(several, { pendingMergeAsk: waiting.id }, undefined)).toBeUndefined();
  });
});

describe("the desired batch count (HOP-DONG-API 18/12 §10)", () => {
  it("sends the count typed with one date, and none when blank", () => {
    expect(projectQuoteFormSchema.parse({ ...project({}), desiredBatchCount: " 3 " })).toEqual({
      lines: [{ designId: D1, cartons: 10 }],
      desiredDeliveryDate: "2026-11-25",
      desiredBatchCount: 3,
    });
    expect(
      projectQuoteFormSchema.parse({ ...project({}), desiredBatchCount: "" }),
    ).not.toHaveProperty("desiredBatchCount");
  });

  it("refuses a count outside 1..20 under its field", () => {
    for (const typed of ["0", "21", "2.5", "abc"]) {
      expect(
        issues(projectQuoteFormSchema.safeParse({ ...project({}), desiredBatchCount: typed })),
      ).toEqual([["desiredBatchCount", D.batchCountRange]]);
    }
  });

  it("leaves the count out with several dates: the BE takes their count", () => {
    const sent = projectQuoteFormSchema.parse({
      ...project({ multipleDates: true, deliveryDates: ["2026-12-01", "2026-12-20"] }),
      desiredBatchCount: "5",
    });
    expect(sent).not.toHaveProperty("desiredBatchCount");
  });

  it("opens an edit on the request's count, blank when it asked several dates", () => {
    expect(desiredDatesFormOf("2026-12-01", null, 4).desiredBatchCount).toBe("4");
    expect(desiredDatesFormOf(null, ["2026-12-01", "2026-12-20"], 2).desiredBatchCount).toBe("");
    expect(projectQuoteRequestDtoSchema.shape.desiredBatchCount.parse(undefined)).toBeUndefined();
  });

  it("puts a refused count under its field, or under the list when it is on", () => {
    expect(dateRefusalsOf({ desiredBatchCount: "x" }, false)).toEqual([["desiredBatchCount", "x"]]);
    expect(dateRefusalsOf({ desiredBatchCount: "x" }, true)).toEqual([["deliveryDates", "x"]]);
  });
});
