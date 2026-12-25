import { describe, expect, it } from "vitest";

import { orderSheets } from "../order-steps";
import { endedShort, refundWords } from "../refund-words";
import { orderDtoSchema } from "../schemas";
import { beOrder } from "./fixtures";

const refund = (over: Partial<Parameters<typeof refundWords>[0] & object> = {}) => ({
  currency: "VND" as const,
  refundable: 300_000,
  refunded: 0,
  credited: 0,
  remaining: 300_000,
  ...over,
});

describe("the money of an order that ended short", () => {
  it("is still to go back, has gone back, or is kept for another order", () => {
    expect(refundWords(refund())?.fact).toMatch(/^Chờ hoàn 300\.000/);
    expect(refundWords(refund({ refunded: 100_000, remaining: 200_000 }))?.says).toMatch(
      /^Chúng tôi còn phải hoàn Quý khách 200\.000/,
    );
    expect(refundWords(refund({ refunded: 300_000, remaining: 0 }))).toEqual({
      fact: expect.stringMatching(/^Đã hoàn 300\.000/) as string,
      says: expect.stringMatching(/^Quý khách đã được hoàn 300\.000/) as string,
      open: false,
    });
    expect(refundWords(refund({ credited: 300_000, remaining: 0 }))?.fact).toBe(
      "Đã giữ làm khoản trừ",
    );
  });

  it("is not spoken of when nothing is owed, or nothing has been read", () => {
    expect(refundWords(null)).toBeNull();
    expect(refundWords(undefined)).toBeNull();
    expect(refundWords(refund({ refundable: 0, remaining: 0 }))).toBeNull();
  });

  it("is asked for only where goods came back or will not be made", () => {
    expect(endedShort({ status: "CANCELLED", statusGroup: "CANCELLED" })).toBe(true);
    expect(endedShort({ status: "CLOSED", statusGroup: "PARTIALLY_RETURNED" })).toBe(true);
    expect(endedShort({ status: "COMPLETED", statusGroup: "DELIVERED" })).toBe(false);
  });

  it("is what the payments' sheet of the order says, and it is not over while money is to go back", () => {
    const cancelled = orderDtoSchema.parse({
      ...beOrder,
      status: "CANCELLED",
      statusGroup: "CANCELLED",
    });
    const sheet = (of: ReturnType<typeof refund>) =>
      orderSheets(cancelled, {
        refund: { orderId: cancelled.orderId, refundStatus: "PENDING", ...of },
      }).find(({ id }) => id === "payments");
    expect(sheet(refund())).toMatchObject({
      state: "now",
      fact: expect.stringMatching(/^Chờ hoàn/) as string,
    });
    expect(sheet(refund({ refunded: 300_000, remaining: 0 }))).toMatchObject({
      state: "done",
      fact: expect.stringMatching(/^Đã hoàn/) as string,
    });
  });
});
