import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QUOTE_MERGE_LABELS } from "@/constants/quote-merge";
import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";

import { CONVERSATION_ID, QUOTE_ID, cardMessageJson, unfold } from "./fixtures";

// Flow audit 2026-12-03 §4: the QUOTE_REQUEST card of a merge ask says what became of it.

// The pictures of the project are read apart; the merge itself never is.
beforeEach(() => {
  vi.spyOn(api, "get").mockRejectedValue(new Error("offline"));
});
afterEach(() => vi.restoreAllMocks());

const reads = () => vi.mocked(api.get).mock.calls.map(([path]) => String(path));

const REQUEST_ID = "44444444-4444-4444-8444-444444444444";
const PROJECT_ID = "55555555-5555-4555-8555-555555555555";
const DESIGN_ID = "66666666-6666-4666-8666-666666666666";

function renderRequestCard(extra: Record<string, unknown> = {}) {
  const message = chatMessageDtoSchema.parse(
    cardMessageJson("QUOTE_REQUEST", {
      scope: "PROJECT",
      requestId: REQUEST_ID,
      projectId: PROJECT_ID,
      projectName: "Bộ ly mùa hè",
      status: "CLOSED",
      lines: [{ designId: DESIGN_ID, designName: "Ly A", designStatus: "APPROVED", cartons: 50 }],
      ...extra,
    }),
  );
  renderWithProviders(<MessageItem conversationId={CONVERSATION_ID} message={message} canAct />);
  if (!screen.queryByRole("region")) unfold(/Yêu cầu báo giá/);
  return screen.getByRole("region", { name: "Yêu cầu báo giá Bộ ly mùa hè" });
}

describe("QUOTE_REQUEST card of a merge ask", () => {
  it("reads the merge from the card payload and says 'Đã gộp vào báo giá QT-…'", () => {
    const card = renderRequestCard({
      outcome: "MERGED",
      merge: {
        state: "ABSORBED",
        quoteNumber: "QT-20261203-0004",
        intoQuoteNumber: "QT-20261203-0004",
      },
    });

    expect(within(card).getByText("Đã gộp vào báo giá QT-20261203-0004.")).toBeInTheDocument();
    expect(within(card).getByText("Đã gộp vào báo giá")).toBeInTheDocument();
    expect(reads().filter((path) => path.includes("request"))).toEqual([]);
    // Merged, not drawn up: the number is not told a second time as the quote made from it.
    expect(within(card).getAllByText(/QT-20261203-0004/)).toHaveLength(1);
  });

  it("shows our reason when the merge was declined", () => {
    const card = renderRequestCard({
      status: "OPEN",
      merge: {
        state: "DECLINED",
        quoteNumber: "QT-20261203-0004",
        declineReason: "Báo giá đã chốt lịch in, xin tách đơn riêng.",
      },
    });

    expect(within(card).getByText(/^Yêu cầu này không được gộp/)).toHaveTextContent(
      "Lý do: Báo giá đã chốt lịch in, xin tách đơn riêng.",
    );
  });

  it("takes the merge from the payload when the BE sends it, without reading the requests", () => {
    const card = renderRequestCard({
      status: "OPEN",
      merge: { quoteId: QUOTE_ID, quoteNumber: "QT-20261203-0004", state: "PENDING" },
    });

    expect(within(card).getByText("Chờ chúng tôi thêm vào QT-20261203-0004.")).toBeInTheDocument();
    expect(within(card).getByText(QUOTE_MERGE_LABELS.statusWaiting)).toBeInTheDocument();
    expect(reads().filter((path) => path.includes("request"))).toEqual([]);
  });

  it("an ordinary request keeps its own status when the read fails", () => {
    const card = renderRequestCard({ status: "CLOSED", closeReason: "Khách hủy" });

    expect(within(card).getByText("Đã đóng")).toBeInTheDocument();
    expect(within(card).queryByText(/gộp/)).not.toBeInTheDocument();
  });
});
