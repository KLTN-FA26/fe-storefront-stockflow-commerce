import { describe, expect, it } from "vitest";

import { orderGroupOf } from "./order-group";

describe("the state an order reads, told by its status alone", () => {
  it.each([
    ["PENDING_CONTRACT", "AWAITING_CONTRACT"],
    ["PACKED", "PREPARING"],
    ["PARTIALLY_FULFILLED", "PREPARING"],
    ["DELIVERY_FAILED", "SHIPPING"],
    ["COMPLETED", "COMPLETED"],
    ["CLOSED", "CLOSED"],
    ["REFUNDED", "RETURNED"],
  ])("%s reads as %s", (status, group) => {
    expect(orderGroupOf(status)).toBe(group);
  });

  it("is under way for a status newer than this FE, never finished nor called off", () => {
    expect(orderGroupOf("NEW_ONE")).toBe("UNKNOWN");
  });

  it("goes by the order itself about goods that came back, once it has been read", () => {
    // Closed after a refund, or partly kept: no status says so.
    expect(orderGroupOf("CLOSED", "RETURNED")).toBe("RETURNED");
    expect(orderGroupOf("RETURNED", "PARTIALLY_RETURNED")).toBe("PARTIALLY_RETURNED");
    expect(orderGroupOf("PARTIALLY_FULFILLED", "PARTIALLY_RETURNED")).toBe("PARTIALLY_RETURNED");
    // The BE counts a completed order among the delivered ones: its status says more.
    expect(orderGroupOf("CLOSED", "DELIVERED")).toBe("CLOSED");
    // Read before it left: what the talk knows is newer.
    expect(orderGroupOf("SHIPPED", "PREPARING")).toBe("SHIPPING");
  });
});
