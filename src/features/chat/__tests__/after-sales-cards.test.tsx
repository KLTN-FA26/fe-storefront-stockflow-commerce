import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";
import { CONVERSATION_ID, cardMessageJson } from "./fixtures";

const ORDER_ID = "99999999-9999-4999-8999-999999999999";

function renderCard(json: Record<string, unknown>) {
  const message = chatMessageDtoSchema.parse(json);
  return renderWithProviders(
    <MessageItem conversationId={CONVERSATION_ID} message={message} canAct />,
  );
}

const regionOf = (name: RegExp) => screen.getByRole("region", { name });

describe("chat overhaul D11: the four after-sales cards carry no customer action", () => {
  it("CANCELLATION_REQUEST shows the decision and Sales' answer, and links to the order", () => {
    renderCard(
      cardMessageJson(
        "CANCELLATION_REQUEST",
        {
          requestId: "r-1",
          orderId: ORDER_ID,
          orderNumber: "SO-20261120-000012",
          status: "REJECTED",
          requestedAt: "2026-11-20T02:00:00Z",
          decidedAt: "2026-11-20T05:00:00Z",
          decisionNote: "Hàng đã in xong nên không huỷ được.",
        },
        { state: "CLOSED", customerActions: ["ACCEPT"] },
      ),
    );
    const card = regionOf(/Yêu cầu huỷ đơn/);
    expect(within(card).getByText("Không được chấp nhận")).toBeInTheDocument();
    expect(within(card).getByText("Hàng đã in xong nên không huỷ được.")).toBeInTheDocument();
    expect(within(card).queryAllByRole("button")).toHaveLength(0);
    expect(within(card).getByRole("link", { name: "Xem đơn hàng" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
  });

  it("CANCELLATION_REQUEST never shows the system text of an expiry", () => {
    renderCard(
      cardMessageJson("CANCELLATION_REQUEST", {
        requestId: "r-2",
        orderId: ORDER_ID,
        status: "EXPIRED",
        decisionNote: "Closed by the system: the order was packed",
      }),
    );
    expect(screen.getByText("Đã đóng")).toBeInTheDocument();
    expect(screen.queryByText(/Closed by the system/)).not.toBeInTheDocument();
  });

  it("RETURN_REQUEST links to the return's own page and shows the approved count", () => {
    renderCard(
      cardMessageJson("RETURN_REQUEST", {
        returnRequestId: "ret-1",
        rmaNumber: "RMA-20261125-0001",
        orderId: ORDER_ID,
        status: "AWAITING_RETURN",
        returnDeadline: "2026-12-10",
        lines: [
          {
            sku: "LY-12OZ",
            productName: "Ly giấy 12oz",
            requestedQuantity: 2,
            approvedQuantity: 1,
          },
        ],
      }),
    );
    const card = regionOf(/Yêu cầu trả hàng/);
    expect(within(card).getByText("Chờ gửi hàng về")).toBeInTheDocument();
    expect(within(card).getByText("xin 2")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Xem yêu cầu trả hàng" })).toHaveAttribute(
      "href",
      "/account/returns/ret-1",
    );
    expect(within(card).queryAllByRole("button")).toHaveLength(0);
  });

  it("DELIVERY_FAILURE says why and how it travels again, never an internal note", () => {
    renderCard(
      cardMessageJson("DELIVERY_FAILURE", {
        caseId: "case-1",
        orderId: ORDER_ID,
        shipmentCode: "SH-1",
        status: "REDELIVERY",
        reasonCode: "WRONG_ADDRESS",
        redeliveryMode: "WITH_BATCH",
        travelsWithBatchSeq: 2,
        feeGross: 550_000,
        currency: "VND",
        internalNote: "Khách hay vắng nhà",
      }),
    );
    const card = regionOf(/Giao không thành công/);
    expect(within(card).getByText("Sẽ giao lại")).toBeInTheDocument();
    expect(within(card).getByText("Địa chỉ giao hàng không đúng")).toBeInTheDocument();
    expect(within(card).getByText("Giao cùng đợt 2")).toBeInTheDocument();
    expect(within(card).getByText(/550\.000/)).toBeInTheDocument();
    expect(screen.queryByText(/Khách hay vắng nhà/)).not.toBeInTheDocument();
  });

  it("PRODUCTION_PROGRESS marks the current step and never names the producer or the production order", () => {
    renderCard(
      cardMessageJson("PRODUCTION_PROGRESS", {
        productionOrderId: "PO-INTERNAL-7",
        orderId: ORDER_ID,
        orderNumber: "SO-20261120-000012",
        batchSeq: 1,
        stage: "PRINTING",
        expectedCompletionDate: "2026-12-05",
        cartonsOrdered: 40,
        cartonsReceived: 0,
        producerName: "Xưởng in Bình Dương",
      }),
    );
    const card = regionOf(/Tiến độ in · đợt 1/);
    const steps = within(card).getByRole("list", { name: "Tiến độ in" });
    expect(within(steps).getByText("Đang in").closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    );
    expect(within(card).getByText("0 / 40")).toBeInTheDocument();
    expect(screen.queryByText(/Xưởng in|PO-INTERNAL/)).not.toBeInTheDocument();
  });

  it("a payload the storefront cannot read falls back to the card's text", () => {
    renderCard(
      cardMessageJson(
        "DELIVERY_FAILURE",
        { orderId: ORDER_ID },
        {},
        { body: "Giao không thành công: đơn SO-9" },
      ),
    );
    expect(screen.getByText("Giao không thành công: đơn SO-9")).toBeInTheDocument();
  });
});

it("distinguishes goods still returning and formats the response deadline", () => {
  renderCard(
    cardMessageJson("DELIVERY_FAILURE", {
      caseId: "failure",
      orderId: ORDER_ID,
      status: "OPEN",
      awaitingReceipt: true,
      dueAt: "2026-12-10T03:00:00Z",
    }),
  );
  expect(screen.getByText("Hàng đang trên đường về kho")).toBeInTheDocument();
  expect(screen.getByText(/Vui lòng trả lời trước/)).toHaveTextContent("10/12/2026");
  expect(screen.queryByText(/Hàng đã về kho/)).not.toBeInTheDocument();
});
it("CLOSED CSAT never offers RATE even when the cached actions still do", () => {
  renderCard(
    cardMessageJson("CSAT_SURVEY", { scale: 5 }, { state: "CLOSED", customerActions: ["RATE"] }),
  );
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(screen.getByText("Khảo sát đã đóng.")).toBeInTheDocument();
});
