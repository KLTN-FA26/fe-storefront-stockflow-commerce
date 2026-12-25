import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Facts, GoodsLine, PaperHead } from "../paper";

describe("Facts", () => {
  it("keeps each figure with its own name, and leaves out what is not known", () => {
    render(
      <Facts
        label="Giao hàng"
        facts={[
          { name: "Tình trạng", value: "Đang giao" },
          null,
          { name: "Giao tới", value: "Nguyễn Hoài Nam", note: "+84908111222" },
        ]}
      />,
    );
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
      "Tình trạng",
      "Giao tới",
    ]);
    expect(screen.getByText("Tình trạng").nextElementSibling).toHaveTextContent("Đang giao");
    // A note belongs to the figure it stands under.
    expect(screen.getAllByRole("definition").map((value) => value.textContent)).toEqual([
      "Đang giao",
      "Nguyễn Hoài Nam",
      "+84908111222",
    ]);
  });

  it("is not there at all when nothing is known", () => {
    const { container } = render(<Facts facts={[null, null]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("PaperHead", () => {
  it("is named by what the paper is, its number and its state beside it", () => {
    render(<PaperHead id="paper" title="Hợp đồng" number="HD-1" state={<span>Đã ký</span>} />);
    expect(screen.getByRole("heading", { name: "Hợp đồng" })).toHaveAttribute("id", "paper");
    expect(screen.getByText("HD-1")).toBeInTheDocument();
    expect(screen.getByText("Đã ký")).toBeInTheDocument();
  });
});

describe("GoodsLine", () => {
  it("lets the words name the goods: their picture says nothing more to a screen reader", () => {
    render(
      <GoodsLine said={["Ly giấy 12oz"]} src="/print/product-cup-pet.webp" name="Ly giấy 12oz">
        <p>30 thùng (30.000 cái)</p>
      </GoodsLine>,
    );
    expect(screen.getByText("Ly giấy 12oz")).toBeInTheDocument();
    expect(screen.getByText("30 thùng (30.000 cái)")).toBeInTheDocument();
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});
