import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FAQ } from "@/content/pages/faq";

import { Terms } from "../terms";

const spoken = (element: Element | null | undefined) =>
  (element?.textContent ?? "").replace(/\s+/g, " ").trim();

describe("the contract's default terms", () => {
  it("says each figure with its unit and its condition, and leads to its page", () => {
    render(<Terms />);
    const terms = screen
      .getAllByRole("term")
      .map((term) => [
        spoken(term),
        within(term).getByRole("link").getAttribute("href"),
        spoken(term.nextElementSibling).length > 40,
      ]);
    expect(terms).toEqual([
      ["Phí hủy đơn hàng 0 đồng", "/huy-don", true],
      ["Dung sai số lượng ±5%", "/tra-hang-khieu-nai#giao-thieu", true],
      ["Thời hạn khiếu nại 7 ngày", "/tra-hang-khieu-nai", true],
      ["Bảo hành chất lượng in 6 tháng", "/tra-hang-khieu-nai#bao-hanh", true],
    ]);
  });

  it("counts the last two from the same day", () => {
    render(<Terms />);
    const stages = screen.getAllByRole("listitem");
    expect(stages.map((stage) => spoken(within(stage).getByRole("heading")))).toEqual([
      "Từ khi ký hợp đồng",
      "Từ khi sản xuất hàng loạt",
      "Từ ngày giao hàng",
    ]);
    expect(stages.map((stage) => within(stage).getAllByRole("term").length)).toEqual([1, 1, 2]);
  });

  it("counts the answers instead of naming a number of its own", () => {
    render(<Terms />);
    const answers = FAQ.groups.flatMap((group) => group.items).length;
    expect(screen.getByText(`${answers} câu trả lời`)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Câu hỏi khác" })).toHaveAttribute(
      "href",
      "/cau-hoi-thuong-gap",
    );
  });
});
