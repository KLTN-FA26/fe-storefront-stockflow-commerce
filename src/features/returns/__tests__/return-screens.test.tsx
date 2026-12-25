import { webcrypto } from "node:crypto";

import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AxiosResponse } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { storageClient } from "@/lib/api/storage-client";
import { ApiError } from "@/lib/api/error";
import { beReturn, ORDER_ID, ORDER_LINE_ID, RETURN_ID } from "@/lib/returns/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { ReturnDetailScreen } from "../components/return-detail-screen";
import { ReturnNotFound } from "../components/return-states";
import { ReturnsScreen } from "../components/returns-screen";

// Next's notFound() throws to the nearest not-found.tsx; here it only records the call.
const notFound = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  usePathname: () => "/account/returns",
}));

/** The order the return is about: its lines carry the name, the picture and the carton a return does not know. */
const order = {
  orderId: ORDER_ID,
  lines: [
    {
      lineId: ORDER_LINE_ID,
      designName: "Ly sứ quán Gió",
      previewUrl: "/print/product-cup-kraft.webp",
      unitsPerCarton: 2,
    },
  ],
};

/** Answers each address on its own; an address without an answer is a 404. */
const serve = (answers: Record<string, unknown>) =>
  vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url in answers) return { data: answers[url] };
    throw new ApiError(404, "NOT_FOUND", url);
  });
const detailOf = (request: unknown) =>
  serve({ [`/returns/me/${RETURN_ID}`]: request, [`/orders/me/${ORDER_ID}`]: order });

/** jsdom has none; here every row is near the window at once. */
class SeenAtOnce {
  constructor(private readonly notify: IntersectionObserverCallback) {}
  observe(target: Element) {
    this.notify(
      [{ isIntersecting: true, target } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
  disconnect() {}
  unobserve() {}
}

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 10,
  totalElements: items.length,
  totalPages: items.length > 0 ? 1 : 0,
  hasNext: false,
  hasPrevious: false,
});

const row = (over: Record<string, unknown> = {}) => {
  const r = beReturn(over);
  return {
    id: r.id,
    rmaNumber: r.rmaNumber,
    orderId: r.orderId,
    orderNumber: r.orderNumber,
    customerId: "c0ffee00-0000-4000-8000-000000000001",
    status: r.status,
    reasonCode: r.reasonCode,
    requestedResolution: "REFUND",
    channel: "PORTAL",
    requestedAt: r.requestedAt,
    returnDeadline: r.returnDeadline,
    settlementAmount: null,
    refundedAmount: null,
    offsetAmount: null,
    currency: "VND",
    vatAdjustmentRequired: false,
    closedAt: null,
    version: 1,
  };
};

beforeEach(() => {
  signIn();
  vi.stubGlobal("IntersectionObserver", SeenAtOnce);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  notFound.mockClear();
  signOut();
});

describe("ReturnsScreen", () => {
  it("tells each return by its goods, and leads to it", async () => {
    serve({
      "/returns/me": page([row()]),
      [`/returns/me/${RETURN_ID}`]: beReturn(),
      [`/orders/me/${ORDER_ID}`]: order,
    });
    renderWithProviders(<ReturnsScreen />);
    const item = await screen.findByRole("article");
    expect(await within(item).findByText("Ly sứ quán Gió")).toBeInTheDocument();
    expect(within(item).getByRole("link", { name: /RMA-20261110-0001/ })).toHaveAttribute(
      "href",
      `/account/returns/${RETURN_ID}`,
    );
    expect(within(item).getByText("1 thùng · Hư hỏng khi vận chuyển")).toBeInTheDocument();
    expect(within(item).getByText("Chờ gửi hàng về")).toBeInTheDocument();
    expect(within(item).getByText("Hạn 25/11/2026")).toBeInTheDocument();
  });

  it("goes by the number when the goods cannot be read", async () => {
    serve({ "/returns/me": page([row()]) });
    renderWithProviders(<ReturnsScreen />);
    expect(await screen.findByText("RMA-20261110-0001")).toBeInTheDocument();
  });

  it("filters by the open statuses, from the first page", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: page([row()]) });
    renderWithProviders(<ReturnsScreen />);
    await screen.findByRole("article");
    await userEvent.click(screen.getByRole("button", { name: "Đang xử lý" }));
    expect(screen.getByRole("button", { name: "Đang xử lý" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/returns/me",
        expect.objectContaining({
          params: expect.objectContaining({
            page: 0,
            size: 10,
            status: ["REQUESTED", "AWAITING_RETURN", "RECEIVED", "SETTLEMENT_PENDING"],
          }),
        }),
      ),
    );
  });

