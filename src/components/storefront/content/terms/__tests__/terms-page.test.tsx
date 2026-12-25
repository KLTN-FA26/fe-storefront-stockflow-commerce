import { render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { forget, tryPrint } from "@/components/storefront/home/tried-print";
import { TERMS } from "@/content/pages/terms";
import { sellerProfileDtoSchema } from "@/features/site-info/schemas";

import { TermsPage } from "../../terms-page";
import { SellerParty } from "../seller";

vi.mock("next/navigation", () => ({ usePathname: () => "/dieu-khoan" }));

const PROFILE = sellerProfileDtoSchema.parse({
  legalName: "CÔNG TY TNHH MẪU",
  taxCode: "0100000000",
  address: "Số 1 Đường Mẫu",
  representative: "Nguyễn Văn Mẫu",
  representativeTitle: "Giám đốc",
});
const draw = () => render(<TermsPage seller={<SellerParty profile={PROFILE} />} />);
const plain = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();
const section = (id: string) => document.getElementById(id) as HTMLElement;

afterEach(() => forget());

describe("TermsPage", () => {
  it("opens with the defaults as the text of a contract, each value a link to its rule", () => {
    draw();
    const defaults = section(TERMS.defaults.id);
    expect(plain(within(defaults).getByRole("paragraph").textContent)).toBe(
      "Số lượng giao được chênh lệch ±5%. Bản in được bảo hành 6 tháng kể từ ngày giao hàng. " +
        "Mỗi mặt hàng có 2 lần in mẫu miễn phí. Bên vi phạm chịu phạt 8% giá trị phần nghĩa vụ bị " +
        "vi phạm và bồi thường thiệt hại thực tế, trực tiếp.",
    );
    expect(
      within(defaults)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["±5%", "/tra-hang-khieu-nai#giao-thieu"],
      ["6 tháng", "/tra-hang-khieu-nai#bao-hanh"],
      ["2 lần", "/mau-in-thu"],
      ["8%", "#phat-vi-pham"],
    ]);
    expect(section("phat-vi-pham")).toBeInTheDocument();
  });

  it("says once that a contract comes before the defaults", () => {
    draw();
    expect(screen.getAllByText(/áp dụng theo hợp đồng/)).toHaveLength(1);
  });

  it("sets the seller as registered against a buyer who is nobody until a name is tried", () => {
    draw();
    const seller = screen.getByRole("region", { name: "Bên bán" });
    for (const text of [PROFILE.legalName, "0100000000", "Nguyễn Văn Mẫu, Giám đốc"])
      expect(seller).toHaveTextContent(text ?? "");
    expect(within(seller).getByRole("heading", { level: 3 })).toHaveTextContent("Ký sau");
    const buyer = screen.getByRole("region", { name: "Bên mua" });
    expect(buyer).toHaveTextContent("TÊN DOANH NGHIỆP");
    expect(buyer).toHaveTextContent("Mẫu");
    expect(within(buyer).getByRole("heading", { level: 3 })).toHaveTextContent("Ký trước");
  });

  it("makes the contract out to the name the visitor tried", () => {
    tryPrint({ name: "Trà Nhà Lá" });
    draw();
    const buyer = screen.getByRole("region", { name: "Bên mua" });
    expect(buyer).toHaveTextContent("Trà Nhà Lá");
    expect(buyer).not.toHaveTextContent("TÊN DOANH NGHIỆP");
  });

  it("gives every limit its figure and the day it runs from", () => {
    draw();
    const items = within(section(TERMS.limits.id)).getAllByRole("listitem");
    expect(items.map((item) => item.firstElementChild?.textContent)).toEqual([
      "14",
      "7",
      "3",
      "7",
      "7",
      "3",
      "30",
    ]);
    for (const item of items) expect(plain(item.textContent)).toMatch(/^\d+ ?ngày .* kể từ ngày /);
  });

  it("steps down through its headings without a gap", () => {
    draw();
    const levels = screen.getAllByRole("heading").map(({ tagName }) => Number(tagName[1]));
    expect(levels[0]).toBe(1);
    levels.reduce((before, level) => {
      expect(level).toBeLessThanOrEqual(before + 1);
      return level;
    });
  });

  it("cites no article of a law", () => {
    draw();
    expect(document.body.textContent).not.toMatch(/Điều \d|Luật|Nghị định|Bộ luật/);
  });
});
