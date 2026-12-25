import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { STORE_ROUTES } from "@/constants";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { DeliveryItem } from "../components/delivery-item";
import { deliveriesOf } from "../deliveries";
import { cardOf, failureOf, orderOf, tripsOf } from "./delivery-fixtures";
import { orderId } from "./fixtures";

const LATEST = 0;
const FIRST_ONE = 1;

/** One of the two deliveries, with what its card or its failure says. */
function renderDelivery(
  at: number,
  { card, failure }: { card?: Record<string, unknown>; failure?: Record<string, unknown> } = {},
) {
  const order = orderOf(failure ? { deliveryFailures: [failureOf(failure)] } : {});
  const delivery = deliveriesOf(order, tripsOf(), card ? [cardOf(card)] : [])[at]!;
  render(<DeliveryItem delivery={delivery} order={order} latest={at === LATEST} />);
  return within(screen.getByRole("article"));
}

const goodsIn = (item: ReturnType<typeof within>) =>
  within(item.getByRole("list", { name: "Hàng trong lần giao" }))
    .getAllByRole("listitem")
    .map((good) => good.textContent);

describe("a delivery the customer did not get", () => {
  it("names what was on it, in cartons and pieces, by the customer's own names", () => {
    expect(goodsIn(renderDelivery(LATEST))).toEqual([
      expect.stringContaining("Ly cà phê Nhà Mình20 thùng · 20.000 cái"),
      expect.stringContaining("Túi kraft (Cỡ vừa)20 thùng · 5.000 cái"),
    ]);
  });

  it("says what may be done, by when to answer, and leads to us about this order", () => {
    const item = renderDelivery(LATEST);
    expect(
      item.getByText(/^Quý khách nhắn cho chúng tôi cách xử lý.*chậm nhất ngày 31\/12\/2026\.$/),
    ).toBeVisible();
    expect(item.getByRole("link", { name: "Nhắn về lần giao này" })).toHaveAttribute(
      "href",
      STORE_ROUTES.chat.aboutDelivery(orderId, 2, "2026-12-24"),
    );
  });

  it("asks for nothing once a new delivery is agreed, and names the fee of it when one was charged", () => {
    const item = renderDelivery(LATEST, {
      failure: {
        state: "REDELIVERY",
        decision: "REDELIVER_SEPARATE",
        redeliveryFeeTotal: 540000,
        redeliveryFeeTax: 40000,
      },
    });
    expect(item.getByText("Chờ giao lại")).toBeInTheDocument();
    expect(
      item.getByText(/^Sẽ giao lại bằng một chuyến riêng\. Phí giao lại 540\.000/),
    ).toBeVisible();
    expect(item.queryByRole("link")).not.toBeInTheDocument();
  });
});

describe("a delivery that came short (17 §4.16, GT-43)", () => {
  it("says on the good itself what was taken, what is missing and why", () => {
    const item = renderDelivery(FIRST_ONE, { card: {} });
    expect(item.getByText("Đã giao, thiếu 3 thùng")).toBeInTheDocument();
    expect(goodsIn(item)).toEqual([
      expect.stringMatching(/40 thùng · 40\.000 cái.*Nhận 37, thiếu 3 thùng \(hư hỏng, thất lạc\)/),
    ]);
  });

  it("lays the ways to settle it out with what each does to the money, to read and not to press", () => {
    const item = renderDelivery(FIRST_ONE, { card: {} });
    expect(item.getByText(/vượt dung sai/)).toBeInTheDocument();
    const ways = within(item.getByRole("list", { name: "Các cách xử lý" }));
    expect(ways.getAllByRole("listitem")).toHaveLength(3);
    expect(ways.getByText("Giao bù kèm đợt 2")).toBeInTheDocument();
    expect(ways.getByText(/chúng tôi chịu mọi chi phí/)).toBeInTheDocument();
    expect(ways.getByText(/Số tiền phải trả giảm tương ứng/)).toBeInTheDocument();
    expect(
      item.getByText(
        "Quý khách trả lời chậm nhất ngày 28/12/2026. Quá hạn, chúng tôi bớt 3 thùng này khỏi đơn.",
      ),
    ).toBeInTheDocument();
    expect(item.queryByRole("radio")).not.toBeInTheDocument();
    expect(item.queryByRole("button")).not.toBeInTheDocument();
    expect(item.getByRole("link")).toHaveAccessibleName("Nhắn về lần giao này");
  });

  // 16 BR-07: carton codes, incidents and names of staff stay inside, even if the BE let them out.
  it("shows nothing of our own notes", () => {
    const item = renderDelivery(FIRST_ONE, { card: {} });
    expect(item.queryByText(/LPN|inc-1|Tài xế|Nhân viên A/)).not.toBeInTheDocument();
  });

  it("leaves out a way that is closed; an old contract speaks of no tolerance and cuts nothing by itself", () => {
    const item = renderDelivery(FIRST_ONE, {
      card: {
        legacyContract: true,
        options: RAW_SHORTFALL.options.map((option) =>
          option.choice === "MAKE_UP_WITH_NEXT_BATCH" ? { ...option, available: false } : option,
        ),
      },
    });
    const ways = within(item.getByRole("list", { name: "Các cách xử lý" }));
    expect(ways.getAllByRole("listitem")).toHaveLength(2);
    expect(ways.queryByText(/kèm đợt/)).not.toBeInTheDocument();
    expect(item.queryByText(/dung sai|Quá hạn/)).not.toBeInTheDocument();
  });

  it("says who chose which way, and asks for nothing more", () => {
    const item = renderDelivery(FIRST_ONE, {
      card: { status: "ANSWERED", choice: "REDUCE", choiceSource: "EXPIRED" },
    });
    expect(
      item.getByText(/^Cách xử lý: Bớt khỏi đơn \(đã quá hạn thống nhất\)\./),
    ).toHaveTextContent("Quý khách không cần làm gì thêm.");
    expect(item.queryByRole("list", { name: "Các cách xử lý" })).not.toBeInTheDocument();
    expect(item.queryByRole("link")).not.toBeInTheDocument();
  });

  it("says on which day it was done, and where money paid over is to be found", () => {
    const item = renderDelivery(FIRST_ONE, {
      card: {
        status: "EXECUTED",
        choice: "REDUCE",
        choiceSource: "SALES",
        executedAt: "2026-12-13T03:00:00Z",
      },
    });
    const told = item.getByText(/^Chúng tôi đã chọn: Bớt khỏi đơn\./);
    expect(told).toHaveTextContent("Đã thực hiện ngày 13/12/2026.");
    expect(told).toHaveTextContent(/mục Hoàn tiền của đơn/);
  });

  it("names no trip for cartons still being arranged, and the shipment once there is one", () => {
    const made = { status: "EXECUTED", choice: "MAKE_UP_SEPARATE", choiceSource: "SALES" };
    const { getByText, queryByText } = renderDelivery(FIRST_ONE, { card: made });
    expect(getByText(/Chuyến giao bù đang được xếp\./)).toBeInTheDocument();
    expect(queryByText(/trong lô/)).not.toBeInTheDocument();
  });

  it("names the shipment the missing cartons go with", () => {
    const item = renderDelivery(FIRST_ONE, {
      card: { status: "EXECUTED", choice: "MAKE_UP_SEPARATE", makeUpShipmentCode: "SH-0009" },
    });
    expect(item.getByText(/Hàng bù đi trong lô SH-0009\./)).toBeInTheDocument();
  });
});
