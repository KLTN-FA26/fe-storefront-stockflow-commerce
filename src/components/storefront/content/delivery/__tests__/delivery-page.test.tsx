import { act, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DEFAULT_NAME } from "@/components/storefront/home/cup-demo-artwork";
import { tryPrint } from "@/components/storefront/home/tried-print";
import { DELIVERY } from "@/content/pages/delivery";

import { DeliveryPage } from "../../delivery-page";

const record = () => screen.getByRole("figure", { name: /^Biên bản giao nhận hàng hóa/ });
const definition = (term: string) => within(record()).getByText(term).nextElementSibling;

describe("DeliveryPage", () => {
  afterEach(() => act(() => tryPrint({ name: DEFAULT_NAME })));

  it("says beside its title that the freight is in the price", () => {
    render(<DeliveryPage />);
    const title = screen.getByRole("heading", { level: 1, name: "Giao hàng" });
    expect(title.nextElementSibling).toHaveTextContent(
      "Phí vận chuyển đến nơi nhận đã gồm trong đơn giá",
    );
  });

  it("makes the record out to the name the visitor tries, never to the sample's: that is the sender", () => {
    render(<DeliveryPage />);
    expect(definition("Bên giao")).toHaveTextContent("StockFlow");
    act(() => tryPrint({ name: "Quầy Ộ" }));
    expect(definition("Bên nhận")).toHaveTextContent("Quầy Ộ");
    for (const name of ["  ", DEFAULT_NAME]) {
      act(() => tryPrint({ name }));
      expect(definition("Bên nhận")).toHaveTextContent("Tên doanh nghiệp");
    }
  });

  it("calls the record a sample and leaves what the receiver counts empty", () => {
    render(<DeliveryPage />);
    expect(record()).toHaveAccessibleName(/Mẫu, số liệu ví dụ/);
    const [head, ...rows] = within(record()).getAllByRole("row");
    expect(within(head!).getAllByRole("columnheader").at(-1)).toHaveTextContent(
      "Thực nhận (thùng)",
    );
    for (const row of rows) {
      expect(within(row).getAllByRole("cell").at(-1)).toHaveTextContent(DELIVERY.record.blank);
    }
    expect(within(rows.at(-1)!).getAllByRole("cell")[1]).toHaveTextContent("20");
    expect(record()).toHaveTextContent("Đủ 20 thùng");
  });

  it("says how the address is changed before signing, until the first truck and after it", () => {
    render(<DeliveryPage />);
    const change = screen.getByRole("region", { name: "Đổi địa điểm giao hàng" });
    expect(
      within(change)
        .getAllByRole("listitem")
        .map((stretch) => stretch.textContent),
    ).toEqual([
      "Chưa ký hợp đồngSửa trong hợp đồng",
      "Đã ký, xe đầu tiên chưa rời khoĐổi được",
      "Xe đầu tiên đã rời khoKhông đổi được",
    ]);
  });

  it("tells of missing cartons on the returns page, and of what ending costs on the cancellation page", () => {
    render(<DeliveryPage />);
    expect(
      screen
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"))
        .filter((href) => /thieu|huy/.test(href ?? "")),
    ).toEqual(["/huy-don#phi-huy", "/tra-hang-khieu-nai#giao-thieu"]);
  });
});
