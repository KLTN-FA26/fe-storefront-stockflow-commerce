import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders } from "@/test/render";

import { MessageItem } from "../components/message-item";
import { chatMessageDtoSchema } from "../schemas";
import {
  CONVERSATION_ID,
  LINE_ID,
  QUOTE_ID,
  cardMessageJson,
  designRequestPayload,
  quotePayload,
} from "./fixtures";

afterEach(() => vi.restoreAllMocks());

function renderCard(json: Record<string, unknown>, canAct = true) {
  const message = chatMessageDtoSchema.parse(json);
  return renderWithProviders(
    <MessageItem conversationId={CONVERSATION_ID} message={message} canAct={canAct} />,
  );
}

describe("TC-F13-02: card buttons are the customer's only", () => {
  it("QUOTE_REQUEST shows no button even when staffActions offers CREATE_QUOTE", () => {
    renderCard(
      cardMessageJson("QUOTE_REQUEST", designRequestPayload(), {
        customerActions: [],
        staffActions: ["CREATE_QUOTE"],
      }),
    );
    const card = screen.getByRole("region", { name: /Yêu cầu báo giá/ });
    expect(within(card).queryAllByRole("button")).toHaveLength(0);
    expect(screen.queryByText(/Lập báo giá/)).not.toBeInTheDocument();
    expect(within(card).getByText("Đã duyệt")).toBeInTheDocument();
  });

  const projectRequest = (extra: Record<string, unknown>) =>
    cardMessageJson("QUOTE_REQUEST", {
      scope: "PROJECT",
      requestId: "r1",
      projectId: "p1",
      projectName: "Bộ ly mùa hè",
      lines: [{ designId: "d1", designName: "Ly A", designStatus: "APPROVED", cartons: 50 }],
      ...extra,
    });

  it("a project request Sales drew a quote from says 'Đã lập báo giá', not 'Đã đóng'", () => {
    renderCard(
      projectRequest({ status: "CLOSED", quoteId: QUOTE_ID, quoteNumber: "QT-20261203-0004" }),
    );
    const card = screen.getByRole("region", { name: /Yêu cầu báo giá cả dự án/ });
    expect(within(card).getByText("Đã lập báo giá")).toBeInTheDocument();
    expect(within(card).queryByText("Đã đóng")).not.toBeInTheDocument();
    expect(within(card).getByText(/từ yêu cầu này\./)).toBeInTheDocument();
  });

  it("a project request shows the delivery dates the customer suggested (kế hoạch 2 §C)", () => {
    renderCard(
      projectRequest({
        status: "OPEN",
        desiredDeliveryDate: "2026-12-10",
        desiredDeliveryDates: ["2026-12-10", "2026-12-31"],
      }),
    );
    expect(screen.getByText("Giao 2 đợt: 10/12/2026, 31/12/2026")).toBeInTheDocument();
  });

  it("a project request with one date shows that date", () => {
    renderCard(projectRequest({ status: "OPEN", desiredDeliveryDate: "2026-12-10" }));
    expect(screen.getByText("10/12/2026")).toBeInTheDocument();
  });

  it("a project request closed without a quote still says 'Đã đóng'", () => {
    renderCard(projectRequest({ status: "CLOSED", closeReason: "Khách huỷ dự án" }));
    expect(screen.getByText("Đã đóng")).toBeInTheDocument();
  });

  it("QUOTE_REQUEST shows a returned design with its reason", () => {
    renderCard(
      cardMessageJson(
        "QUOTE_REQUEST",
        designRequestPayload({
          designStatus: "DRAFT",
          customerSku: null,
          returnReason: "Logo bị lệch vùng in",
        }),
      ),
    );
    expect(screen.getByText("Bị trả lại")).toBeInTheDocument();
    expect(screen.getByText("Logo bị lệch vùng in")).toBeInTheDocument();
  });

  it("QUOTE shows exactly the customerActions the BE sent", () => {
    renderCard(
      cardMessageJson("QUOTE", quotePayload(), {
        customerActions: ["REQUEST_CHANGES"],
        staffActions: ["CREATE_QUOTE"],
      }),
    );
    expect(screen.getByRole("button", { name: "Yêu cầu sửa" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Chấp nhận" })).not.toBeInTheDocument();
  });

  it("QUOTE buttons are disabled once validUntil has passed, though the payload says SENT", () => {
    renderCard(
      cardMessageJson("QUOTE", quotePayload({ validUntil: "2020-01-01T00:00:00Z" }), {
        customerActions: ["ACCEPT", "REQUEST_CHANGES"],
      }),
    );
    expect(screen.getByRole("button", { name: "Chấp nhận" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Yêu cầu sửa" })).toBeDisabled();
    expect(screen.getByText("Hết hiệu lực")).toBeInTheDocument();
  });

  it("BE-17: a QUOTE card with convertedOrderId links to the order page", () => {
    renderCard(
      cardMessageJson(
        "QUOTE",
        quotePayload({
          status: "CONVERTED",
          convertedOrderId: "0c0e0000-0000-4000-8000-000000000001",
          convertedOrderNumber: "SO-20260910-900001",
        }),
        { state: "ACTED" },
      ),
    );
    const link = screen.getByRole("link", { name: /Đã tạo đơn\s+SO-20260910-900001/ });
    expect(link).toHaveAttribute("href", "/account/orders/0c0e0000-0000-4000-8000-000000000001");
  });

  it("a supplementary QUOTE card once accepted reads 'Đã áp dụng vào đơn', not 'Đã tạo đơn'", () => {
    renderCard(
      cardMessageJson(
        "QUOTE",
        quotePayload({
          kind: "SUPPLEMENT",
          status: "CONVERTED",
          convertedOrderId: "0c0e0000-0000-4000-8000-000000000001",
          convertedOrderNumber: "SO-20260910-900001",
        }),
        { state: "ACTED" },
      ),
    );
    // The badge, and the link to the order it amended.
    expect(screen.getAllByText("Đã áp dụng vào đơn")).toHaveLength(2);
    expect(
      screen.getByRole("link", { name: /Đã áp dụng vào đơn\s+SO-20260910-900001/ }),
    ).toHaveAttribute("href", "/account/orders/0c0e0000-0000-4000-8000-000000000001");
    expect(screen.queryByText(/Đã tạo đơn/)).not.toBeInTheDocument();
  });

  it("BE-17: a QUOTE card without convertedOrderId has no order link", () => {
    renderCard(cardMessageJson("QUOTE", quotePayload(), { state: "OPEN" }));
    expect(screen.queryByRole("link", { name: /Đã tạo đơn/ })).not.toBeInTheDocument();
  });

  it("K8: a quote line reads by its name, the SKU code beneath it", () => {
    const named = quotePayload();
    renderCard(
      cardMessageJson(
        "QUOTE",
        {
          ...named,
          lines: named.lines.map((line) => ({
            ...line,
            name: "Ly giấy 12oz logo xanh",
            designName: "Ly giấy 12oz logo xanh",
            productName: "Ly giấy 12oz",
            variantName: null,
          })),
        },
        { state: "ACTED" },
      ),
    );
    const name = screen.getByText("Ly giấy 12oz logo xanh");
    expect(name).toHaveClass("font-semibold");
    expect(screen.getByText("LY-GIAY-DEMO-12OZ-XANH")).toHaveClass("font-mono");
  });

  it("K8: a quote line without a name shows its SKU code alone", () => {
    renderCard(cardMessageJson("QUOTE", quotePayload(), { state: "ACTED" }));
    expect(screen.getByText("LY-GIAY-DEMO-12OZ-XANH")).toHaveClass("font-mono", "font-semibold");
  });

  it("G2: a line the BE names by its SKU code (no design, no product) shows the code once", () => {
    const coded = quotePayload();
    renderCard(
      cardMessageJson(
        "QUOTE",
        { ...coded, lines: coded.lines.map((line) => ({ ...line, name: line.sku })) },
        { state: "ACTED" },
      ),
    );
    expect(screen.getAllByText("LY-GIAY-DEMO-12OZ-XANH")).toHaveLength(1);
    expect(screen.getByText("LY-GIAY-DEMO-12OZ-XANH")).toHaveClass("font-mono", "font-semibold");
  });

  it("a line without a SKU code still renders: its name alone, else a dash", () => {
    const base = quotePayload();
    const [line] = base.lines;
    renderCard(
      cardMessageJson(
        "QUOTE",
        {
          ...base,
          lines: [
            { ...line, sku: null, name: "Ly giấy 12oz logo xanh" },
            { ...line, id: "5a1e1100-0000-4000-8000-0000000000f2", lineNo: 2, sku: null },
          ],
        },
        { state: "ACTED" },
      ),
    );
    expect(screen.getByText("Ly giấy 12oz logo xanh")).toHaveClass("font-semibold");
    expect(screen.getByText("—")).toHaveClass("font-mono");
  });

  it("a SUPERSEDED quote card says it was replaced and offers nothing", () => {
    renderCard(cardMessageJson("QUOTE", quotePayload(), { state: "SUPERSEDED" }));
    expect(screen.getByText("Đã thay bằng bản mới")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận" })).not.toBeInTheDocument();
  });

  it("an unknown card kind shows its fallback text", () => {
    renderCard(
      cardMessageJson("PRODUCTION_PROGRESS", { step: 1 }, {}, { body: "Đơn đang sản xuất" }),
    );
    expect(screen.getByText("Đơn đang sản xuất")).toBeInTheDocument();
  });
});

/** GET /quotes/{id} for the acceptance dialog: the design and whether the SKU may still be bought. */
const quotePricingJson = () => ({
  id: QUOTE_ID,
  lines: [{ id: LINE_ID, lineNo: 1, sku: "LY-GIAY-DEMO-12OZ-XANH", unitsPerCarton: 1000 }],
});

/** SF-UX-21: accepting waits for the quote; once its read failed, the dialog says so and lets the customer accept. */
const pricingFailed = async () => {
  expect(
    await screen.findByText(/Chưa tải được chi tiết báo giá/, {}, { timeout: 4000 }),
  ).toBeInTheDocument();
};

describe("accepting a quote on its card (C10)", () => {
  // Without the quote read the dialog still works: the BE has the delivery address.
  beforeEach(() => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(503, "SERVICE_UNAVAILABLE", "offline"));
  });
  const open = () =>
    renderCard(
      cardMessageJson("QUOTE", quotePayload(), { customerActions: ["ACCEPT", "REQUEST_CHANGES"] }),
    );

  it("posts {action: ACCEPT, version}: the quote as proposed (VC-16)", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(api, "post").mockResolvedValue({
      data: cardMessageJson("QUOTE", quotePayload({ status: "ACCEPTED" }), { state: "ACTED" }),
    });
    open();
    await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
    await pricingFailed();
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]?.[0]).toMatch(
      new RegExp(`^/chat/me/conversations/${CONVERSATION_ID}/cards/[^/]+/actions$`),
    );
    expect(post.mock.calls[0]?.[1]).toEqual({ action: "ACCEPT", version: 3 });
  });

  it("shows each line's quantity, price and total read only, with nothing to type (VC-16)", async () => {
    const user = userEvent.setup();
    open();
    await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(within(dialog).getByText("60 thùng = 60.000 cái")).toBeInTheDocument();
    expect(within(dialog).getByText(/69\.000\.000/)).toBeInTheDocument();
    expect(within(dialog).getByText(/76\.140\.000/)).toBeInTheDocument();
    expect(
      within(dialog).getByText(/Số thùng do Sale chốt: bạn chấp nhận đúng số thùng trên báo giá/),
    ).toBeInTheDocument();
  });

  it("says QUOTE_ACCEPTANCE_CARTONS_FIXED in the FE's words (VC-16)", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "QUOTE_ACCEPTANCE_CARTONS_FIXED", "The quantities are set by Sales"),
    );
    open();
    await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
    await pricingFailed();
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(
        "Số lượng do Sale chốt: chấp nhận đúng báo giá đã gửi, hoặc yêu cầu Sale sửa báo giá.",
      ),
    ).toBeInTheDocument();
  });

  it("names each line by the card's name (G2), with the design's picture once the quote is read (SF#67)", async () => {
    const user = userEvent.setup();
    const pricing = quotePricingJson();
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        ...pricing,
        lines: [
          {
            ...pricing.lines[0],
            designName: "Ly giấy Lẩu Thái Siam",
            previewUrl: "https://media.example.test/preview.png",
          },
        ],
      },
    });
    const named = quotePayload();
    renderCard(
      cardMessageJson(
        "QUOTE",
        {
          ...named,
          lines: named.lines.map((line) => ({ ...line, name: "Ly giấy Lẩu Thái Siam" })),
        },
        { customerActions: ["ACCEPT", "REQUEST_CHANGES"] },
      ),
    );
    await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByRole("link", { name: /Xem ảnh thiết kế Ly giấy Lẩu Thái Siam/ }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText("Ly giấy Lẩu Thái Siam")).toHaveClass("font-semibold");
    // The SKU stays beside the name, small.
    expect(within(dialog).getByText("LY-GIAY-DEMO-12OZ-XANH")).toHaveClass("font-mono");
  });

  it("SF-UX-21: 'Chấp nhận báo giá' waits while the quote is read", async () => {
    const user = userEvent.setup();
    vi.spyOn(api, "get").mockReturnValue(new Promise(() => undefined) as never);
    open();
    await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Đang tải chi tiết báo giá…")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" })).toBeDisabled();
  });

  describe("WF-02 FE-1: a line no longer for sale", () => {
    const NOTICE = "Báo giá có sản phẩm đã ngừng bán. Bạn có thể yêu cầu Sale sửa báo giá.";
    const pricingWith = (purchasability: string | null) => {
      const json = quotePricingJson();
      return { ...json, lines: json.lines.map((line) => ({ ...line, purchasability })) };
    };

    it("disables ACCEPT and says why, while 'Yêu cầu sửa' stays", async () => {
      vi.spyOn(api, "get").mockResolvedValue({ data: pricingWith("PRODUCT_DISCONTINUED") });
      open();
      expect(await screen.findByText(NOTICE)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Chấp nhận" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Yêu cầu sửa" })).toBeEnabled();
    });

    it.each([
      ["no verdict (a legacy line)", null],
      ["a verdict this FE does not know yet (owner decision 13)", "SOMETHING_NEW"],
    ])("keeps ACCEPT for a line with %s", async (_, verdict) => {
      const get = vi.spyOn(api, "get").mockResolvedValue({ data: pricingWith(verdict) });
      open();
      await waitFor(() =>
        expect(get).toHaveBeenCalledWith(`/quotes/${QUOTE_ID}`, expect.anything()),
      );
      expect(screen.getByRole("button", { name: "Chấp nhận" })).toBeEnabled();
      expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    });

    it("on SKU_NOT_SELLABLE shows the BE message, re-reads the quote and blocks accepting", async () => {
      const user = userEvent.setup();
      let verdict = "PURCHASABLE";
      vi.spyOn(api, "get").mockImplementation(async () => ({ data: pricingWith(verdict) }));
      const message =
        "Dòng 1 (LY-GIAY-DEMO-12OZ-XANH) đã ngừng bán nên chưa chấp nhận được báo giá. Hãy yêu cầu Sale sửa báo giá.";
      vi.spyOn(api, "post").mockImplementation(async () => {
        verdict = "PRODUCT_INACTIVE";
        throw new ApiError(409, "SKU_NOT_SELLABLE", message);
      });
      open();
      await user.click(screen.getByRole("button", { name: "Chấp nhận" }));
      const dialog = await screen.findByRole("dialog");
      await waitFor(() =>
        expect(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" })).toBeEnabled(),
      );
      await user.click(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" }));

      expect(await within(dialog).findByText(message)).toBeInTheDocument();
      expect(await within(dialog).findByText(NOTICE)).toBeInTheDocument();
      expect(within(dialog).getByRole("button", { name: "Chấp nhận báo giá" })).toBeDisabled();
    });
  });

  it("REQUEST_CHANGES requires a note before anything is sent", async () => {
    const user = userEvent.setup();
    const post = vi.spyOn(api, "post");
    open();
    await user.click(screen.getByRole("button", { name: "Yêu cầu sửa" }));
    await user.click(await screen.findByRole("button", { name: "Gửi yêu cầu sửa" }));
    expect(await screen.findByText("Vui lòng ghi rõ nội dung cần sửa.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });
});

describe("PAYMENT_INFO: the VietQR code (plan E1)", () => {
  const transferPayload = (overrides: Record<string, unknown> = {}) => ({
    installmentId: "77777777-7777-4777-8777-777777777777",
    contractNumber: "HD-20261120-000001-1",
    orderId: "88888888-8888-4888-8888-888888888888",
    orderNumber: "SO-20261120-000001",
    seq: 1,
    name: "Đặt cọc khi ký",
    amount: 22_842_000,
    installmentAmount: 22_842_000,
    currency: "VND",
    status: "DUE",
    transferContent: "HD20261120000001 DOT1",
    bank: {
      bankName: "DEMO BANK",
      bankBin: "970000",
      accountNumber: "0000000000",
      accountName: "DEMO STOCKFLOW CO LTD",
    },
    vietQr:
      "00020101021238530010A0000007270123000697000001090000000000208QRIBFTTA53037045408228420005802VN6304ABCD",
    ...overrides,
  });

  it("titles a fee item by its name, not by its number (WF-02 FE-7)", () => {
    renderCard(
      cardMessageJson("PAYMENT_INFO", transferPayload({ seq: 21, name: "Cancellation fee" })),
    );

    expect(screen.getByText("Phí huỷ đơn")).toBeInTheDocument();
    expect(screen.queryByText(/Đợt 21/)).not.toBeInTheDocument();
  });

  it("draws the code the BE sent above the transfer details", () => {
    renderCard(cardMessageJson("PAYMENT_INFO", transferPayload()));

    expect(screen.getByRole("img", { name: "Mã VietQR chuyển khoản" })).toBeInTheDocument();
    expect(
      screen.getByText(/tài khoản, số tiền và nội dung chuyển khoản được điền sẵn/),
    ).toBeInTheDocument();
  });

  it("SF-UX-38: the caption on the white plate has a dark colour that does not flip with the theme", () => {
    renderCard(cardMessageJson("PAYMENT_INFO", transferPayload()));
    expect(screen.getByText(/được điền sẵn/)).toHaveClass("text-ink-on-light");
  });

  it("names the contract's project the card speaks of (design §7.6), and nothing without one", () => {
    renderCard(
      cardMessageJson(
        "PAYMENT_INFO",
        transferPayload({
          projectId: "99999999-9999-4999-8999-999999999999",
          projectName: "Bộ ly mùa hè",
        }),
      ),
    );
    expect(screen.getByText("Dự án").nextElementSibling).toHaveTextContent("Bộ ly mùa hè");
  });

  it("draws no code when the BE sent none (no BIN configured)", () => {
    renderCard(cardMessageJson("PAYMENT_INFO", transferPayload({ vietQr: null })));

    expect(screen.queryByRole("img", { name: "Mã VietQR chuyển khoản" })).not.toBeInTheDocument();
  });

  it("draws no code for an installment already paid", () => {
    renderCard(cardMessageJson("PAYMENT_INFO", transferPayload({ status: "PAID", amount: 0 })));

    expect(screen.queryByRole("img", { name: "Mã VietQR chuyển khoản" })).not.toBeInTheDocument();
  });
});

it("shows the request's delivery address when the payload carries it", () => {
  renderCard(
    cardMessageJson("QUOTE_REQUEST", {
      scope: "PROJECT",
      requestId: "r1",
      projectId: "p1",
      projectName: "Bộ ly",
      deliveryAddressId: "a1",
      deliveryAddressLabel: "12 Nguyễn Huệ, Phường Sài Gòn",
      status: "OPEN",
      lines: [],
    }),
  );
  expect(screen.getByText("12 Nguyễn Huệ, Phường Sài Gòn")).toBeInTheDocument();
  expect(screen.getByText("Địa chỉ giao hàng")).toBeInTheDocument();
});
it("shows a withdrawn quote's Sales note and no accept action", () => {
  renderCard(
    cardMessageJson(
      "QUOTE",
      {
        quoteId: QUOTE_ID,
        number: "QT-001",
        status: "CHANGES_REQUESTED",
        revising: true,
        revisionCause: "SALES_WITHDRAWN",
        revisionNote: "Đổi lịch giao.",
        projectName: "Bộ ly",
        version: 3,
        lines: [],
      },
      { customerActions: ["ACCEPT", "REQUEST_CHANGES"] },
    ),
  );
  expect(screen.getByText("Sale đang sửa báo giá")).toBeInTheDocument();
  expect(screen.getByText("Đổi lịch giao.")).toBeInTheDocument();
  expect(screen.getByText("Dự án: Bộ ly")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Chấp nhận" })).not.toBeInTheDocument();
});
