import { describe, expect, it } from "vitest";

import { DEAL_PLACE, type DealStepId } from "./deal-steps";
import {
  ORDER_STAGE_LABEL,
  ORDER_WAY,
  placeOfOrder,
  placeOfQuote,
  placeSaid,
  stepOf,
  type OrderStageId,
} from "./order-way";
import { ORDER_STATUS, type OrderDisplayGroupKey } from "./status-map";

const GROUPS = Object.keys(ORDER_STATUS) as OrderDisplayGroupKey[];
const numberOf = (group: OrderDisplayGroupKey) => {
  const place = placeOfOrder(group);
  return place && stepOf(place);
};
const said = (...of: Parameters<typeof placeOfOrder>) => {
  const place = placeOfOrder(...of);
  return place && placeSaid(place);
};

describe("the way of an order", () => {
  // Two orders of the list read "Đang chuẩn bị hàng" and "Đang giao hàng", and both "Bước 5/6" (the owner, 27/12/2026).
  it("never gives one number to two states that read differently", () => {
    const wordsAt = new Map<string, Set<string>>();
    for (const group of GROUPS) {
      const number = numberOf(group);
      if (!number) continue;
      wordsAt.set(number, (wordsAt.get(number) ?? new Set()).add(ORDER_STATUS[group].label));
    }
    // Every stage but the first, which is the quote's, is some state's own.
    expect(wordsAt.size).toBe(ORDER_WAY.length - 1);
    for (const [number, words] of wordsAt) expect([number, ...words]).toHaveLength(2);
  });

  it("counts the states in the order an order goes through them", () => {
    const way = [
      "CONTRACT_UPDATING",
      "AWAITING_CONTRACT",
      "AWAITING_PAYMENT",
      "CONFIRMED",
      "AWAITING_STOCK",
      "PREPARING",
      "SHIPPING",
      "DELIVERED",
    ] as const;
    expect(way.map(numberOf)).toEqual(way.map((_, index) => `Bước ${index + 2}/9`));
    // Ours to tell apart, not the customer's: both read "Đang sản xuất".
    expect(numberOf("IN_PRODUCTION")).toBe(numberOf("AWAITING_STOCK"));
  });

  it("gives every stage a name of its own", () => {
    expect(new Set(Object.values(ORDER_STAGE_LABEL)).size).toBe(ORDER_WAY.length);
    expect(said("SHIPPING")).toBe("Bước 8 trên 9: Giao hàng");
  });

  it.each(["COMPLETED", "CLOSED", "RETURN_REQUESTED", "RETURNED", "PARTIALLY_RETURNED"] as const)(
    "%s: all of it is behind, and no number is left to give",
    (group) => {
      expect(said(group)).toBe("Xong cả 9 bước");
      expect(numberOf(group)).toBeNull();
    },
  );

  // A full line would read as finished, a started one as going on.
  it.each(["CANCELLED", "UNDER_REVIEW", "UNKNOWN"] as const)(
    "%s: shows no way, for there is none, or no telling how far it came",
    (group) => {
      expect(placeOfOrder(group)).toBeNull();
    },
  );

  // The list and the page of one order: a line at "Giao hàng" while the docket has its production open says two things.
  it("stands at a stage of the very paper its docket is open at", () => {
    const paperOf: Record<OrderStageId, DealStepId> = {
      quote: "quote",
      drafting: "contract",
      signing: "contract",
      payment: "payments",
      confirmation: "production",
      production: "production",
      preparing: "shipping",
      shipping: "shipping",
      receiving: "invoices",
    };
    for (const group of GROUPS) {
      const stage = placeOfOrder(group)?.stage;
      if (stage) expect([group, paperOf[stage]]).toEqual([group, DEAL_PLACE[group]]);
    }
  });
});

describe("an order whose delivery says more than its state", () => {
  it("stands at the delivery while that is not settled, without the number of an order on its way", () => {
    for (const group of ["PREPARING", "SHIPPING", "UNDER_REVIEW"] as const) {
      expect(said(group, "open")).toBe("Đang ở bước giao hàng");
      expect(stepOf(placeOfOrder(group, "open")!)).toBeNull();
    }
  });

  it("on hold since its goods went out stands there too: its state alone does not say where it was", () => {
    expect(said("UNDER_REVIEW", "out")).toBe("Đang ở bước giao hàng");
    expect(placeOfOrder("UNKNOWN", "out")).toBeNull();
  });

  it("goes by its state while the rest of its goods are being prepared, or once all have come", () => {
    expect(said("PREPARING", "out")).toBe("Bước 7 trên 9: Chuẩn bị hàng");
    expect(said("DELIVERED", "out")).toBe("Bước 9 trên 9: Nhận hàng");
  });

  it("shows no way once it is cancelled, whatever went out before", () => {
    expect(placeOfOrder("CANCELLED", "out")).toBeNull();
    expect(placeOfOrder("CANCELLED", "open")).toBeNull();
  });
});

describe("a quote no order can be seen of yet", () => {
  const saidOf = (status: string | null | undefined) => {
    const place = placeOfQuote(status);
    return place && placeSaid(place);
  };

  it("is at the first stage, and has its number while the customer is to answer it", () => {
    expect(saidOf("SENT")).toBe("Bước 1 trên 9: Báo giá");
    expect(saidOf("CHANGES_REQUESTED")).toBe("Đang ở bước báo giá");
    expect(saidOf("NEW_ONE")).toBe("Đang ở bước báo giá");
  });

  it.each(["ACCEPTED", "CONVERTED"])("%s: its contract is being drawn up", (status) => {
    expect(saidOf(status)).toBe("Đang ở bước lập hợp đồng");
  });

  it.each(["EXPIRED", "CANCELLED", null, undefined])("%s: goes no way", (status) => {
    expect(placeOfQuote(status)).toBeNull();
  });
});
