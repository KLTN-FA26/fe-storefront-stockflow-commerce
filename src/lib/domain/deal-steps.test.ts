import { describe, expect, it } from "vitest";

import {
  DEAL_STATE_SAID,
  DEAL_STEP_LABEL,
  DEAL_STEPS,
  orderSteps,
  quoteSteps,
  stepReached,
  type DealFacts,
} from "./deal-steps";

/** The six states, in the order the work goes. */
const states = (facts: DealFacts) => {
  const steps = orderSteps(facts);
  return DEAL_STEPS.map((id) => steps[id]);
};
const standsAt = (facts: DealFacts) => stepReached(orderSteps(facts)).id;

/** Every state of an order whose work goes on, with the step it stands at. */
const UNDER_WAY = [
  ["CONTRACT_UPDATING", "contract"],
  ["AWAITING_CONTRACT", "contract"],
  ["AWAITING_PAYMENT", "payments"],
  ["UNDER_REVIEW", "production"],
  ["CONFIRMED", "production"],
  ["AWAITING_STOCK", "production"],
  ["IN_PRODUCTION", "production"],
  ["PREPARING", "shipping"],
  ["SHIPPING", "shipping"],
] as const;

describe("the way of a deal", () => {
  it("runs quote → contract → payment → production → delivery → invoice (SF-UX-30)", () => {
    expect(DEAL_STEPS.map((id) => DEAL_STEP_LABEL[id])).toEqual([
      "Báo giá",
      "Hợp đồng",
      "Thanh toán",
      "Sản xuất",
      "Giao hàng",
      "Hóa đơn",
    ]);
    expect(states({ group: "AWAITING_CONTRACT" })).toEqual([
      "done",
      "now",
      "next",
      "next",
      "next",
      "next",
    ]);
    expect(states({ group: "AWAITING_PAYMENT", paid: 0, total: 2 })).toEqual([
      "done",
      "done",
      "now",
      "next",
      "next",
      "next",
    ]);
    expect(states({ group: "SHIPPING", paid: 2, total: 2 })).toEqual([
      "done",
      "done",
      "done",
      "done",
      "now",
      "next",
    ]);
  });

  it.each(UNDER_WAY)("an order in %s stands at %s", (group, step) => {
    expect(standsAt({ group })).toBe(step);
  });

  // Paid a moment ago, or a status of the order read before its installments: the work still goes on.
  it.each(UNDER_WAY)(
    "an order in %s is never past all its steps, however much is paid",
    (group) => {
      for (const paid of [0, 1, 2]) expect(standsAt({ group, paid, total: 2 })).not.toBeNull();
    },
  );

  it("reads a status newer than this FE as work going on, neither finished nor called off", () => {
    expect(standsAt({ group: "UNKNOWN" })).toBe("production");
    expect(states({ group: "UNKNOWN" })).not.toContain("off");
  });

  it("gives every state its own words", () => {
    const words = Object.values(DEAL_STATE_SAID);
    expect(new Set(words).size).toBe(words.length);
  });
});

describe("the payment on the way", () => {
  it("is never done while an installment is open, whatever was made and delivered since", () => {
    for (const group of [
      "IN_PRODUCTION",
      "SHIPPING",
      "DELIVERED",
      "RETURN_REQUESTED",
      "PARTIALLY_RETURNED",
      "COMPLETED",
    ] as const) {
      expect(orderSteps({ group, paid: 1, total: 3 }).payments).toBe("part");
    }
    // Nothing due at signing: production runs while the first installment is still owed.
    expect(states({ group: "IN_PRODUCTION", paid: 0, total: 2 })).toEqual([
      "done",
      "done",
      "part",
      "now",
      "next",
      "next",
    ]);
  });

  // An older BE sends no counts with a list, and a plan that failed to load says nothing either.
  it("is not called done while nobody knows what was paid", () => {
    for (const group of ["IN_PRODUCTION", "SHIPPING", "DELIVERED"] as const) {
      expect(orderSteps({ group }).payments).not.toBe("done");
      expect(orderSteps({ group, paid: null, total: null }).payments).not.toBe("done");
    }
  });

  it("is done once every installment is paid", () => {
    expect(orderSteps({ group: "IN_PRODUCTION", paid: 2, total: 2 }).payments).toBe("done");
    // The money is in and the order's own state has not caught up: what it waited for comes next.
    const justPaid = orderSteps({ group: "AWAITING_PAYMENT", paid: 2, total: 2 });
    expect(justPaid.payments).toBe("done");
    expect(stepReached(justPaid).id).toBe("production");
  });
});

describe("the invoice on the way", () => {
  it("is what a delivered order waits for, a return being decided included", () => {
    // The goods are still with the customer while a return is decided: they are delivered.
    for (const group of ["DELIVERED", "RETURN_REQUESTED"] as const) {
      expect(standsAt({ group, paid: 1, total: 1 })).toBe("invoices");
      expect(standsAt({ group, paid: 1, total: 1, invoiced: false })).toBe("invoices");
    }
  });

  it("is done once it is issued, and left open while more deliveries are to come", () => {
    expect(orderSteps({ group: "DELIVERED", invoiced: true }).invoices).toBe("done");
    expect(orderSteps({ group: "SHIPPING", invoiced: true }).invoices).toBe("part");
    expect(orderSteps({ group: "SHIPPING", invoiced: false }).invoices).toBe("next");
  });

  it("is waited for by a completed order that has none yet", () => {
    expect(standsAt({ group: "COMPLETED", paid: 1, total: 1, invoiced: false })).toBe("invoices");
  });

  it("is not waited for once every piece came back: nothing was kept to invoice", () => {
    expect(standsAt({ group: "RETURNED", invoiced: false })).toBeNull();
  });
});

describe("an order at its end", () => {
  it.each(["COMPLETED", "CLOSED"] as const)("%s has every step behind it", (group) => {
    expect(states({ group })).toEqual(DEAL_STEPS.map(() => "done"));
    expect(stepReached(orderSteps({ group }))).toEqual({ number: 6, id: null });
  });

  it("called off: only the quote was carried out, and nothing more is asked for", () => {
    expect(states({ group: "CANCELLED", paid: 0, total: 0 })).toEqual([
      "done",
      "off",
      "off",
      "off",
      "off",
      "off",
    ]);
    expect(standsAt({ group: "CANCELLED" })).toBeNull();
  });

  it("called off after money came in: the payment and the invoice stay to be looked up", () => {
    const steps = orderSteps({ group: "CANCELLED", paid: 1, total: 3, invoiced: true });
    expect(steps.payments).toBe("part");
    expect(steps.invoices).toBe("done");
    expect(steps.production).toBe("off");
  });
});

describe("a quote no order has come of", () => {
  it("is the first paper of six while it is open, and none will follow once it is closed", () => {
    expect(stepReached(quoteSteps(true))).toEqual({ number: 1, id: "quote" });
    expect(Object.values(quoteSteps(false))).toEqual(DEAL_STEPS.map(() => "off"));
  });
});