  it("says on the cover how many wait for the customer to send goods back", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: { ...page([row()]), totalElements: 2 } });
    renderWithProviders(<ReturnsScreen />);
    expect(
      await screen.findByText("Có 2 yêu cầu đang chờ Quý khách gửi hàng về kho."),
    ).toBeInTheDocument();
  });

  it("never lists a return settled with no money as refunded (SF-01)", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: page([row({ status: "RESOLVED" })].map((r) => ({ ...r, settlementAmount: 0 }))),
    });
    renderWithProviders(<ReturnsScreen />);
    const item = await screen.findByRole("article");
    expect(within(item).getByText("Đã xử lý, không hoàn tiền")).toBeInTheDocument();
    expect(within(item).queryByText("Được hoàn tiền")).toBeNull();
  });

  it("shows what came back of a refunded one, set off and transferred together", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: page([
        { ...row({ status: "RESOLVED" }), refundedAmount: 129_000, offsetAmount: 50_000 },
      ]),
    });
    renderWithProviders(<ReturnsScreen />);
    const item = await screen.findByRole("article");
    expect(within(item).getByText(/179\.000/)).toBeInTheDocument();
    expect(within(item).getByText("Được hoàn tiền")).toBeInTheDocument();
  });

  it("says when there is no return yet, how one goes and where the rules are", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: page([]) });
    renderWithProviders(<ReturnsScreen />);
    expect(await screen.findByText("Quý khách chưa có yêu cầu trả hàng nào")).toBeInTheDocument();
    const steps = within(screen.getByRole("list", { name: "Các bước trả hàng" }));
    expect(steps.getAllByRole("heading").map((step) => step.textContent)).toEqual([
      "1. Gửi yêu cầu",
      "2. Duyệt",
      "3. Kho nhận hàng",
      "4. Hoàn tiền",
    ]);
    expect(screen.getByRole("link", { name: "Quy định trả hàng" })).toHaveAttribute(
      "href",
      "/tra-hang-khieu-nai",
    );
  });

  it("keeps the filters over an empty view, with a way back to all of them", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: page([]) });
    renderWithProviders(<ReturnsScreen />, { searchParams: "?tab=closed" });
    await userEvent.click(await screen.findByRole("button", { name: "Xem tất cả yêu cầu" }));
    expect(await screen.findByText("Quý khách chưa có yêu cầu trả hàng nào")).toBeInTheDocument();
  });
});

