import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { QuoteInfoCard } from "../components/quote-summary";
import { quoteDtoSchema } from "../schemas";
import { deliveryPlanText } from "../selectors";
import { beSentQuote } from "./fixtures";

// E-SF4 (HOP-DONG-API-2 §C1 QF): the delivery plan the offer was last sent with, each part only when set.
const quoteWith = (over: Record<string, unknown> = {}) =>
  quoteDtoSchema.parse({ ...beSentQuote, ...over });

describe("tóm tắt báo giá — kế hoạch giao (E-SF4)", () => {
  it("schema đọc plannedDeliveryBatches, deliveryProvinceCode, deliveryProvinceName; báo giá cũ không có vẫn đọc được", () => {
    expect(
      quoteWith({
        plannedDeliveryBatches: 2,
        deliveryProvinceCode: "74",
        deliveryProvinceName: "Bình Dương",
      }),
    ).toMatchObject({
      plannedDeliveryBatches: 2,
      deliveryProvinceCode: "74",
      deliveryProvinceName: "Bình Dương",
    });
    expect(quoteWith().plannedDeliveryBatches).toBeUndefined();
  });

  it("hiện Dự kiến giao N đợt · Giao tại {tỉnh} khi có cả hai", () => {
    render(
      <QuoteInfoCard
        quote={quoteWith({
          plannedDeliveryBatches: 2,
          deliveryProvinceCode: "74",
          deliveryProvinceName: "Bình Dương",
        })}
        status="SENT"
      />,
    );
    expect(screen.getByText("Dự kiến giao 2 đợt · Giao tại Bình Dương")).toBeInTheDocument();
  });

  it("mỗi phần chỉ hiện khi trường của nó có", () => {
    expect(deliveryPlanText({ plannedDeliveryBatches: 3 })).toBe("Dự kiến giao 3 đợt");
    expect(deliveryPlanText({ deliveryProvinceName: "Hà Nội" })).toBe("Giao tại Hà Nội");
    expect(
      deliveryPlanText({ plannedDeliveryBatches: null, deliveryProvinceName: " " }),
    ).toBeNull();
  });

  it("không hiện dòng kế hoạch giao khi báo giá không có hai trường", () => {
    render(<QuoteInfoCard quote={quoteWith()} status="SENT" />);
    expect(screen.queryByText(/Dự kiến giao/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Giao tại/)).not.toBeInTheDocument();
  });
});
