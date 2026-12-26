import { describe, expect, it } from "vitest";

import { quoteDtoSchema } from "../schemas";
import { customerHistory, quoteStatesOf, shownLine } from "../selectors";
import { beSentQuote } from "./fixtures";

describe("shownLine", () => {
  it("shows the accepted figures once accepted", () => {
    const accepted = quoteDtoSchema.parse({
      ...beSentQuote,
      status: "ACCEPTED",
      lines: [
        {
          ...beSentQuote.lines[0],
          acceptedCartons: 100,
          acceptedUnits: 100_000,
          acceptedUnitPrice: 1050,
          acceptedLineTotal: 105_000_000,
          acceptedTax: 8_400_000,
        },
      ],
    });
    expect(shownLine(accepted.lines[0]!)).toMatchObject({
      cartons: 100,
      unitPrice: 1050,
      lineTotal: 105_000_000,
    });
  });
});

describe("quoteStatesOf", () => {
  const row = (id: string, status: "SENT" | "CONVERTED", kind?: string) => ({
    id,
    status,
    kind,
    validUntil: "2026-12-20T10:00:00Z",
  });

  it("says where each quote stands, and which of them waits for the customer", () => {
    const states = quoteStatesOf(
      [row("a", "SENT"), row("b", "CONVERTED"), row("c", "CONVERTED", "SUPPLEMENT")],
      new Date("2026-12-19T00:00:00Z"),
    );
    // Its last day is said only while an answer is waited for.
    expect(states.get("a")).toEqual({
      label: "Chờ Quý khách trả lời",
      waits: true,
      until: "20/12/2026",
    });
    expect(states.get("b")).toEqual({ label: "Đã tạo đơn", waits: false, until: null });
    expect(states.get("c")?.label).not.toBe("Đã tạo đơn");
  });

  it("has nothing wait once its last day is over, whatever the list still says", () => {
    const states = quoteStatesOf([row("a", "SENT")], new Date("2026-12-21T00:00:00Z"));
    expect(states.get("a")).toEqual({ label: "Hết hiệu lực", waits: false, until: null });
  });
});

describe("customerHistory", () => {
  const row = (revision: number, fromStatus: string | undefined, toStatus: string) => ({
    revision,
    ...(fromStatus ? { fromStatus } : {}),
    toStatus,
    changedAt: "2099-11-20T02:00:00Z",
  });

  it("customerHistory bỏ dòng Nháp (lập báo giá và Sale mở lại)", () => {
    const history = quoteDtoSchema.parse({
      ...beSentQuote,
      history: [
        row(1, undefined, "DRAFT"),
        row(1, "DRAFT", "SENT"),
        row(1, "SENT", "CHANGES_REQUESTED"),
        row(2, "CHANGES_REQUESTED", "DRAFT"),
      ],
    }).history;
    expect(customerHistory(history, 1).map((entry) => entry.toStatus)).toEqual([
      "SENT",
      "CHANGES_REQUESTED",
    ]);
  });

  it("Sale bỏ bản sửa: dòng Đã hủy không ghi bản sửa 2", () => {
    const history = quoteDtoSchema.parse({
      ...beSentQuote,
      history: [row(1, "DRAFT", "SENT"), row(2, "DRAFT", "CANCELLED")],
    }).history;
    const [sent, cancelled] = customerHistory(history, 1);
    expect(sent?.revision).toBe(1);
    expect(cancelled).toMatchObject({ toStatus: "CANCELLED", revision: null });
  });
});
