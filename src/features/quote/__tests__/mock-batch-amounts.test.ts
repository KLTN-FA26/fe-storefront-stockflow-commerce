import { afterEach, describe, expect, it, vi } from "vitest";

import { MOCK_QUOTE_SEED_IDS as IDS } from "@/lib/api/mock-fixtures/quotes";

import { quoteDtoSchema } from "../schemas";

// USE_MOCK must answer what the real BE answers: the route handlers are captured from the registry,
// then called as the adapter would (as mock-contract.test.ts does).
type Handler = (config: Record<string, unknown>) => { status: number; data: unknown };
const routes = new Map<string, Handler>();
vi.mock("@/lib/api/mock-adapter", () => ({
  registerMockRoute: (method: string, pattern: string, handler: Handler) =>
    routes.set(`${method} ${pattern}`, handler),
}));

const { registerQuoteMockRoutes, resetMockQuotes } = await import("@/lib/api/mock-quotes");
registerQuoteMockRoutes();

const view = (id: string) => {
  const handler = routes.get("GET /quotes/:id");
  if (!handler) throw new Error("no route GET /quotes/:id");
  const result = handler({ _mockParams: { id } });
  return quoteDtoSchema.parse((result.data as { data: unknown }).data);
};

afterEach(() => resetMockQuotes());

describe("mock quotes: no shipping fee, a carton surcharge, amounts per batch (HOP-DONG-API 18/12 §6.7)", () => {
  it("answers no SHIPPING_FEE on any seeded quote (owner 18/12: the price is delivered)", () => {
    for (const id of [IDS.sent, IDS.changesRequested, IDS.converted]) {
      expect(view(id).fees.some((fee) => fee.kind === "SHIPPING_FEE")).toBe(false);
    }
  });

  it("answers its carton surcharge as a fee of per carton × cartons, with the line's reason", () => {
    const quote = view(IDS.changesRequested);
    const surcharge = quote.fees.find((fee) => fee.kind === "CARTON_SURCHARGE");
    expect(surcharge).toMatchObject({ cartonSurchargePerCarton: 3000, cartons: 50 });
    expect(surcharge?.amount).toBe(3000 * 50);
    expect(quote.lines[0]).toMatchObject({
      cartonSurchargePerCarton: 3000,
      cartonSurchargeReason: surcharge?.reason,
    });
  });

  it("answers the SENT quote with one price per line and its batches adding up to the total", () => {
    const quote = view(IDS.sent);
    expect(quote.batchesFixed).toBe(true);
    expect(quote.lines.every((line) => line.tiers.length === 1)).toBe(true);
    expect(quote.lines.map((line) => line.batchCartons)).toEqual([
      [30, 30],
      [15, 15],
    ]);
    expect(quote.batchAmounts.map((row) => row.batchNo)).toEqual([1, 2]);
    expect(quote.batchAmounts[0]?.plateFees).toBe(1_500_000);
    expect(quote.batchAmounts[1]?.plateFees).toBe(0);
    expect(quote.batchAmounts[0]?.deliveryDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const sum = (pick: (row: (typeof quote.batchAmounts)[number]) => number) =>
      quote.batchAmounts.reduce((total, row) => total + pick(row), 0);
    expect(sum((row) => row.goods)).toBe(quote.proposed?.subtotal);
    expect(sum((row) => row.total)).toBe(quote.proposed?.total);
  });

  it("answers no batches on a quote whose lines do not say them (an older quote)", () => {
    const quote = view(IDS.converted);
    expect(quote.batchAmounts).toEqual([]);
    expect(quote.batchesFixed).toBe(false);
  });
});
