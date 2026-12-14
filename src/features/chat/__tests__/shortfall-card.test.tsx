/** P7 DELIVERY_SHORTFALL — thẻ "Giao thiếu N thùng" trong chat (16 §4.6 bước 22a); GT-43: chỉ để xem. */
import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";
import { CONVERSATION_ID, cardMessageJson } from "./fixtures";

afterEach(() => vi.restoreAllMocks());

function renderCard(payload: Record<string, unknown>, canAct = true) {
  const message = chatMessageDtoSchema.parse(cardMessageJson("DELIVERY_SHORTFALL", payload));
  return renderWithProviders(
    <MessageItem conversationId={CONVERSATION_ID} message={message} canAct={canAct} />,
  );
}

describe("DELIVERY_SHORTFALL trong chat", () => {
  it("chủ đơn chỉ xem: các hướng, hạn liên hệ Sale; không ô chọn, không gọi API; không dữ liệu nội bộ", () => {
    const post = vi.spyOn(api, "post");
    renderCard(RAW_SHORTFALL);
    const card = screen.getByRole("article", { name: "Giao thiếu 3 thùng" });
    expect(within(card).getByText("Đang chờ cửa hàng xử lý")).toBeInTheDocument();
    expect(within(card).getByRole("list", { name: "Các cách xử lý" })).toBeInTheDocument();
    expect(within(card).getByText(/liên hệ Sale phụ trách/)).toBeInTheDocument();
    expect(within(card).queryByRole("radio")).not.toBeInTheDocument();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    expect(within(card).queryByText(/Tài xế làm rơi|Nhân viên A|LPN-0001/)).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Xem đơn hàng" })).toHaveAttribute(
      "href",
      expect.stringContaining(`${RAW_SHORTFALL.orderId}?tab=shipping`),
    );
  });

  it("Sale đã ghi và thực hiện → hiện hướng Sale đã chọn, không tên nhân viên", () => {
    renderCard({
      ...RAW_SHORTFALL,
      status: "EXECUTED",
      choice: "MAKE_UP_SEPARATE",
      choiceSource: "SALES",
      executedAt: "2026-12-13T03:00:00Z",
      makeUpShipmentCode: "SH-2",
    });
    expect(screen.getByText("Sale đã chọn: Giao bù riêng")).toBeInTheDocument();
    expect(screen.getByText("Chuyến giao bù SH-2")).toBeInTheDocument();
    expect(screen.queryByText(/Nhân viên A/)).not.toBeInTheDocument();
  });

  it("người không phải chủ đơn (canAct=false) thấy cùng thẻ chỉ đọc", () => {
    renderCard({ ...RAW_SHORTFALL, status: "ANSWERED", choice: "REDUCE" }, false);
    expect(screen.getAllByText("Chờ Sale thực hiện").length).toBeGreaterThan(0);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });
});