describe("ReturnDetailScreen (kltn-docs 17 §4.10)", () => {
  it("tells the customer to send the approved goods back by the deadline, and lets them withdraw", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beReturn() });
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: beReturn({ status: "CANCELLED" }) });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(
      await screen.findByRole("heading", { name: "Gửi hàng về kho chậm nhất 25/11/2026" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("MUG-CERAMIC-11OZ");

    await userEvent.click(screen.getByRole("button", { name: "Rút yêu cầu trả hàng" }));
    await userEvent.click(screen.getByRole("button", { name: "Rút yêu cầu" }));
    await vi.waitFor(() =>
      expect(post).toHaveBeenCalledWith(`/returns/${RETURN_ID}/cancellation`, undefined),
    );
  });

  it("offers no withdrawal once a parcel is back, and says why", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beReturn({
        receivedAt: "2026-11-15T03:00:00Z",
        lines: [{ ...beReturn().lines[0], receivedQuantity: 1 }],
      }),
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(
      await screen.findByText("Kho đã nhận một phần hàng nên không rút được yêu cầu."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rút yêu cầu trả hàng" })).toBeNull();
  });

  it("explains the BE refusal when goods arrived after the page was loaded", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beReturn() });
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "RETURN_GOODS_PARTLY_RECEIVED", "Some goods are back"),
    );
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    await userEvent.click(await screen.findByRole("button", { name: "Rút yêu cầu trả hàng" }));
    await userEvent.click(screen.getByRole("button", { name: "Rút yêu cầu" }));
    expect(await screen.findByText(/không thể rút yêu cầu nữa/)).toBeInTheDocument();
  });

  it("hides the withdrawal while the warehouse counts a parcel (receiptDraftOpen), and says why", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beReturn({ receiptDraftOpen: true }) });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(
      await screen.findByText(/Kho đang kiểm đếm một thùng hàng trả của yêu cầu này nên tạm thời/),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rút yêu cầu trả hàng" })).toBeNull();
  });

  // G4 BE-23: a parcel being counted at the dock blocks the withdrawal; the BE says so with a code.
  it("explains a withdrawal refused while the warehouse counts a parcel (RETURN_RECEIPT_DRAFT_OPEN)", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beReturn() });
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "RETURN_RECEIPT_DRAFT_OPEN", "A parcel is still being counted"),
    );
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    await userEvent.click(await screen.findByRole("button", { name: "Rút yêu cầu trả hàng" }));
    await userEvent.click(screen.getByRole("button", { name: "Rút yêu cầu" }));
    expect(await screen.findByText(/Kho đang kiểm đếm một thùng hàng trả/)).toBeInTheDocument();
    expect(screen.queryByText(/still being counted/)).toBeNull();
  });

  it("downloads the stock-in voucher once goods are received, and says why when there is none yet", async () => {
    Object.assign(URL, { createObjectURL: vi.fn(() => "blob:voucher"), revokeObjectURL: vi.fn() });
    const saved: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      saved.push(this.download);
    });
    const received = beReturn({
      status: "RECEIVED",
      receivedAt: "2026-11-15T03:00:00Z",
      lines: [{ ...beReturn().lines[0], receivedQuantity: 1 }],
    });
    let voucherReady = false;
    vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === `/returns/me/${RETURN_ID}/receipt-voucher`) {
        if (!voucherReady) throw new ApiError(404, "GOODS_RECEIPT_NOT_FOUND", "Nothing confirmed");
        return {
          data: new Blob(["%PDF"]),
          headers: {
            "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent("Phiếu nhập kho NK-20261115-0001.pdf")}`,
          },
        };
      }
      return { data: received };
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const button = await screen.findByRole("button", {
      name: "Tải phiếu nhập kho hàng trả RMA-20261110-0001",
    });
    await userEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Kho chưa xác nhận nhận hàng trả của yêu cầu này nên chưa có phiếu nhập kho.",
    );
    voucherReady = true;
    await userEvent.click(button);
    await vi.waitFor(() => expect(saved).toEqual(["Phiếu nhập kho NK-20261115-0001.pdf"]));
  });

  it("offers no voucher before anything came back", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beReturn() });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(await screen.findByRole("heading", { name: /^Gửi hàng về kho/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /phiếu nhập kho/ })).toBeNull();
  });

  it("shows why a return was refused, and offers no withdrawal once closed", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beReturn({ status: "REJECTED", rejectionReason: "Ảnh không thấy lỗi in." }),
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(await screen.findByText("Ảnh không thấy lỗi in.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Rút yêu cầu trả hàng" })).toBeNull();
  });

  it("shows the refund once it is approved", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beReturn({ status: "RESOLVED", refundedAmount: 129_000, offsetAmount: 50_000 }),
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const money = await screen.findByRole("region", { name: "Hoàn tiền" });
    expect(within(money).getByText(/129\.000/)).toBeInTheDocument();
    expect(within(money).getByText(/50\.000/)).toBeInTheDocument();
    // Approved is not paid: whether the transfer has gone out is told among the order's payments.
    expect(screen.getByRole("link", { name: "Xem khoản hoàn tiền" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/account\/orders\/[^/]+\?tab=payments$/),
    );
  });

  it("lets the customer add photos only while the return waits for review", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beReturn({ status: "REQUESTED" }) });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(await screen.findByLabelText("Thêm ảnh")).toBeInTheDocument();
  });

  // A return opened without its photos (an upload failed after it was opened): they are added here.
  it("resumes the photos of a return that has none, through a signed upload", async () => {
    vi.stubGlobal("crypto", webcrypto);
    vi.spyOn(api, "get").mockResolvedValue({
      data: beReturn({ status: "REQUESTED", evidence: [] }),
    });
    const post = vi.spyOn(api, "post").mockImplementation(async (url: string) =>
      url.endsWith("/evidence/uploads")
        ? {
            data: {
              uploadId: "a91d0000-0000-4000-8000-000000000001",
              method: "PUT",
              url: "https://store.example.test/incoming/x?X-Amz-Signature=sig",
              headers: { "Content-Type": "image/jpeg" },
            },
          }
        : { data: beReturn({ status: "REQUESTED" }) },
    );
    vi.spyOn(storageClient, "request").mockResolvedValue({ status: 200 } as AxiosResponse);
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);

    expect(await screen.findByText(/Chưa có ảnh nào/)).toBeInTheDocument();
    await userEvent.upload(
      screen.getByLabelText("Thêm ảnh"),
      new File(["x"], "loi.jpg", { type: "image/jpeg" }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Gửi 1 ảnh" }));

    await vi.waitFor(() =>
      expect(post.mock.calls.map(([url]) => url)).toEqual([
        `/returns/${RETURN_ID}/evidence/uploads`,
        `/returns/${RETURN_ID}/evidence`,
      ]),
    );
  });

  // SF-04: the BE takes claim photos while the goods are still on their way back.
  it("lets the customer add photos while the approved goods are awaited", async () => {
    vi.spyOn(api, "get").mockResolvedValue({ data: beReturn({ status: "AWAITING_RETURN" }) });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(await screen.findByLabelText("Thêm ảnh")).toBeInTheDocument();
  });

  // SF-01 / Q-4: the refusal is the answer to the customer's claim, with its fixed reason.
  it("shows a return refused by policy as handled without a refund, with its reason", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beReturn({
        status: "RESOLVED",
        outcome: "REFUSED",
        refusalReason: "CUSTOMER_DAMAGE",
        refusalNote: "Thùng bị ẩm do để ngoài trời.",
        refundedAmount: 0,
        offsetAmount: 0,
        receivedAt: "2026-11-15T03:00:00Z",
        lines: [
          { ...beReturn().lines[0], receivedQuantity: 1, refundQuantity: 0, refundAmount: 0 },
        ],
        history: [
          { status: "REQUESTED", occurredAt: "2026-11-10T03:00:00Z" },
          { status: "RESOLVED", occurredAt: "2026-11-16T03:00:00Z" },
        ],
      }),
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const status = (await screen.findByText(/Lý do: Hư hỏng do bảo quản/)).closest(
      "[role=status]",
    )!;
    expect(status).toHaveTextContent("Đã xử lý, không hoàn tiền");
    expect(status).toHaveTextContent("Lý do: Hư hỏng do bảo quản/sử dụng.");
    expect(status).toHaveTextContent("Thùng bị ẩm do để ngoài trời.");
    expect(status).toHaveTextContent(/vẫn là của Quý khách/);
    expect(screen.queryByText("Được hoàn tiền")).toBeNull();
    // No "0 ₫ / 0 ₫" money card, and the history step says the same.
    expect(screen.queryByRole("region", { name: "Hoàn tiền" })).toBeNull();
    const history = screen.getByRole("region", { name: "Lịch sử" });
    expect(within(history).getByText("Đã xử lý, không hoàn tiền")).toBeInTheDocument();
  });

  // Audit r2 returns H1: the customer's choice for goods held for them, as Sales recorded it.
  it.each([
    ["SEND_BACK", /Kho sẽ gửi trả, phí vận chuyển do Quý khách chịu/],
    ["DESTROY_ON_BEHALF", /đồng ý để chúng tôi hủy hộ/],
    ["SOMETHING_NEW", /Chúng tôi đã ghi lựa chọn của Quý khách/],
  ])("shows the recorded custody choice %s", async (custodyChoice, text) => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beReturn({
        status: "RESOLVED",
        outcome: "REFUSED",
        refusalReason: "CUSTOMER_DAMAGE",
        refundedAmount: 0,
        offsetAmount: 0,
        receivedAt: "2026-11-15T03:00:00Z",
        custodyChoice,
        lines: [
          { ...beReturn().lines[0], receivedQuantity: 1, refundQuantity: 0, refundAmount: 0 },
        ],
      }),
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const status = (await screen.findByText(/Lý do: Hư hỏng do bảo quản/)).closest(
      "[role=status]",
    )!;
    expect(status).toHaveTextContent(text);
    expect(status).not.toHaveTextContent(/Chúng tôi sẽ liên hệ/);
  });

  it("reads a return closed at 0 by an older BE (no outcome) as not refunded", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: beReturn({ status: "RESOLVED", refundedAmount: 0, offsetAmount: 0 }),
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const status = (await screen.findByText(/Không có khoản nào phải hoàn/)).closest(
      "[role=status]",
    )!;
    expect(status).toHaveTextContent("Đã xử lý, không hoàn tiền");
    expect(screen.queryByText("Được hoàn tiền")).toBeNull();
    expect(screen.queryByRole("region", { name: "Hoàn tiền" })).toBeNull();
  });

  it("is not found for a bad id, without asking the BE", () => {
    const get = vi.spyOn(api, "get");
    renderWithProviders(<ReturnDetailScreen returnId="not-an-id" />);
    expect(notFound).toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it("is not found for another customer's return (BE 404)", async () => {
    vi.spyOn(api, "get").mockRejectedValue(
      new ApiError(404, "RETURN_REQUEST_NOT_FOUND", "No return request"),
    );
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    await vi.waitFor(() => expect(notFound).toHaveBeenCalled());
  });
});

