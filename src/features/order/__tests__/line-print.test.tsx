import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LinePrintText } from "../components/line-print";
import { orderLineDtoSchema } from "../order-line-schemas";

// FE-02 §A12 (SF-9): what a line of my order is printed with; under the minimum is a note, never a refusal.
const line = (print: unknown) =>
  orderLineDtoSchema.parse({
    lineId: "7d51f000-0000-4000-8000-000000000001",
    sku: "LY-12OZ-AN",
    quantity: 500,
    unitPrice: 1000,
    lineTotal: 500000,
    print,
  });

describe("LinePrintText", () => {
  it("reads the print and flags a line under the minimum", () => {
    const { print } = line({
      methodCode: "SCREEN",
      methodName: "In lụa",
      layout: "ONE_SIDE",
      colourCount: 2,
      plateCount: 2,
      minOrderQuantity: 1000,
      belowMinimum: true,
    });
    render(<LinePrintText print={print} />);
    expect(screen.getByText("In lụa · Một mặt · 2 màu (2 bản)")).toBeInTheDocument();
    expect(screen.getByText("Dưới số lượng tối thiểu (1.000 cái)")).toBeInTheDocument();
  });

  it("shows nothing without print facts", () => {
    const { container } = render(<LinePrintText print={line(undefined).print} />);
    expect(container).toBeEmptyDOMElement();
  });
});
