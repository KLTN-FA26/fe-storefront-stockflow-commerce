import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { DELIVERY } from "@/content/pages/delivery";
import { RETURNS } from "@/content/pages/returns";

import { ReturnsPage } from "../../returns-page";

/** Every sentence of a page's words. A title is none: one page may call the other's part by its name. */
function sentencesOf(content: unknown): string[] {
  if (typeof content === "string") {
    return content.split(/(?<=[.;:?])\s+/).filter((sentence) => /[.;:]$/.test(sentence));
  }
  return content && typeof content === "object" ? Object.values(content).flatMap(sentencesOf) : [];
}

describe("ReturnsPage", () => {
  it("leads to the orders, where a return is asked for, and says that one signs in first", () => {
    render(<ReturnsPage phone="(028) 3765 0000" />);
    const action = screen.getByRole("link", { name: "Gửi yêu cầu trả hàng" });
    expect(action).toHaveAttribute("href", "/account/orders");
    expect(action.nextElementSibling).toHaveTextContent(/^Đăng nhập/);
  });

  it("tells the five steps as sentences, whoever acts first", () => {
    render(<ReturnsPage phone="(028) 3765 0000" />);
    const steps = within(screen.getByRole("region", { name: "Các bước trả hàng" }));
    expect(
      steps.getAllByRole("listitem").map((step) => step.querySelector("p")?.textContent),
    ).toEqual([
      "Khách hàng gửi yêu cầu kèm ảnh.",
      "Nhân viên kinh doanh xem ảnh, duyệt hoặc từ chối.",
      "Khách hàng gửi hàng về kho.",
      "Nhân viên kinh doanh đề xuất số tiền hoàn.",
      "Bộ phận kế toán hoàn tiền.",
    ]);
  });

  it("shows what one missing carton in twenty leads to, and what three do", () => {
    render(<ReturnsPage phone="(028) 3765 0000" />);
    const short = within(screen.getByRole("region", { name: "Giao thiếu thùng" }));
    const [allowed, over] = short.getAllByRole("listitem");
    expect(within(allowed!).getByRole("img")).toHaveAccessibleName(/20 thùng .* 1 chỗ/);
    expect(allowed).toHaveTextContent(
      "Thiếu 1 trong 20 thùng, trong dung saiGiảm trừ khỏi hợp đồng",
    );
    expect(within(over!).getByRole("img")).toHaveAccessibleName(/20 thùng .* 3 chỗ/);
    expect(over).toHaveTextContent("Thiếu 3 trong 20 thùng, vượt dung saiGiao bù hoặc giảm trừ");
  });

  it("offers nothing but a return and a refund for faulty goods", () => {
    const { container } = render(<ReturnsPage phone="(028) 3765 0000" />);
    expect(container).not.toHaveTextContent(/đổi hàng|in lại|sản xuất lại|phương án khắc phục/i);
  });

  it("gives whoever has no account the telephone number itself", () => {
    render(<ReturnsPage phone="(028) 3765 0000" />);
    expect(screen.getByRole("region", { name: "Khiếu nại" })).toHaveTextContent(
      "Khách hàng chưa có tài khoản xin gọi (028) 3765 0000.",
    );
  });

  it("shares no sentence with the delivery page", () => {
    const there = new Set(sentencesOf(DELIVERY));
    expect(there.size).toBeGreaterThan(10);
    expect(sentencesOf(RETURNS).filter((sentence) => there.has(sentence))).toEqual([]);
  });
});
