import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BACKEND_FINAL_LABELS as L } from "@/constants/backend-final-round";
import { createMockOrderBook, seedMockOrders } from "@/lib/api/mock-fixtures/orders";

import { OrderStatusBadge } from "../components/order-status-badge";
import { NEEDS_CUSTOMER_STATUSES } from "../components/orders-filter";
import { contractDtoSchema } from "../contract-schemas";
import { orderDtoSchema, orderPageDtoSchema } from "../schemas";

const customer = "CUS-FINAL-ROUND";
const dataOf = (result: { data: unknown }) => {
  const envelope = result.data;
  if (typeof envelope !== "object" || envelope === null || !("data" in envelope))
    throw new Error("Expected a backend response envelope");
  return envelope.data;
};

describe("backend final round: revised contracts", () => {
  it("keeps the revised draft visible in list/detail and outside the needs-customer filter", () => {
    const book = createMockOrderBook(customer, seedMockOrders(customer));
    const all = orderPageDtoSchema.parse(dataOf(book.page({ size: 200 })));
    const revised = all.items.find((order) => order.statusGroup === "CONTRACT_UPDATING");
    expect(revised).toBeDefined();
    if (!revised) throw new Error("Missing revised-contract mock");

    const result = book.get(revised.orderId);
    expect(result.status).toBe(200);
    expect(orderDtoSchema.parse(dataOf(result))).toMatchObject({
      status: "DRAFT",
      statusGroup: "CONTRACT_UPDATING",
    });
    const needsYou = orderPageDtoSchema.parse(
      dataOf(book.page({ size: 200, status: NEEDS_CUSTOMER_STATUSES })),
    );
    expect(needsYou.items.some((order) => order.orderId === revised.orderId)).toBe(false);

    render(<OrderStatusBadge group={revised.statusGroup} />);
    expect(screen.getByText(L.contractUpdating)).toBeInTheDocument();
  });

  it.each([undefined, null, false, true])(
    "accepts omitted/null contract waiting flags (%s)",
    (flag) => {
      const contract = contractDtoSchema.parse({
        id: "c0a70000-0000-4000-8000-000000000001",
        orderId: "0c0e0000-0000-4000-8000-000000000001",
        contractNumber: "HD-1",
        orderNumber: "SO-1",
        status: "SENT",
        version: 3,
        totals: { netAmount: 100, taxAmount: 8, totalAmount: 108 },
        mergeAskPending: flag,
        supplementInPreparation: flag,
        futureBackendField: true,
      });
      expect(contract.mergeAskPending).toBe(flag);
      expect(contract.supplementInPreparation).toBe(flag);
    },
  );
});
