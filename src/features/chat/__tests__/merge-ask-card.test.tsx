import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";

import { CONVERSATION_ID, QUOTE_ID, cardMessageJson } from "./fixtures";

// Flow audit 2026-12-03 §4: the QUOTE_REQUEST card of a merge ask says what became of it.

afterEach(() => vi.restoreAllMocks());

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
  return screen.getByRole("region", { name: /Yêu cầu báo giá cả dự án/ });
}

describe("QUOTE_REQUEST card of a merge ask", () => {
  it("reads the merge from the card payload and says 'Đã gộp vào báo giá QT-…'", async () => {
    const get = vi.spyOn(api, "get");
    const card = renderRequestCard({
      outcome: "MERGED",
      merge: {
        state: "ABSORBED",
        quoteNumber: "QT-20261203-0004",
        intoQuoteNumber: "QT-20261203-0004",
      },
    });

    expect(
      await within(card).findAllByText("Đã gộp vào báo giá QT-20261203-0004"),
    ).not.toHaveLength(0);
    expect(get).not.toHaveBeenCalled();
    // Merged, not drawn up: no "Sale đã lập báo giá … từ yêu cầu này".
    expect(within(card).queryByText(/từ yêu cầu này/)).not.toBeInTheDocument();
    expect(within(card).getByText("Đã gộp vào báo giá")).toBeInTheDocument();
  });

  it("shows Sales' reason when the merge was declined", async () => {
    const card = renderRequestCard({
      status: "OPEN",
      merge: {
        state: "DECLINED",
        quoteNumber: "QT-20261203-0004",
        declineReason: "Báo giá đã chốt lịch in, xin tách đơn riêng.",
      },
    });

    expect(await within(card).findByText("Sale không gộp yêu cầu này")).toBeInTheDocument();
    expect(
      within(card).getByText("Báo giá đã chốt lịch in, xin tách đơn riêng."),
    ).toBeInTheDocument();
  });

  it("takes the merge from the payload when the BE sends it, without reading the requests", async () => {
    const get = vi.spyOn(api, "get");
    const card = renderRequestCard({
      status: "OPEN",
      merge: { quoteId: QUOTE_ID, quoteNumber: "QT-20261203-0004", state: "PENDING" },
    });

    expect(within(card).getByText("Chờ Sale thêm vào QT-20261203-0004")).toBeInTheDocument();
    expect(within(card).getByText("Chờ Sale gộp vào báo giá")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });

  it("an ordinary request keeps its own status when the read fails", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new Error("offline"));
    const card = renderRequestCard({ status: "CLOSED", closeReason: "Khách huỷ" });

    expect(await within(card).findByText("Đã đóng")).toBeInTheDocument();
    expect(card.querySelector("[data-merge-state]")).toBeNull();
  });
});
