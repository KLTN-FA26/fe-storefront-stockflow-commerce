import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { contractStatusMeta } from "../labels";
import { chatMessageDtoSchema } from "../schemas";
import { CONVERSATION_ID, cardMessageJson, messageJson, unfold } from "./fixtures";

afterEach(() => vi.restoreAllMocks());

const ORDER_ID = "88888888-8888-4888-8888-888888888888";
const INVOICE_ID = "99999999-9999-4999-8999-999999999999";
const ROUND_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function renderMessage(json: Record<string, unknown>) {
  const message = chatMessageDtoSchema.parse(json);
  return renderWithProviders(
    <MessageItem conversationId={CONVERSATION_ID} message={message} canAct />,
  );
}

const samplePayload = (overrides: Record<string, unknown> = {}) => ({
  roundId: ROUND_ID,
  roundNo: 1,
  productionOrderCode: "PO-20261120-0001",
  status: "WAITING",
  openedAt: "2026-11-20T03:00:00Z",
  skus: [],
  media: [],
  ...overrides,
});

describe("ORDER_STATUS card", () => {
  it("words the shipment status and failure reason in Vietnamese, never the raw code", () => {
    renderMessage(
      cardMessageJson("ORDER_STATUS", {
        orderId: ORDER_ID,
        orderNumber: "SO-20261120-000001",
        shipmentCode: "SO-1-S1",
        status: "DELIVERY_FAILED",
        failureReasonCode: "CUSTOMER_ABSENT",
        carrierName: "Giao Hàng Nhanh",
        packageCount: 3,
        occurredAt: "2026-11-20T03:00:00Z",
      }),
    );
    const card = screen.getByRole("region", { name: /Giao hàng lần 1/ });
    expect(within(card).getByText("Chưa giao được")).toBeInTheDocument();
    expect(within(card).getByText("Không gặp được người nhận")).toBeInTheDocument();
    expect(within(card).getByText("3 thùng")).toBeInTheDocument();
    // Our own truck brings the goods: no carrier is named.
    expect(card).not.toHaveTextContent("Giao Hàng Nhanh");
    expect(card).not.toHaveTextContent("DELIVERY_FAILED");
    expect(within(card).getByRole("link", { name: "Theo dõi giao hàng" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}?tab=shipping`,
    );
  });
});

describe("ORDER_STATUS card superseded by a later shipment event", () => {
  it("keeps its own shipment status instead of 'Đã thay bằng bản mới'", () => {
    renderMessage(
      cardMessageJson(
        "ORDER_STATUS",
        { orderId: ORDER_ID, shipmentCode: "SO-1-S1", status: "DELIVERED" },
        { state: "SUPERSEDED" },
      ),
    );
    unfold(/Giao hàng lần 1, đã giao/);
    const card = screen.getByRole("region", { name: /Giao hàng/ });
    expect(within(card).getByText("Đã giao")).toBeInTheDocument();
    expect(card).not.toHaveTextContent("Đã thay bằng bản mới");
  });
});

describe("INVOICE card", () => {
  it("downloads the PDF through the e-invoice's short-lived link", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { url: "https://files.example.vn/invoice.pdf", expiresAt: "2026-11-20T04:00:00Z" },
    });
    const replace = vi.fn();
    vi.spyOn(window, "open").mockReturnValue({ location: { replace }, close: vi.fn() } as never);
    renderMessage(
      cardMessageJson("INVOICE", {
        id: INVOICE_ID,
        status: "ISSUED",
        orderId: ORDER_ID,
        orderNumber: "SO-20261120-000001",
        templateCode: "1C26T",
        symbol: "AA",
        invoiceNumber: 42,
        issueDate: "2026-11-20",
        currency: "VND",
        grandTotal: 22_842_000,
        hasXml: false,
        hasPdf: true,
      }),
    );
    unfold(/^Hóa đơn/);
    expect(screen.queryByRole("button", { name: /XML/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Tải PDF" }));
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("https://files.example.vn/invoice.pdf"),
    );
    expect(get.mock.calls.map(([path]) => path)).toContain(`/einvoices/me/${INVOICE_ID}/files/PDF`);
  });
});

describe("SAMPLE_APPROVAL card", () => {
  const waiting = () =>
    cardMessageJson("SAMPLE_APPROVAL", samplePayload(), {
      customerActions: ["APPROVE", "REQUEST_REPRINT"],
    });

  it("SF-UX-25: APPROVE asks for confirmation first, then posts and disables the buttons while pending", async () => {
    const user = userEvent.setup();
    let finish: (value: unknown) => void = () => undefined;
    const post = vi
      .spyOn(api, "post")
      .mockReturnValue(new Promise((resolve) => (finish = resolve)) as never);
    renderMessage(waiting());
    await user.click(screen.getByRole("button", { name: "Duyệt mẫu lần 1" }));
    const dialog = await screen.findByRole("dialog", { name: "Duyệt mẫu lần 1?" });
    expect(dialog).toHaveTextContent("Duyệt rồi không đổi được.");
    expect(post).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole("button", { name: "Duyệt mẫu" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[0]).toMatch(
      new RegExp(`^/chat/me/conversations/${CONVERSATION_ID}/cards/[^/]+/actions$`),
    );
    expect(post.mock.calls[0]?.[1]).toEqual({ action: "APPROVE" });
    // Behind the dialog, which hides them from the reader.
    expect(within(dialog).getByRole("button", { name: /Đang gửi|Duyệt mẫu/ })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Yêu cầu in lại lần 1", hidden: true }),
    ).toBeDisabled();
    finish({
      data: cardMessageJson("SAMPLE_APPROVAL", samplePayload({ status: "APPROVED" }), {
        state: "ACTED",
      }),
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Yêu cầu in lại lần 1" })).toBeEnabled(),
    );
  });

  it("SF-UX-25: backing out of the confirmation sends nothing", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(api, "post");
    renderMessage(waiting());
    await user.click(screen.getByRole("button", { name: "Duyệt mẫu lần 1" }));
    await user.click(await screen.findByRole("button", { name: "Quay lại" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(post).not.toHaveBeenCalled();
  });

  it("SF-UX-25: is named by the round and its goods, never by the production order's code", () => {
    renderMessage(
      cardMessageJson("SAMPLE_APPROVAL", samplePayload({ skus: ["KH-DEMO-CUP-01"] }), {
        customerActions: ["APPROVE"],
      }),
    );
    const card = screen.getByRole("region", { name: "Mẫu in lần 1 KH-DEMO-CUP-01" });
    expect(card).not.toHaveTextContent("PO-20261120-0001");
  });

  it("SF-UX-25: prefers the design name when the BE sends one", () => {
    renderMessage(
      cardMessageJson(
        "SAMPLE_APPROVAL",
        samplePayload({ designName: "Ly giấy 12oz logo đỏ", skus: ["KH-DEMO-CUP-01"], roundNo: 2 }),
        { customerActions: ["APPROVE"] },
      ),
    );
    expect(
      screen.getByRole("region", { name: "Mẫu in lần 2 Ly giấy 12oz logo đỏ" }),
    ).toBeInTheDocument();
  });

  it("REQUEST_REPRINT needs a note and posts it", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: cardMessageJson("SAMPLE_APPROVAL", samplePayload({ status: "REPRINT_REQUESTED" }), {
        state: "ACTED",
      }),
    });
    renderMessage(waiting());
    await user.click(screen.getByRole("button", { name: "Yêu cầu in lại lần 1" }));
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu in lại" }));
    expect(await screen.findByText("Vui lòng ghi rõ điểm cần in lại.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText(/Điểm cần in lại/), "Màu logo nhạt hơn mẫu duyệt");
    await user.click(screen.getByRole("button", { name: "Gửi yêu cầu in lại" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[1]).toEqual({
      action: "REQUEST_REPRINT",
      note: "Màu logo nhạt hơn mẫu duyệt",
    });
  });

  it("a CLOSED card whose payload still says WAITING waits for nobody and has no answers", () => {
    renderMessage(
      cardMessageJson("SAMPLE_APPROVAL", samplePayload({ status: "WAITING" }), {
        state: "CLOSED",
      }),
    );
    unfold(/Mẫu in lần 1, đã đóng/);
    expect(screen.getByText("Đã đóng")).toBeInTheDocument();
    expect(screen.queryByText("Chờ Quý khách duyệt")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Duyệt mẫu/ })).not.toBeInTheDocument();
  });

  it("folds the answered round into one line, and opens it without answers to give", () => {
    renderMessage(
      cardMessageJson("SAMPLE_APPROVAL", samplePayload({ status: "APPROVED" }), {
        state: "ACTED",
      }),
    );
    unfold(/Mẫu in lần 1, đã duyệt/);
    expect(screen.getByText("Đã duyệt")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Duyệt mẫu/ })).not.toBeInTheDocument();
  });
});

describe("image attachments (WF-02 item 52)", () => {
  it("draws the picture from the 10-minute link, while a PDF stays a named file", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { url: "https://files.example.vn/logo.png", expiresAt: "2026-11-20T04:00:00Z" },
    });
    renderMessage(
      messageJson({
        senderType: "CUSTOMER",
        attachments: [
          { id: "img-1", fileName: "logo.png", contentType: "image/png", sizeBytes: 2048 },
          { id: "pdf-1", fileName: "hop-dong.pdf", contentType: "application/pdf" },
        ],
      }),
    );
    const image = await screen.findByRole("img", { name: "logo.png" });
    expect(image).toHaveAttribute("src", "https://files.example.vn/logo.png");
    expect(screen.getByRole("button", { name: "Mở hop-dong.pdf" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0]?.[0]).toBe(
      `/chat/me/conversations/${CONVERSATION_ID}/attachments/img-1/link`,
    );
  });

  it("fetches a fresh link when the image is opened, since the first may have expired", async () => {
    const user = userEvent.setup();
    const get = vi
      .spyOn(api, "get")
      .mockResolvedValueOnce({
        data: { url: "https://files.example.vn/old.png", expiresAt: "2026-11-20T04:00:00Z" },
      })
      .mockResolvedValue({
        data: { url: "https://files.example.vn/new.png", expiresAt: "2026-11-20T05:00:00Z" },
      });
    renderMessage(
      messageJson({
        senderType: "CUSTOMER",
        attachments: [{ id: "img-1", fileName: "logo.png", contentType: "image/png" }],
      }),
    );
    await user.click(await screen.findByRole("button", { name: "Xem ảnh logo.png" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(within(dialog).getByRole("link", { name: "Tải ảnh" })).toHaveAttribute(
        "href",
        "https://files.example.vn/new.png",
      ),
    );
    expect(get).toHaveBeenCalledTimes(2);
  });
});

describe("CONTRACT card waiting for the signature", () => {
  it("shows the new customer-signed status without inviting another signature", () => {
    renderMessage(
      cardMessageJson("CONTRACT", {
        contractId: "66666666-6666-4666-8666-666666666666",
        number: "HD-1",
        orderId: ORDER_ID,
        status: "CUSTOMER_SIGNED",
      }),
    );
    expect(screen.getByText(contractStatusMeta("CUSTOMER_SIGNED").label)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ký hợp đồng" })).not.toBeInTheDocument();
  });
  it("says it waits for the customer, from their side (SF-UX-2), with no how-to note", () => {
    renderMessage(
      cardMessageJson("CONTRACT", {
        contractId: "66666666-6666-4666-8666-666666666666",
        number: "HD-20261120-900001-1",
        orderId: ORDER_ID,
        status: "SENT",
      }),
    );
    const card = screen.getByRole("region", { name: /Hợp đồng HD-20261120-900001-1/ });
    expect(within(card).getByText("Chờ Quý khách ký")).toBeInTheDocument();
    expect(within(card).queryByText(/Đã nhận tệp/)).not.toBeInTheDocument();
  });
});

describe("WF-02 FE-8: a CANCELLED contract card", () => {
  it("says 'Đã hủy' and offers no download, signing nor order link", () => {
    renderMessage(
      cardMessageJson("CONTRACT", {
        contractId: "66666666-6666-4666-8666-666666666666",
        number: "HD-20261120-900001-1",
        orderId: ORDER_ID,
        status: "CANCELLED",
      }),
    );
    unfold(/Hợp đồng HD-20261120-900001-1, đã hủy/);
    const card = screen.getByRole("region", { name: /Hợp đồng HD-20261120-900001-1/ });
    expect(within(card).getByText("Đã hủy")).toBeInTheDocument();
    expect(within(card).queryByRole("button")).not.toBeInTheDocument();
    // Owner decision 15: the order may be back in DRAFT while we redraw it, and its page a 404.
    expect(within(card).queryByRole("link")).not.toBeInTheDocument();
  });

  it("downloads the contract through its short-lived link, opening no tab (no about:blank)", async () => {
    const user = userEvent.setup();
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { url: "https://files.example.vn/HD.pdf", expiresAt: "2026-11-20T04:00:00Z" },
    });
    const open = vi.spyOn(window, "open");
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderMessage(
      cardMessageJson("CONTRACT", {
        contractId: "66666666-6666-4666-8666-666666666666",
        number: "HD-20261120-900001-1",
        orderId: ORDER_ID,
        status: "SENT",
      }),
    );
    await user.click(screen.getByRole("button", { name: /Tải hợp đồng/ }));
    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect((click.mock.contexts[0] as HTMLAnchorElement).href).toBe(
      "https://files.example.vn/HD.pdf",
    );
    expect(get.mock.calls.map(([path]) => path)).toContain(
      `/orders/me/${ORDER_ID}/contract/document`,
    );
    expect(open).not.toHaveBeenCalled();
    // No fallback link is offered: the file was saved.
    expect(screen.queryByRole("link", { name: /Mở tệp/ })).not.toBeInTheDocument();
  });

  it("keeps the download and the way to sign on a SENT contract", () => {
    renderMessage(
      cardMessageJson("CONTRACT", {
        contractId: "66666666-6666-4666-8666-666666666666",
        number: "HD-20261120-900001-1",
        orderId: ORDER_ID,
        status: "SENT",
      }),
    );
    const card = screen.getByRole("region", { name: /Hợp đồng HD-20261120-900001-1/ });
    expect(within(card).getByRole("button", { name: /Tải hợp đồng/ })).toBeEnabled();
    expect(within(card).getByRole("link", { name: "Ký hợp đồng" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}?tab=contract`,
    );
  });
});
