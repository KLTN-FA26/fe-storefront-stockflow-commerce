/** P7 DELIVERY_SHORTFALL — thẻ "Giao thiếu N thùng" trong chat (16 §4.6 bước 22a): khách chọn + xác nhận trên thẻ. */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  it("khách chọn hướng, xác nhận → POST /orders/me/{id}/shortfall-cards/{cardId}/choice với version", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: { ...RAW_SHORTFALL, status: "ANSWERED", choice: "REDUCE" },
    });
    renderCard(RAW_SHORTFALL);
    const card = screen.getByRole("article", { name: "Giao thiếu 3 thùng" });
    expect(within(card).queryByText(/Tài xế làm rơi|Nhân viên A|LPN-0001/)).not.toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(within(card).getByRole("radio", { name: /^Bớt/ }));
    await user.click(within(card).getByRole("button", { name: "Xác nhận lựa chọn" }));
    await user.click(within(card).getByRole("button", { name: "Xác nhận lựa chọn" }));
    expect(post).toHaveBeenCalledWith(
      `/orders/me/${RAW_SHORTFALL.orderId}/shortfall-cards/card-1/choice`,
      { choice: "REDUCE", version: 3 },
    );
  });

  it("thẻ đã chọn → 'Chờ Sale thực hiện', không ô chọn; người không được thao tác chỉ xem", () => {
    renderCard({ ...RAW_SHORTFALL, status: "ANSWERED", choice: "MAKE_UP_SEPARATE" });
    expect(screen.getAllByText("Chờ Sale thực hiện").length).toBeGreaterThan(0);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });

  it("canAct=false → chỉ xem", () => {
    renderCard(RAW_SHORTFALL, false);
    expect(screen.queryByRole("radio")).not.toBeInTheDocument();
  });
});
