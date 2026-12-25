import { describe, expect, it } from "vitest";

import { deliveriesOf, type Delivery } from "../deliveries";
import {
  awaitsCustomer,
  deliveryHeadline,
  deliveryName,
  deliveryReason,
  deliveryStanding,
  deliveryWay,
  openDelivery,
} from "../delivery-words";
import { cardOf, failureOf, orderOf, tripsOf } from "./delivery-fixtures";

const [second, first] = deliveriesOf(orderOf(), tripsOf(), [cardOf()]) as [Delivery, Delivery];
const whole = { ...second, failures: [], reason: null };
const standing = (over: Partial<Delivery>) => deliveryStanding({ ...whole, ...over }).label;

describe("deliveryStanding: how a delivery stands, in the customer's words", () => {
  it.each([
    ["READY_TO_DISPATCH", "Đang xếp hàng lên xe"],
    ["DELIVERED", "Đã giao"],
    ["DELIVERY_FAILED", "Chưa giao được"],
    ["RETURNED", "Hàng đã về kho"],
    ["CANCELLED", "Đã hủy chuyến"],
    ["TELEPORTED", "Đang cập nhật"],
  ])("%s reads '%s'", (status, label) => {
    expect(standing({ status })).toBe(label);
  });

  it("tells a truck on its way from one that stands at the door", () => {
    expect(standing({ status: "HANDED_OVER", arrivedAt: null })).toBe("Đang trên đường giao");
    expect(standing({ status: "HANDED_OVER" })).toBe("Xe đã tới nơi");
  });

  it("counts the cartons that did not come, and stops warning once they are settled", () => {
    expect(deliveryStanding(first)).toEqual({ label: "Đã giao, thiếu 3 thùng", tone: "warning" });
    const settled = { ...first, shortfalls: [cardOf({ status: "EXECUTED", choice: "REDUCE" })] };
    expect(deliveryStanding(settled).tone).toBe("muted");
    expect(standing({ status: "DELIVERED_WITH_EXCEPTIONS", missing: 0 })).toBe(
      "Đã giao, có thùng chưa nhận",
    );
  });

  it.each([
    ["OPEN", "Chưa giao được"],
    ["REDELIVERY", "Chờ giao lại"],
    ["AWAITING_CUSTOMER", "Hàng đang giữ ở kho"],
    ["REDELIVERED", "Đã giao lại"],
    ["CANCELLED", "Đã dừng phần này"],
    ["RETURNED", "Hàng đã về kho"],
  ])("goes by what was decided of a failed one: %s reads '%s'", (state, label) => {
    expect(standing({ failures: [failureOf({ state })] })).toBe(label);
  });
});

describe("the way of a delivery and why it was not taken", () => {
  it("is one sentence with the time of each step", () => {
    expect(deliveryWay(first)).toBe("Rời kho 08:05, tới nơi 10:05, giao xong 10:20.");
    // Nobody took it: it left and arrived, no more.
    expect(deliveryWay(second)).toBe("Rời kho 08:20, tới nơi 09:35.");
  });

  it("names the day of a step on another day than the delivery's own", () => {
    expect(deliveryWay({ ...first, endedAt: "2026-12-22T02:00:00Z" })).toBe(
      "Rời kho 08:05, tới nơi 10:05, giao xong 09:00 ngày 22/12/2026.",
    );
    expect(deliveryWay({ ...first, leftAt: null, arrivedAt: null, endedAt: "2026-12-21" })).toBe(
      "Giao xong ngày 21/12/2026.",
    );
  });

  it("is nothing while no step is known", () => {
    expect(deliveryWay({ ...first, leftAt: null, arrivedAt: null, endedAt: null })).toBeNull();
  });

  it("says why nobody took it, and of one taken later that the first try missed", () => {
    expect(deliveryReason(second)).toBe("Không gặp được người nhận.");
    expect(deliveryReason({ ...second, status: "DELIVERED" })).toBe(
      "Lần đầu chưa giao được: không gặp được người nhận.",
    );
    expect(deliveryReason(first)).toBeNull();
  });
});

