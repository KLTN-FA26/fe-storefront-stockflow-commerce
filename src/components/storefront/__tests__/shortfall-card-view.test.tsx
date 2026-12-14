import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { customerShortfallCardSchema } from "@/lib/domain/shortfall-card";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { ShortfallCardView } from "../shortfall-card-view";

const card = customerShortfallCardSchema.parse(RAW_SHORTFALL);

function renderCard(patch: Partial<typeof card> = {}) {
  render(<ShortfallCardView card={{ ...card, ...patch }} />);
}

describe("ShortfallCardView — thẻ 'Giao thiếu N thùng' chỉ để xem (17 §4.16, GT-43)", () => {
  it("chờ cửa hàng xử lý: dòng thiếu, ngưỡng, ba hướng kèm hệ quả tiền, liên hệ Sale trước hạn; không LPN", () => {
    renderCard();
    expect(screen.getByRole("heading", { name: "Giao thiếu 3 thùng" })).toBeInTheDocument();
    expect(screen.getByText("Đang chờ cửa hàng xử lý")).toBeInTheDocument();
    expect(
      screen.getByText(/Giao 100 · đã nhận 97 · thiếu 3 thùng · Hư hỏng, Thất lạc/),
    ).toBeInTheDocument();
    expect(screen.getByText(/vượt dung sai/)).toBeInTheDocument();
    const options = screen.getByRole("list", { name: "Các cách xử lý" });
    expect(options.children).toHaveLength(3);
    expect(screen.getByText("Giao bù kèm đợt 2")).toBeInTheDocument();
    expect(screen.getByText(/bên bán chịu mọi chi phí/)).toBeInTheDocument();
    expect(screen.getByText(/Số tiền phải trả giảm tương ứng/)).toBeInTheDocument();
    expect(
      screen.getByText(
        /Vui lòng liên hệ Sale phụ trách để thống nhất hướng xử lý trước hết ngày 19\/12\/2026; quá hạn/,
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/LPN/)).not.toBeInTheDocument();
  });

  it("GT-43: không có ô chọn, nút hay biểu mẫu trên thẻ", () => {
    renderCard();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("hướng Sale không còn chọn được thì không hiện; hợp đồng cũ không nói tự bớt khi quá hạn", () => {
    renderCard({
      legacyContract: true,
      options: card.options.map((option) =>
        option.choice === "MAKE_UP_WITH_NEXT_BATCH" ? { ...option, available: false } : option,
      ),
    });
    expect(screen.queryByText(/kèm đợt/)).not.toBeInTheDocument();
    expect(screen.getByRole("list", { name: "Các cách xử lý" }).children).toHaveLength(2);
    expect(
      screen.getByText(
        "Vui lòng liên hệ Sale phụ trách để thống nhất hướng xử lý trước hết ngày 19/12/2026.",
      ),
    ).toBeInTheDocument();
  });

  it("đã chốt sẵn (trong dung sai / quá hạn) → 'Chờ Sale thực hiện', không còn danh sách hướng", () => {
    renderCard({ status: "ANSWERED", choice: "REDUCE", choiceSource: "EXPIRED" });
    expect(screen.getByText("Chờ Sale thực hiện")).toBeInTheDocument();
    expect(screen.getByText("Cách xử lý: Bớt (quá hạn thống nhất với Sale)")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Các cách xử lý" })).not.toBeInTheDocument();
    expect(screen.queryByText(/liên hệ Sale phụ trách/)).not.toBeInTheDocument();
  });

  it("Sale đã ghi và thực hiện bớt → 'Sale đã chọn', ngày thực hiện, tiền dư xem ở mục Hoàn tiền", () => {
    renderCard({
      status: "EXECUTED",
      choice: "REDUCE",
      choiceSource: "SALES",
      executedAt: "2026-12-13T03:00:00Z",
    });
    expect(screen.getByText("Đã thực hiện")).toBeInTheDocument();
    expect(screen.getByText("Sale đã chọn: Bớt")).toBeInTheDocument();
    expect(screen.getByText(/Đã thực hiện ngày 13\/12\/2026/)).toBeInTheDocument();
    expect(screen.getByText(/xem mục Hoàn tiền của đơn/)).toBeInTheDocument();
  });

  it.each([
    ["SUPERSEDED", "Đã thay bằng thẻ mới"],
    ["EXPIRED", "Hết hiệu lực"],
  ] as const)("%s → nhãn %s, không danh sách hướng", (status, label) => {
    renderCard({ status });
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Các cách xử lý" })).not.toBeInTheDocument();
  });

  it("giao bù đã thực hiện mà chưa có lô giao bù → 'chờ tạo lô giao bù'; tên SP vắng → SKU", () => {
    renderCard({
      status: "EXECUTED",
      choice: "MAKE_UP_SEPARATE",
      choiceSource: "SALES",
      executedAt: "2026-12-13T03:00:00Z",
      makeUpShipmentCode: null,
      tripCode: null,
      lines: card.lines.map((line) => ({ ...line, productName: null })),
    });
    expect(screen.getByText("Sale đã chọn: Giao bù riêng")).toBeInTheDocument();
    expect(screen.getByText("Đã thực hiện — chờ tạo lô giao bù")).toBeInTheDocument();
    expect(screen.queryByText(/Chuyến giao bù/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chuyến TR/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Hoàn tiền của đơn/)).not.toBeInTheDocument();
    expect(screen.getByText("SKU-1")).toBeInTheDocument();
  });
});
