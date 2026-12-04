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

describe("mock quotes carry the shipping fee's detail and a carton surcharge (pricing plan §2, §4)", () => {
  it("answers the CHANGES_REQUESTED quote with a road-priced detail matching its shipping fee", () => {
    const quote = view(IDS.changesRequested);
    const shipping = quote.fees.find((fee) => fee.kind === "SHIPPING_FEE");
    expect(quote.shippingFeeDetail).toMatchObject({ status: "ROAD", km: 32.5, bandCode: "C" });
    expect(quote.shippingFeeDetail?.batches).toHaveLength(2);
    expect(quote.shippingFeeDetail?.shippingFee).toBe(shipping?.amount);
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

  it("leaves the other quotes without a detail, as the BE does when none was priced", () => {
    expect(view(IDS.sent).shippingFeeDetail).toBeUndefined();
    expect(view(IDS.converted).shippingFeeDetail).toBeUndefined();
  });
});
