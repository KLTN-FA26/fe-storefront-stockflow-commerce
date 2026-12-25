import { describe, expect, it } from "vitest";

import { chatMessageDtoSchema } from "../schemas";
import { settledLineOf } from "../settled";

import { cardMessageJson, quotePayload } from "./fixtures";

const NOW = Date.parse("2026-12-25T02:00:00Z");

const lineOf = (
  kind: string,
  payload: Record<string, unknown>,
  state = "OPEN",
  sentAt = "2026-12-01T03:00:00Z",
) => {
  const message = chatMessageDtoSchema.parse(cardMessageJson(kind, payload, { state }, { sentAt }));
  return settledLineOf(message.card!, message.sentAt, NOW);
};

const invoice = (issueDate: string) => ({
  id: "i-1",
  symbol: "1C26TAA",
  invoiceNumber: 101,
  issueDate,
  grandTotal: 45_144_000,
  currency: "VND",
  orderId: "o-1",
  status: "ISSUED",
});

describe("a paper as one line of the talk", () => {
  it("is what became of it, with its kind and number", () => {
    expect(lineOf("QUOTE", quotePayload({ status: "CONVERTED" }))).toEqual({
      kind: "Báo giá",
      number: "BG-20261118-0001",
      said: "Đã chấp nhận",
      at: null,
    });
  });

  it("is none for one that still waits for somebody", () => {
    expect(lineOf("QUOTE", quotePayload())).toBeNull();
    expect(lineOf("QUOTE", quotePayload({ status: "CHANGES_REQUESTED" }))).toBeNull();
  });

  it("is a quote nobody answered in time", () => {
    expect(lineOf("QUOTE", quotePayload({ validUntil: "2026-12-20T00:00:00Z" }))?.said).toBe(
      "Hết hiệu lực",
    );
  });

  it("is a paper a newer one took the place of", () => {
    expect(lineOf("QUOTE", quotePayload(), "SUPERSEDED")?.said).toBe("Đã thay bằng bản mới");
  });

  it("leaves an ask to be merged open until it is answered, then says so", () => {
    const request = (status: string, state?: string) => ({
      scope: "PROJECT",
      requestId: "44444444-4444-4444-8444-444444444444",
      projectId: "55555555-5555-4555-8555-555555555555",
      projectName: "Bộ ly mùa hè",
      status,
      lines: [],
      ...(state ? { merge: { state, quoteNumber: "QT-20261203-0004" } } : {}),
    });
    expect(lineOf("QUOTE_REQUEST", request("CLOSED", "PENDING"))).toBeNull();
    expect(lineOf("QUOTE_REQUEST", request("CLOSED", "DECLINED"))).toBeNull();
    expect(lineOf("QUOTE_REQUEST", request("CLOSED", "ABSORBED"))?.said).toBe("Đã gộp vào báo giá");
    expect(lineOf("QUOTE_REQUEST", request("CLOSED"))?.said).toBe("Đã đóng");
  });

  it("leaves an invoice open while it is news, then keeps its amount in the line", () => {
    expect(lineOf("INVOICE", invoice("2026-12-24"))).toBeNull();
    expect(lineOf("INVOICE", invoice("2026-10-16"))).toMatchObject({
      kind: "Hóa đơn",
      said: expect.stringContaining("45.144.000"),
      at: "2026-10-16",
    });
  });
});
