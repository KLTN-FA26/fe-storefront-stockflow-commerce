import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { customerShortfallCardSchema } from "@/lib/domain/shortfall-card";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { ShortfallCardView } from "../shortfall-card-view";

const card = customerShortfallCardSchema.parse(RAW_SHORTFALL);

function renderCard(patch: Partial<typeof card> = {}, canAct = true) {
  const onChoose = vi.fn();
  render(
    <ShortfallCardView
      card={{ ...card, ...patch }}
      canAct={canAct}
      pending={false}
      error={null}
      onChoose={onChoose}
    />,
  );
  return onChoose;
}

describe("ShortfallCardView — thẻ 'Giao thiếu N thùng' (17 §4.16)", () => {
  it("hiện dòng thiếu, ngưỡng, ba hướng kèm hệ quả, hạn chọn; không LPN", () => {
    renderCard();
    expect(screen.getByRole("heading", { name: "Giao thiếu 3 thùng" })).toBeInTheDocument();
    expect(
      screen.getByText(/Giao 100 · đã nhận 97 · thiếu 3 thùng · Hư hỏng, Thất lạc/),
    ).toBeInTheDocument();
    expect(screen.getByText(/vượt dung sai/)).toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    expect(screen.getByText(/bên bán chịu mọi chi phí/)).toBeInTheDocument();
    expect(screen.getByText(/Chọn trước hết ngày 19\/12\/2026/)).toBeInTheDocument();
    expect(screen.queryByText(/LPN/)).not.toBeInTheDocument();
  });

  it("chọn rồi xác nhận hai bước → gửi đúng hướng", async () => {
    const onChoose = renderCard();
    const user = userEvent.setup();
    const confirm = screen.getByRole("button", { name: "Xác nhận lựa chọn" });
    expect(confirm).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: /Giao bù riêng/ }));
    await user.click(confirm);
    expect(onChoose).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent(/Xác nhận chọn “Giao bù riêng”/);
    await user.click(screen.getByRole("button", { name: "Xác nhận lựa chọn" }));
    expect(onChoose).toHaveBeenCalledWith("MAKE_UP_SEPARATE");
  });

  it("hướng không còn làm được thì không hiện", () => {
    renderCard({
      options: card.options.map((option) =>
        option.choice === "MAKE_UP_WITH_NEXT_BATCH" ? { ...option, available: false } : option,
      ),
    });
    expect(screen.queryByRole("radio", { name: /kèm đợt/ })).not.toBeInTheDocument();
    expect(screen.getAllByRole("radio")).toHaveLength(2);
  });

  it("sau khi chọn: 'Chờ Sale thực hiện', không còn ô chọn; đã thực hiện / đã thay / hết hiệu lực", () => {
    renderCard({ status: "ANSWERED", choice: "REDUCE" });
    expect(screen.getAllByText("Chờ Sale thực hiện").length).toBeGreaterThan(0);
    expect(screen.getByText("Lựa chọn: Bớt")).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it.each([
    ["EXECUTED", "Đã thực hiện"],
    ["SUPERSEDED", "Đã thay bằng thẻ mới"],
    ["EXPIRED", "Hết hiệu lực"],
  ] as const)("%s → nhãn %s, không ô chọn", (status, label) => {
    renderCard({ status });
    expect(screen.getByText(label)).toBeInTheDocument();
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("P7c chưa có: giao bù đã thực hiện mà chưa có lô giao bù → 'chờ tạo lô giao bù'; tên SP vắng → SKU", () => {
    renderCard({
      status: "EXECUTED",
      choice: "MAKE_UP_SEPARATE",
      executedAt: "2026-12-13T03:00:00Z",
      makeUpShipmentCode: null,
      tripCode: null,
      lines: card.lines.map((line) => ({ ...line, productName: null })),
    });
    expect(screen.getByText("Đã thực hiện — chờ tạo lô giao bù")).toBeInTheDocument();
    expect(screen.queryByText(/Chuyến giao bù/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chuyến TR/)).not.toBeInTheDocument();
    expect(screen.getByText("SKU-1")).toBeInTheDocument();
  });

  it("không phải người được chọn (canAct=false) → chỉ xem", () => {
    renderCard({}, false);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });
});
