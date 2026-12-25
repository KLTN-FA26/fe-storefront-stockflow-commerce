import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { orderSteps, quoteSteps } from "@/lib/domain/deal-steps";

import { PathLine } from "../path-line";

describe("PathLine", () => {
  it("says in words the step a deal stands at: the line alone tells nothing to a screen reader", () => {
    const { rerender } = render(<PathLine steps={orderSteps({ group: "IN_PRODUCTION" })} />);
    expect(screen.getByRole("img", { name: "Bước 4 trên 6: Sản xuất" })).toBeInTheDocument();
    rerender(<PathLine steps={quoteSteps(true)} />);
    expect(screen.getByRole("img", { name: "Bước 1 trên 6: Báo giá" })).toBeInTheDocument();
  });

  it("does not send a deal back to a payment left open: the work has gone on", () => {
    render(<PathLine steps={orderSteps({ group: "SHIPPING", paid: 1, total: 3 })} />);
    expect(screen.getByRole("img", { name: "Bước 5 trên 6: Giao hàng" })).toBeInTheDocument();
  });

  it("says that nothing is left once every step is behind", () => {
    render(<PathLine steps={orderSteps({ group: "COMPLETED", paid: 2, total: 2 })} />);
    expect(screen.getByRole("img", { name: "Xong cả 6 bước" })).toBeInTheDocument();
  });
});
