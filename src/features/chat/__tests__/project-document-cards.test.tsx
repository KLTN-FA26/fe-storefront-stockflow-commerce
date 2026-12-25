import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { ConversationRow } from "../components/conversation-row";
import { MessageItem } from "../components/message-item";
import { chatConversationDtoSchema, chatMessageDtoSchema } from "../schemas";

import { cardMessageJson, conversationJson, quotePayload, CONVERSATION_ID } from "./fixtures";

describe("project document card fields", () => {
  it("shows a supplementary quote's base from the card payload", () => {
    const message = chatMessageDtoSchema.parse(
      cardMessageJson("QUOTE", quotePayload({ kind: "SUPPLEMENT", baseNumber: "QT-1" })),
    );
    renderWithProviders(
      <MessageItem conversationId={CONVERSATION_ID} message={message} canAct={false} />,
    );
    expect(screen.getByText("Bổ sung của QT-1")).toBeInTheDocument();
  });

  it("shows the contract's amendedBy notice while avoiding an inaccessible draft order", () => {
    const message = chatMessageDtoSchema.parse(
      cardMessageJson("CONTRACT", {
        contractId: CONVERSATION_ID,
        orderId: CONVERSATION_ID,
        number: "HD-1",
        status: "CHANGES_REQUESTED",
        amendedBy: "QT-1-BS2",
      }),
    );
    renderWithProviders(
      <MessageItem conversationId={CONVERSATION_ID} message={message} canAct={false} />,
    );
    expect(screen.getByText("Hợp đồng đang được soạn lại theo QT-1-BS2")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Xem đơn hàng" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tải hợp đồng" })).not.toBeInTheDocument();
  });

  it("links a project row to its own conversation (the list groups several per project) and shows unread and latest document status", () => {
    const conversation = chatConversationDtoSchema.parse(
      conversationJson({
        project: { id: CONVERSATION_ID, name: "Bộ ly" },
        unread: 2,
        latestStatus: {
          cardKind: "QUOTE",
          status: "SENT",
          number: "QT-1",
          messageId: CONVERSATION_ID,
          seq: 1,
          sentAt: "2026-12-03T03:00:00Z",
        },
      }),
    );
    renderWithProviders(<ConversationRow conversation={conversation} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", `/chat/${CONVERSATION_ID}`);
    expect(screen.getByLabelText("2 tin chưa đọc")).toBeInTheDocument();
    expect(screen.getByText(/QT-1/)).toBeInTheDocument();
  });

  it("names a transfer card's status once, and shows no line without a status (K6)", () => {
    const row = (status: string | null) =>
      chatConversationDtoSchema.parse(
        conversationJson({
          latestStatus: {
            cardKind: "PAYMENT_INFO",
            status,
            number: "HD-20261102-000014-1",
            messageId: CONVERSATION_ID,
            seq: 1,
            sentAt: "2026-12-03T03:00:00Z",
          },
        }),
      );
    const { unmount } = renderWithProviders(<ConversationRow conversation={row("DUE")} />);
    expect(screen.getByText("Thông tin chuyển khoản HD-20261102-000014-1")).toBeInTheDocument();
    expect(screen.getByText("Chờ thanh toán")).toBeInTheDocument();
    expect(screen.queryByText(/Trạng thái mới nhất/)).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<ConversationRow conversation={row(null)} />);
    expect(screen.queryByText(/HD-20261102-000014-1/)).not.toBeInTheDocument();
  });
});
