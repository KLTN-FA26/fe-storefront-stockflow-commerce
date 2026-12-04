import { describe, expect, it } from "vitest";

import { quoteDtoSchema } from "../schemas";
import { customerHistory, shownLine, tierFor } from "../selectors";
import { beSentQuote } from "./fixtures";

const quote = quoteDtoSchema.parse(beSentQuote);

describe("price helpers", () => {
  it("tierFor takes the break with the highest start not above the cartons", () => {
    const tiers = quote.lines[0]!.tiers;
    expect(tierFor(tiers, 19)).toBeNull();
    expect(tierFor(tiers, 20)?.unitPrice).toBe(1250);
    expect(tierFor(tiers, 99)?.unitPrice).toBe(1150);
  });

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

  it("Sale bỏ bản sửa: dòng Đã huỷ không ghi bản sửa 2", () => {
    const history = quoteDtoSchema.parse({
      ...beSentQuote,
      history: [row(1, "DRAFT", "SENT"), row(2, "DRAFT", "CANCELLED")],
    }).history;
    const [sent, cancelled] = customerHistory(history, 1);
    expect(sent?.revision).toBe(1);
    expect(cancelled).toMatchObject({ toStatus: "CANCELLED", revision: null });
  });
});
