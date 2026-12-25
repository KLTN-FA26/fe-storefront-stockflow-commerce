import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PriceAnchor } from "../price-anchor";

const page = (live: boolean | null, heading: boolean) => (
  <>
    {heading ? (
      <h2 id="price-title" tabIndex={-1}>
        Giá thị trường
      </h2>
    ) : null}
    <PriceAnchor live={live} />
  </>
);
const anchor = () => document.getElementById("gia-thi-truong")!;

describe("a link to the market's prices", () => {
  it("leads the focus to their heading", () => {
    render(page(true, true));
    anchor().focus();
    expect(screen.getByRole("heading")).toHaveFocus();
  });

  it("does so on a page it has opened too, once the heading can be seen there", () => {
    const { rerender } = render(page(null, false));
    anchor().focus();
    expect(anchor()).toHaveFocus();
    rerender(page(null, true));
    expect(anchor()).toHaveFocus();
    rerender(page(true, true));
    expect(screen.getByRole("heading")).toHaveFocus();
  });
});
