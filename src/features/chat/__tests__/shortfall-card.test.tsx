/** P7 DELIVERY_SHORTFALL: the paper "Giao thiếu N thùng" in the talk (16 §4.6 step 22a); GT-43: agreed in words, no form. */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";
import { RAW_SHORTFALL } from "@/test/shortfall-card-fixture";

import { MessageItem } from "../components/message-item";
import { OrderFactsProvider, orderFactsOf } from "../components/cards/order-facts";
import { chatDealSchema } from "../deal-schemas";
import { chatMessageDtoSchema } from "../schemas";
import { CONVERSATION_ID, cardMessageJson, unfold } from "./fixtures";

import type { ChatMessage } from "../types";

afterEach(() => vi.restoreAllMocks());

function renderCard(
  payload: Record<string, unknown>,
  onReply?: (message: ChatMessage, answer?: string) => void,
) {
  const message = chatMessageDtoSchema.parse(cardMessageJson("DELIVERY_SHORTFALL", payload));
  return renderWithProviders(
    <MessageItem
      conversationId={CONVERSATION_ID}
      message={message}
      canAct={onReply !== undefined}
      onReply={onReply}
    />,
  );
}

describe("DELIVERY_SHORTFALL in the talk", () => {
  it("shows what is missing, the ways to settle it and until when; nothing of ours, nothing to choose", () => {
    const post = vi.spyOn(api, "post");
    renderCard(RAW_SHORTFALL);
    const card = screen.getByRole("region", { name: /Giao thiếu 3 thùng/ });
    expect(within(card).getByText("Chờ Quý khách trả lời")).toBeInTheDocument();
    const ways = within(card).getByRole("list", { name: "Các cách xử lý" });
    expect(within(ways).getAllByRole("listitem").length).toBeGreaterThan(1);
    expect(within(card).queryByRole("radio")).not.toBeInTheDocument();
    expect(within(card).queryByText(/Tài xế làm rơi|Nhân viên A|LPN-0001/)).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    expect(within(card).getByRole("link", { name: "Xem trong đơn hàng" })).toHaveAttribute(
      "href",
      expect.stringContaining(`${RAW_SHORTFALL.orderId}?tab=shipping`),
    );
  });

  it("is answered in words: a way writes its sentence, the quiet button only quotes the paper", async () => {
    const user = userEvent.setup();
    const onReply = vi.fn();
    renderCard(RAW_SHORTFALL, onReply);
    await user.click(screen.getByRole("button", { name: "Bớt khỏi đơn" }));
    expect(onReply.mock.lastCall?.[1]).toBe("Về 3 thùng còn thiếu, tôi chọn bớt khỏi đơn.");
    await user.click(screen.getByRole("button", { name: "Viết câu trả lời khác" }));
    expect(onReply.mock.lastCall?.[1]).toBeUndefined();
  });

  it("speaks of no money of an order that is paid, and adds the missing cartons to a batch that comes again", () => {
    const batch = RAW_SHORTFALL.options.find(({ targetBatchSeq }) => targetBatchSeq);
    const deal = chatDealSchema.parse({
      key: "a",
      order: { id: RAW_SHORTFALL.orderId, number: "SO-1", status: "SHIPPED" },
      installments: { paid: 2, total: 2 },
      shipping: {
        shipments: [
          { id: "s", status: "DELIVERY_FAILED", deliveryBatchSeq: batch?.targetBatchSeq },
        ],
      },
    });
    const message = chatMessageDtoSchema.parse(
      cardMessageJson("DELIVERY_SHORTFALL", RAW_SHORTFALL),
    );
    renderWithProviders(
      <OrderFactsProvider value={orderFactsOf([deal])}>
        <MessageItem conversationId={CONVERSATION_ID} message={message} canAct={false} />
      </OrderFactsProvider>,
    );
    expect(screen.getByText("Giao bù cùng lần giao lại")).toBeInTheDocument();
    expect(screen.getByText(/đã trả đủ, không phải trả thêm/)).toBeInTheDocument();
    expect(screen.queryByText(/Nếu chưa trả tiền/)).not.toBeInTheDocument();
  });

  it("once settled folds into one line; opened again it says how, and names nobody of our staff", () => {
    renderCard({
      ...RAW_SHORTFALL,
      status: "EXECUTED",
      choice: "MAKE_UP_SEPARATE",
      choiceSource: "SALES",
      executedAt: "2026-12-13T03:00:00Z",
      makeUpShipmentCode: "SH-2",
    });
    unfold(/Giao thiếu 3 thùng|giao thiếu 3 thùng/);
    expect(screen.getByText(/Giao bù riêng/)).toBeInTheDocument();
    expect(screen.getByText(/SH-2/)).toBeInTheDocument();
    expect(screen.queryByText(/Nhân viên A/)).not.toBeInTheDocument();
  });

  it("asks for nothing once the way is agreed, nor of somebody who may only read", () => {
    const { unmount } = renderCard(
      { ...RAW_SHORTFALL, status: "ANSWERED", choice: "REDUCE" },
      vi.fn(),
    );
    expect(screen.getByText("Chờ chúng tôi thực hiện")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Trả lời" })).not.toBeInTheDocument();
    unmount();
    renderCard(RAW_SHORTFALL);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
