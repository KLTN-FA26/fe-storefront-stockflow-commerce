import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { placeOfOrder, placeOfQuote } from "@/lib/domain/order-way";

import { PathLine } from "../path-line";

/** How far the line is filled, for the eye. */
const filled = () =>
  [...screen.getByRole("img").children].filter((part) => part.classList.contains("bg-accent"))
    .length;

describe("PathLine", () => {
  it("says in words the stage a deal stands at: the line alone tells nothing to a screen reader", () => {
    const { rerender } = render(<PathLine place={placeOfOrder("IN_PRODUCTION")!} />);
    expect(screen.getByRole("img", { name: "Bước 6 trên 9: Sản xuất" })).toBeInTheDocument();
    rerender(<PathLine place={placeOfQuote("SENT")!} />);
    expect(screen.getByRole("img", { name: "Bước 1 trên 9: Báo giá" })).toBeInTheDocument();
  });

  it("goes further for goods on the road than for goods being packed", () => {
    const { rerender } = render(<PathLine place={placeOfOrder("PREPARING")!} />);
    expect(filled()).toBe(7);
    rerender(<PathLine place={placeOfOrder("SHIPPING")!} />);
    expect(filled()).toBe(8);
  });

  it("is full, and says that nothing is left, once every stage is behind", () => {
    render(<PathLine place={placeOfOrder("COMPLETED")!} />);
    expect(screen.getByRole("img", { name: "Xong cả 9 bước" })).toBeInTheDocument();
    expect(filled()).toBe(9);
  });
});
