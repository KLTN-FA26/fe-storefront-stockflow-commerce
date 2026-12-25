import { describe, expect, it } from "vitest";

import { stepReached } from "@/lib/domain/deal-steps";

import { quoteSheets, stepsOfQuote } from "../quote-steps";
import type { QuoteStatus } from "../types";

const quote = {
  quoteNumber: "QT-20261120-9001",
  requestedDeliveryDate: "2099-12-09",
  supplement: null,
};

const sheets = (status: QuoteStatus, of: Parameters<typeof quoteSheets>[0] = quote) =>
  Object.fromEntries(
    (quoteSheets(of, status) ?? []).map(({ id, state, fact }) => [id, { state, fact }]),
  );

/** Which step a quote stands at; null when no way of a deal is shown for it. */
const standsAt = (status: QuoteStatus) => {
  const steps = stepsOfQuote(status);
  return steps && stepReached(steps).id;
};

describe("how far a quote has come", () => {
  it.each(["SENT", "CHANGES_REQUESTED"] as const)(
    "%s: the quote itself is what is being settled",
    (status) => {
      expect(standsAt(status)).toBe("quote");
    },
  );

  it.each(["ACCEPTED", "CONVERTED"] as const)(
    "%s: the contract is being drawn up, though the order cannot be opened yet",
    (status) => {
      expect(standsAt(status)).toBe("contract");
    },
  );

  it.each(["EXPIRED", "CANCELLED"] as const)(
    "%s: goes no further, so no way ahead is shown",
    (status) => {
      expect(stepsOfQuote(status)).toBeNull();
      expect(quoteSheets(quote, status)).toBeNull();
    },
  );

  it("does not take a status newer than this FE for a closed quote", () => {
    expect(standsAt("UNKNOWN")).toBe("quote");
  });
});

describe("the papers a quote will bring with it", () => {
  it("promises each one by what comes before it", () => {
    expect(sheets("SENT")).toEqual({
      quote: { state: "now", fact: "QT-20261120-9001" },
      contract: { state: "next", fact: "Sau khi chấp nhận" },
      payments: { state: "next", fact: "Theo hợp đồng" },
      production: { state: "next", fact: "Sau khi ký hợp đồng" },
      shipping: { state: "next", fact: "Yêu cầu giao 09/12/2099" },
      invoices: { state: "next", fact: "Sau mỗi đợt giao" },
    });
  });

  it("says we are drawing up the contract once the quote is accepted", () => {
    expect(sheets("ACCEPTED").quote).toMatchObject({ state: "done" });
    expect(sheets("ACCEPTED").contract).toEqual({ state: "now", fact: "Chúng tôi đang lập" });
  });

  it("names no delivery day when the customer asked for none", () => {
    expect(sheets("SENT", { ...quote, requestedDeliveryDate: null }).shipping?.fact).toBe(
      "Sau khi in xong",
    );
  });

  it("are not shown for a supplementary quote: its order has papers of its own (flow audit §6)", () => {
    const supplement = { kind: "SUPPLEMENT" } as NonNullable<
      Parameters<typeof quoteSheets>[0]["supplement"]
    >;
    expect(quoteSheets({ ...quote, supplement }, "SENT")).toBeNull();
  });
});