it("leads back to the list from a return that is not there", () => {
  renderWithProviders(<ReturnNotFound />);
  expect(
    screen.getByRole("heading", { name: "Không tìm thấy yêu cầu trả hàng", level: 1 }),
  ).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Xem các yêu cầu trả hàng" })).toHaveAttribute(
    "href",
    "/account/returns",
  );
});

describe("the goods and their way back", () => {
  it("names the goods as their order does, in cartons, and shows their design", async () => {
    detailOf(beReturn());
    const { container } = renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent("Ly sứ quán Gió");
    const slip = screen.getByRole("region", { name: "Phiếu trả hàng" });
    expect(within(slip).getByText("1 thùng (2 cái)")).toBeInTheDocument();
    // One of the two pieces was approved: no whole carton, so it is counted by the piece.
    expect(within(slip).getByText("Được duyệt 1 cái")).toBeInTheDocument();
    expect(container.querySelector('img[src*="product-cup-kraft"]')).not.toBeNull();
    expect(screen.getByRole("link", { name: "Đơn SO-20261002-000436" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
  });

  it("writes the label every carton has to carry, and copies it", async () => {
    const user = userEvent.setup();
    const copied = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    detailOf(
      beReturn({
        returnWarehouseName: "Kho Bình Dương",
        returnWarehouseAddress: "12 Đại lộ Bình Dương",
      }),
    );
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const label = await screen.findByRole("group", { name: "Nhãn dán lên từng thùng" });
    expect(label).toHaveTextContent("Kho Bình Dương");
    expect(label).toHaveTextContent("12 Đại lộ Bình Dương");
    expect(label).toHaveTextContent("RMA-20261110-0001");
    await user.click(screen.getByRole("button", { name: "Sao chép nội dung nhãn" }));
    expect(copied).toHaveBeenCalledWith(
      "Gửi đến: Kho Bình Dương, 12 Đại lộ Bình Dương\nSố yêu cầu: RMA-20261110-0001",
    );
  });

  it("puts the number alone on the label while no warehouse is named", async () => {
    detailOf(beReturn());
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const label = await screen.findByRole("group", { name: "Nhãn dán lên từng thùng" });
    expect(label).toHaveTextContent("Số yêu cầuRMA-20261110-0001");
    expect(label).not.toHaveTextContent("Gửi đến");
  });

  it("opens a photo of the claim through a fresh link", async () => {
    const link = `/returns/${RETURN_ID}/evidence/e71d0000-0000-4000-8000-000000000001/download-url`;
    const get = serve({
      [`/returns/me/${RETURN_ID}`]: beReturn({ status: "RECEIVED" }),
      [`/orders/me/${ORDER_ID}`]: order,
      [link]: { url: "https://store.example.test/claim/1.jpg" },
    });
    renderWithProviders(<ReturnDetailScreen returnId={RETURN_ID} />);
    const tile = await screen.findByRole("button", { name: "Xem ảnh 1" });
    expect(get.mock.calls.map(([url]) => url)).not.toContain(link);
    await userEvent.click(tile);
    const gallery = await screen.findByRole("dialog", { name: "Ảnh của yêu cầu trả hàng" });
    expect(await within(gallery).findByRole("img", { name: "Ảnh 1" })).toHaveAttribute(
      "src",
      "https://store.example.test/claim/1.jpg",
    );
  });
});

it("accepts missing and null warehouse metadata", async () => {
  const { customerReturnDtoSchema } = await import("@/lib/returns/schemas");
  expect(customerReturnDtoSchema.safeParse(beReturn()).success).toBe(true);
  expect(
    customerReturnDtoSchema.parse(
      beReturn({ returnWarehouseName: null, returnWarehouseAddress: null }),
    ),
  ).toMatchObject({ returnWarehouseName: null, returnWarehouseAddress: null });
});
