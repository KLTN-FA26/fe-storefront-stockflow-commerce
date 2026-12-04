import { describe, expect, it } from "vitest";

import { createMockOrderBook, seedMockOrders } from "./orders";

describe("customer draft order visibility", () => {
  it("returns 404 for a draft and leaves it out of the customer's list", () => {
    const customerId = "customer";
    const seed = seedMockOrders(customerId);
    const draft = seed.find((order) => order.customerId === customerId && order.status === "DRAFT");
    if (!draft) throw Error("draft fixture missing");
    const book = createMockOrderBook(customerId, seed);
    expect(book.get(draft.orderId).status).toBe(404);
    expect(JSON.stringify(book.page({ size: 200 }).data)).not.toContain(draft.orderId);
  });
});

it("keeps a previously sent contract's revised draft in list and detail, outside action statuses", () => {
  const seed = seedMockOrders("customer");
  const draft = seed.find(
    (o) => o.status === "DRAFT" && o.history.some((step) => step.status === "PENDING_CONTRACT"),
  );
  if (!draft) throw Error("revised draft fixture missing");
  const book = createMockOrderBook("customer", seed);
  expect(book.get(draft.orderId)).toMatchObject({
    status: 200,
    data: { data: { statusGroup: "CONTRACT_UPDATING" } },
  });
  expect(JSON.stringify(book.page({ size: 200 }).data)).toContain(draft.orderId);
  expect(
    JSON.stringify(book.page({ size: 200, status: ["PENDING_CONTRACT", "PENDING_PAYMENT"] }).data),
  ).not.toContain(draft.orderId);
});
