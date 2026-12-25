import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { TalkRow } from "../components/talk-row";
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

  it("names a talk by its project and leads to it, with what is unread and whose turn it is", () => {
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
    renderWithProviders(<TalkRow conversation={conversation} />);
    const row = screen.getByRole("link");
    expect(row).toHaveAttribute("href", `/chat/${CONVERSATION_ID}`);
    expect(screen.getByLabelText("2 tin nhắn chưa đọc")).toBeInTheDocument();
    expect(row).toHaveTextContent("Bộ ly");
    expect(row).toHaveTextContent("Chờ Quý khách trả lời");
    // A name, never a code.
    expect(row).not.toHaveTextContent("QT-1");
  });

  it("says of a transfer that it waits for payment, and nothing without a status (K6)", () => {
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
    const { unmount } = renderWithProviders(<TalkRow conversation={row("DUE")} />);
    expect(screen.getAllByText("Chờ thanh toán")).toHaveLength(1);
    expect(screen.queryByText(/HD-20261102-000014-1/)).not.toBeInTheDocument();
    unmount();
    renderWithProviders(<TalkRow conversation={row(null)} />);
    expect(screen.queryByText(/Chờ|HD-20261102-000014-1/)).not.toBeInTheDocument();
  });
});