describe("the large words of a delivery", () => {
  it("say the last thing that happened while all goes well, and the way before it", () => {
    expect(deliveryHeadline({ ...first, status: "DELIVERED", missing: 0, shortfalls: [] })).toEqual(
      { state: "Giao xong 10:20", way: "Rời kho 08:05, tới nơi 10:05." },
    );
    expect(deliveryHeadline({ ...whole, status: "HANDED_OVER", arrivedAt: null })).toEqual({
      state: "Rời kho 08:20",
      way: null,
    });
  });

  it("say how it stands once something went wrong", () => {
    expect(deliveryHeadline(second)).toEqual({
      state: "Chưa giao được",
      way: "Rời kho 08:20, tới nơi 09:35.",
    });
  });

  it("name it by its number and day", () => {
    expect(deliveryName(second)).toBe("Lần giao 2, 24/12");
    expect(deliveryName(undefined)).toBeNull();
  });
});

describe("openDelivery: what the cover of the order says of a delivery not settled", () => {
  it("has a line for each delivery with its own day, and asks about the one that never came", () => {
    expect(openDelivery([second, first])).toEqual({
      state: "Chưa giao được",
      says: [
        "Lần giao 2 (24/12): không gặp được người nhận. Trả lời chậm nhất 31/12.",
        "Lần giao 1 (21/12): thiếu 3 thùng. Trả lời chậm nhất 28/12.",
      ],
      ask: { delivery: 2, day: "2026-12-24", by: "2026-12-28" },
    });
  });

  it("speaks of the missing cartons alone once nothing else waits", () => {
    expect(openDelivery([whole, first])).toEqual({
      state: "Giao thiếu 3 thùng",
      says: ["Lần giao 1 (21/12): thiếu 3 thùng. Trả lời chậm nhất 28/12."],
      ask: { delivery: 1, day: "2026-12-21", by: "2026-12-28" },
    });
  });

  it("keeps what is not known out of the sentence", () => {
    const unsaid = {
      ...second,
      reason: "OTHER" as const,
      failures: [failureOf({ replyDueOn: null })],
    };
    expect(openDelivery([unsaid])?.says).toEqual([
      "Lần giao 2 (24/12): chưa giao được. Quý khách nhắn cho chúng tôi cách xử lý.",
    ]);
  });

  it("says what comes next once a new delivery is agreed: the customer has nothing to answer", () => {
    const agreed = {
      ...second,
      failures: [failureOf({ state: "REDELIVERY", decision: "REDELIVER_SEPARATE" })],
    };
    expect(awaitsCustomer(agreed)).toBe(false);
    expect(openDelivery([agreed])).toEqual({
      state: "Chờ giao lại",
      says: ["Sẽ giao lại bằng một chuyến riêng."],
      ask: null,
    });
  });

  it("asks for a day to come and fetch goods kept at the warehouse, once", () => {
    const kept = {
      ...second,
      failures: [failureOf({ state: "AWAITING_CUSTOMER", replyDueOn: null })],
    };
    expect(openDelivery([kept])).toEqual({
      state: "Hàng đang giữ ở kho",
      says: [
        "Lần giao 2 (24/12): hàng đang giữ ở kho chờ Quý khách nhận. Quý khách nhắn cho chúng tôi để hẹn ngày nhận.",
      ],
      ask: { delivery: 2, day: "2026-12-24", by: null },
    });
  });

  it("is silent when everything came, and when what did not has been settled", () => {
    expect(openDelivery([])).toBeNull();
    expect(openDelivery([{ ...whole, status: "DELIVERED" }])).toBeNull();
    const settled = { ...first, shortfalls: [cardOf({ status: "EXECUTED", choice: "REDUCE" })] };
    expect(openDelivery([settled])).toBeNull();
  });
});
