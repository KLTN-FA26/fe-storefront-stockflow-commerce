import { describe, expect, it } from "vitest";

import {
  quoteAcceptanceInputSchema,
  quoteChangeRequestInputSchema,
  quoteDtoSchema,
  quotePageDtoSchema,
} from "../schemas";
import { beQuoteRow, beSentQuote, bePage, quoteId } from "./fixtures";

describe("quote DTO schemas", () => {
  it("parses a BE QuoteResponse whose null fields are absent (NON_NULL)", () => {
    const quote = quoteDtoSchema.parse(beSentQuote);
    expect(quote.terms).toBeUndefined();
    expect(quote.accepted).toBeUndefined();
    expect(quote.convertedOrder).toBeUndefined();
    expect(quote.lines[0]).toMatchObject({
      cartons: 60,
      unitsPerCarton: 1000,
      moq: 20,
      taxRate: 8,
    });
    expect(quote.lines[0]!.acceptedCartons).toBeUndefined();
    expect(quote.fees[0]).toMatchObject({ kind: "PLATE_FEE", amount: 1500000, tax: 120000 });
    expect(quote.history.at(-1)).toMatchObject({ fromStatus: "DRAFT", toStatus: "SENT" });
  });

  it("parses explicit nulls the same way", () => {
    const quote = quoteDtoSchema.parse({
      ...beSentQuote,
      terms: null,
      accepted: null,
      convertedOrder: null,
      customerFeedback: null,
    });
    expect(quote.terms).toBeNull();
  });

  it("reads each line's purchasability, absent on an older BE and UNKNOWN for a new verdict", () => {
    const lineWith = (purchasability: unknown) =>
      quoteDtoSchema.parse({
        ...beSentQuote,
        lines: [{ ...beSentQuote.lines[0], purchasability }],
      }).lines[0]!.purchasability;
    expect(quoteDtoSchema.parse(beSentQuote).lines[0]!.purchasability).toBeUndefined();
    expect(lineWith(null)).toBeNull();
    expect(lineWith("PURCHASABLE")).toBe("PURCHASABLE");
    expect(lineWith("PRODUCT_DISCONTINUED")).toBe("PRODUCT_DISCONTINUED");
    expect(lineWith("SOMETHING_NEW")).toBe("UNKNOWN");
  });

  it("keeps a page with lists left out: a quote without fees or history", () => {
    const { fees: _fees, history: _history, ...bare } = beSentQuote;
    const quote = quoteDtoSchema.parse(bare);
    expect(quote.fees).toEqual([]);
    expect(quote.history).toEqual([]);
  });

  it("reads a status newer than the FE as UNKNOWN, not a contract error", () => {
    expect(quoteDtoSchema.parse({ ...beSentQuote, status: "ARCHIVED" }).status).toBe("UNKNOWN");
  });

  it("parses the list page of QuoteRowResponse (no total, no lines)", () => {
    const page = quotePageDtoSchema.parse(bePage([beQuoteRow]));
    expect(page.items[0]).toMatchObject({ quoteNumber: "QT-20261120-9001", status: "SENT" });
    expect(page.items[0]!.convertedOrderId).toBeUndefined();
  });
});

describe("quote input schemas", () => {
  it("accepts { quoteId, version } and carries no lines: the quote as proposed (VC-16)", () => {
    expect(quoteAcceptanceInputSchema.parse({ quoteId, version: 3 })).toEqual({
      quoteId,
      version: 3,
    });
    expect(quoteAcceptanceInputSchema.safeParse({ quoteId, version: -1 }).success).toBe(false);
  });

  it("requires feedback of 1–2000 characters once trimmed", () => {
    const base = { quoteId, version: 3 };
    expect(quoteChangeRequestInputSchema.safeParse({ ...base, feedback: "   " }).success).toBe(
      false,
    );
    expect(
      quoteChangeRequestInputSchema.safeParse({ ...base, feedback: "x".repeat(2001) }).success,
    ).toBe(false);
    expect(quoteChangeRequestInputSchema.parse({ ...base, feedback: " Giảm giá " }).feedback).toBe(
      "Giảm giá",
    );
  });
});
