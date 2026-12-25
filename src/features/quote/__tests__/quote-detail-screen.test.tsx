import { screen, waitFor, within } from "@testing-library/react";
import { AxiosError } from "axios";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/shared/Toast";
import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { PERM } from "@/lib/auth/permission-codes";
import { QUOTE_REVISING_STATUS } from "@/lib/domain/status-map";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { QuoteDetailScreen } from "../components/quote-detail-screen";
import { beAddressedQuote, beSentQuote, beTwoLineQuote, quoteId } from "./fixtures";

const notFound = vi.fn();
vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

let permissions: string[];

const goodsList = () => screen.findByRole("list", { name: "Các mặt hàng" });

function backend(quote: Record<string, unknown> | (() => Record<string, unknown>)) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    }
    if (url === `/quotes/${quoteId}`)
      return { data: typeof quote === "function" ? quote() : quote };
    throw new ApiError(404, "NOT_FOUND", `No fake route for ${url}`);
  });
}

/** The answer bar's "Yêu cầu sửa", after the hint's of the same name on a SENT quote. */
const changeRequestButton = async () =>
  (await screen.findAllByRole("button", { name: "Yêu cầu sửa" })).at(-1)!;

beforeEach(() => {
  signIn();
  permissions = [PERM.quotesRead, PERM.quotesApprove];
});
afterEach(() => {
  vi.restoreAllMocks();
  notFound.mockReset();
  signOut();
});

describe("QuoteDetailScreen — what the customer decides on (SF-UX-16..20)", () => {
  it("shows each line's quantity read only: the customer does not choose cartons (VC-16)", async () => {
    backend(beTwoLineQuote);
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const [cup, lid] = within(await goodsList()).getAllByRole("listitem");
    expect(cup).toHaveTextContent(/Số lượng 60 thùng 60\.000 cái/);
    expect(lid).toHaveTextContent(/Số lượng 30 thùng 60\.000 cái/);
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(
      screen.getByText(/Số thùng đã chốt: Quý khách chấp nhận đúng số thùng trên báo giá/),
    ).toBeInTheDocument();
  });

  it("gives the BE's total with tax and says nothing is paid when accepting", async () => {
    backend(beSentQuote);
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    const slip = within(await screen.findByRole("region", { name: "Tổng báo giá" }));
    expect(slip.getByText("Tổng có thuế GTGT").nextElementSibling).toHaveTextContent(
      /76\.140\.000/,
    );
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Tổng có thuế GTGT").nextElementSibling).toHaveTextContent(
      /76\.140\.000/,
    );
    expect(dialog).toHaveTextContent(/Quý khách chưa phải thanh toán ở bước này/);
  });

  it("opens the change request from the hint's 'Yêu cầu sửa', beside one action button", async () => {
    backend(beSentQuote);
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const hint = (await screen.findByText(/Muốn đổi số lượng, hãy bấm/)).closest("p")!;
    // The hint's words and the bar's button: one control each, the same dialog.
    expect(screen.getAllByRole("button", { name: "Yêu cầu sửa" })).toHaveLength(2);
    await user.click(within(hint).getByRole("button", { name: "Yêu cầu sửa" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText(/Nội dung cần sửa/)).toBeInTheDocument();
  });

  it("breaks the money down as the BE gave it: goods, each fee by name, VAT, total (14 BR-09)", async () => {
    backend({
      ...beSentQuote,
      fees: [
        ...beSentQuote.fees,
        {
          id: "5a1e2200-0000-4000-8000-000000000002",
          kind: "SHIPPING_FEE",
          amount: 2000000,
          taxClass: "STANDARD",
          taxRate: 8,
          tax: 160000,
        },
      ],
      proposed: { subtotal: 69000000, fees: 3500000, tax: 5800000, total: 78300000 },
    });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const slip = within(await screen.findByRole("region", { name: "Tổng báo giá" }));
    expect(slip.getByText("Tiền hàng").nextElementSibling).toHaveTextContent(/69\.000\.000/);
    expect(slip.getByText("Phí khuôn / bản in").nextElementSibling).toHaveTextContent(
      /1\.500\.000/,
    );
    expect(slip.getByText("Phí vận chuyển").nextElementSibling).toHaveTextContent(/2\.000\.000/);
    expect(slip.getByText("Thuế GTGT").nextElementSibling).toHaveTextContent(/5\.800\.000/);
    expect(slip.getByText("Tổng có thuế GTGT").nextElementSibling).toHaveTextContent(
      /78\.300\.000/,
    );
  });

  it("puts the validity and the days left on the cover of a SENT quote", async () => {
    backend({ ...beSentQuote, validUntil: "2099-12-04T02:00:00Z" });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    expect(await screen.findByText(/^Hiệu lực đến 04\/12\/2099 09:00/)).toBeInTheDocument();
  });

  it("shows the design's name, a thumbnail opening its preview, and pieces per carton", async () => {
    const [line] = beSentQuote.lines;
    backend({
      ...beSentQuote,
      lines: [
        { ...line, designName: "Ly cà phê Nhà Mình", previewUrl: "https://media.test/p.png" },
      ],
    });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    // The line, and its plate fee named by the same design (K8).
    const goods = within(await screen.findByRole("region", { name: "Sản phẩm" }));
    expect(goods.getAllByText("Ly cà phê Nhà Mình")).toHaveLength(2);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Ly cà phê Nhà Mình");
    expect(screen.getByText(/1\.000 cái\/thùng/)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Xem ảnh thiết kế Ly cà phê Nhà Mình (mở tab mới)" }),
    ).toHaveAttribute("href", "https://media.test/p.png");
  });
});

describe("QuoteDetailScreen — accepting (TC-F03-01)", () => {
  it("shows the lines with pieces and the carton price, one price per line (no tier list)", async () => {
    backend(beSentQuote);
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    const line = within(await goodsList()).getByRole("listitem");
    expect(line).toHaveTextContent(/LY-GIAY-DEMO-12OZ-XANH/);
    expect(line).toHaveTextContent(/60 thùng 60\.000 cái/);
    expect(line).toHaveTextContent(/1\.150\s₫\/cái 1\.150\.000\s₫\/thùng/);
    expect(within(line).queryByText("Số thùng tối thiểu")).toBeNull();
    expect(within(line).queryByText(/Từ 50 thùng/)).toBeNull();
    expect(within(line).getByText(/69\.000\.000/)).toBeInTheDocument();
  });

  it("sends { version } after confirming: the quote as proposed, no lines", async () => {
    let current: Record<string, unknown> = beSentQuote;
    backend(() => current);
    const post = vi.spyOn(api, "post").mockImplementation(async () => {
      current = { ...beSentQuote, status: "ACCEPTED", version: 4 };
      return { data: current };
    });
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await user.click(await screen.findByRole("button", { name: "Chấp nhận báo giá" }));
    await user.click(await screen.findByRole("button", { name: "Chấp nhận" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`/quotes/${quoteId}/acceptance`, { version: 3 }),
    );
    expect(await screen.findByText("Đã chấp nhận")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
  });

  it("says QUOTE_ACCEPTANCE_CARTONS_FIXED in the FE's words (VC-16)", async () => {
    backend(beSentQuote);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "QUOTE_ACCEPTANCE_CARTONS_FIXED", "The quantities are set by Sales"),
    );
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await user.click(await screen.findByRole("button", { name: "Chấp nhận báo giá" }));
    await user.click(await screen.findByRole("button", { name: "Chấp nhận" }));

    expect(
      await screen.findByText(
        "Số lượng ghi trên báo giá là số đã chốt: Quý khách chấp nhận đúng báo giá đã gửi, hoặc yêu cầu sửa báo giá.",
      ),
    ).toBeInTheDocument();
  });

  it("on OPTIMISTIC_LOCK re-reads the quote and never sends the answer again", async () => {
    const get = backend(beSentQuote);
    const post = vi
      .spyOn(api, "post")
      .mockRejectedValue(
        new ApiError(
          409,
          "OPTIMISTIC_LOCK",
          "Báo giá QT-20261120-9001 vừa được người khác thay đổi.",
        ),
      );
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <ToastProvider />
        <QuoteDetailScreen quoteId={quoteId} />
      </>,
    );

    await screen.findByRole("button", { name: "Chấp nhận báo giá" });
    const reads = () => get.mock.calls.filter(([url]) => url === `/quotes/${quoteId}`).length;
    const before = reads();
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    await user.click(await screen.findByRole("button", { name: "Chấp nhận" }));

    // Said once, in the toast: the form repeats nothing (C8).
    expect(await screen.findByText(/Dữ liệu vừa thay đổi, đã tải lại/)).toBeInTheDocument();
    expect(screen.getAllByText(/Dữ liệu vừa thay đổi/)).toHaveLength(1);
    await waitFor(() => expect(reads()).toBeGreaterThan(before));
    expect(post).toHaveBeenCalledTimes(1);
  });
});

describe("QuoteDetailScreen — the answers always in reach (UX round 3, K7, K9)", () => {
  it("keeps the total and both answers on one bar, opening the confirmation", async () => {
    backend(beSentQuote);
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const bar = await screen.findByRole("region", { name: "Trả lời báo giá" });
    expect(within(bar).getByText(/76\.140\.000/)).toBeInTheDocument();
    expect(within(bar).getByRole("button", { name: "Yêu cầu sửa" })).toBeEnabled();
    await user.click(within(bar).getByRole("button", { name: "Chấp nhận báo giá" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(/Chấp nhận báo giá/);
  });

  it("has no answer bar once the quote cannot be answered", async () => {
    backend({ ...beSentQuote, status: "EXPIRED" });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    expect(await screen.findByText("Hết hiệu lực")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Trả lời báo giá" })).not.toBeInTheDocument();
  });

  it("leads a line and its plate fee with the product name, the SKU code below (K8)", async () => {
    const [cup] = beSentQuote.lines;
    backend({
      ...beSentQuote,
      lines: [{ ...cup, productName: "Ly giấy 12oz", variantName: "Xanh" }],
    });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const lines = within(await screen.findByRole("region", { name: "Sản phẩm" }));
    expect(lines.getAllByText("Ly giấy 12oz (Xanh)")).toHaveLength(2);
    expect(lines.getAllByText(/LY-GIAY-DEMO-12OZ-XANH/).length).toBeGreaterThan(0);
  });

  it("says the price already includes delivery to the address, with no word of a shipping fee", async () => {
    backend({ ...beAddressedQuote, fees: [] });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const address = await screen.findByRole("region", { name: "Giao hàng" });
    expect(address).toHaveTextContent("Giá đã gồm giao tới địa chỉ này.");
    expect(address).not.toHaveTextContent(/vận chuyển/);
  });
});

describe("QuoteDetailScreen — read only (TC-F03-03)", () => {
  it("offers no answer on an EXPIRED quote", async () => {
    backend({ ...beSentQuote, status: "EXPIRED" });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    expect(await screen.findByText("Hết hiệu lực")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Yêu cầu sửa" })).not.toBeInTheDocument();
  });

  it("offers no answer on a SENT quote whose validity has passed", async () => {
    backend({ ...beSentQuote, validUntil: "2020-01-01T00:00:00Z" });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    expect(await screen.findByText("Hết hiệu lực")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
  });

  it("hides the answers when the BE answers QUOTE_EXPIRED", async () => {
    backend(beSentQuote);
    vi.spyOn(api, "post").mockRejectedValue(
      new ApiError(409, "QUOTE_EXPIRED", "Báo giá QT-20261120-9001 đã hết hiệu lực."),
    );
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await screen.findByRole("button", { name: "Chấp nhận báo giá" });
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    await user.click(await screen.findByRole("button", { name: "Chấp nhận" }));

    expect(await screen.findByText("Báo giá đã hết hiệu lực")).toBeInTheDocument();
    expect(screen.getByText("Hết hiệu lực")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
  });

  it("offers nothing to an account without sales-quotes:APPROVE", async () => {
    permissions = [PERM.quotesRead];
    backend(beSentQuote);
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await goodsList();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument(),
    );
  });

  it("leads to the order made from it, lays that order's papers out, and to the chat about the quote", async () => {
    const orderId = "0c0e0000-0000-4000-8000-000000000001";
    backend({
      ...beSentQuote,
      status: "CONVERTED",
      convertedOrder: {
        orderId,
        orderNumber: "SO-20260910-900001",
        status: "PENDING_CONTRACT",
        total: 76140000,
      },
    });
    renderWithProviders(
      <QuoteDetailScreen quoteId={quoteId} orderPapers={(id) => <p>Hồ sơ của {id}</p>} />,
    );

    expect(await screen.findByRole("link", { name: "Mở đơn SO-20260910-900001" })).toHaveAttribute(
      "href",
      `/account/orders/${orderId}`,
    );
    expect(screen.getByText(`Hồ sơ của ${orderId}`)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: `Nhắn về báo giá ${beSentQuote.quoteNumber}` }),
    ).toHaveAttribute("href", `/chat/new?kind=QUOTE&id=${quoteId}`);
  });

  it("lays out the papers still to come while it is open, and none once it has run out", async () => {
    backend(beSentQuote);
    const { unmount } = renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const papers = within(await screen.findByRole("list", { name: "Hồ sơ của đơn" }));
    expect(papers.getAllByRole("listitem")).toHaveLength(6);
    expect(papers.getByRole("listitem", { current: "step" })).toHaveTextContent(
      beSentQuote.quoteNumber,
    );
    expect(papers.queryByRole("link")).not.toBeInTheDocument();
    unmount();

    vi.restoreAllMocks();
    backend({ ...beSentQuote, status: "EXPIRED" });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    await screen.findByText("Hết hiệu lực");
    expect(screen.queryByRole("list", { name: "Hồ sơ của đơn" })).not.toBeInTheDocument();
  });

  it("leaves out the fee line of a quote without fees (sf-05)", async () => {
    backend({
      ...beSentQuote,
      fees: [],
      proposed: { subtotal: 69000000, fees: 0, tax: 5520000, total: 74520000 },
    });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    const totals = await screen.findByRole("region", { name: "Tổng báo giá" });
    expect(within(totals).getByText("Tiền hàng")).toBeInTheDocument();
    expect(within(totals).queryByText("Phí")).not.toBeInTheDocument();
  });

  it("renders not-found for a quote the BE hides (404)", async () => {
    vi.spyOn(api, "get").mockRejectedValue(new ApiError(404, "NOT_FOUND", "Không tìm thấy"));
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    await waitFor(() => expect(notFound).toHaveBeenCalled());
  });
});

describe("QuoteDetailScreen — a line that can no longer be bought (WF-02 FE-1)", () => {
  const NOTICE = "Báo giá có sản phẩm đã ngừng bán. Quý khách có thể yêu cầu sửa báo giá.";
  const withVerdict = (purchasability: string | null) => ({
    ...beSentQuote,
    lines: beSentQuote.lines.map((line) => ({ ...line, purchasability })),
  });

  it("blocks accepting, tags the line and keeps 'Yêu cầu sửa' open", async () => {
    backend(withVerdict("PRODUCT_DISCONTINUED"));
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...beSentQuote, status: "CHANGES_REQUESTED", version: 4 } });
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    expect(screen.getByText("Đã ngừng bán")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Yêu cầu sửa" }));
    const dialog = await screen.findByRole("dialog");
    await user.type(within(dialog).getByLabelText(/Nội dung cần sửa/), "Đổi sang mã khác");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu sửa" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`/quotes/${quoteId}/change-request`, {
        version: 3,
        feedback: "Đổi sang mã khác",
      }),
    );
  });

  it.each([
    ["carries no verdict", null],
    ["carries a verdict this FE does not know yet (owner decision 13)", "SOMETHING_NEW"],
  ])("accepts as before when every line %s", async (_, verdict) => {
    backend(withVerdict(verdict));
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    expect(await screen.findByRole("button", { name: "Chấp nhận báo giá" })).toBeEnabled();
    expect(screen.queryByText(NOTICE)).not.toBeInTheDocument();
    expect(screen.queryByText("Đã ngừng bán")).not.toBeInTheDocument();
  });

  it("explains without a button to an account that may not answer", async () => {
    permissions = [PERM.quotesRead];
    backend(withVerdict("PRODUCT_INACTIVE"));
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Yêu cầu sửa" })).not.toBeInTheDocument(),
    );
  });

  it("shows the BE's SKU_NOT_SELLABLE message once the re-read quote blocks accepting", async () => {
    let current: Record<string, unknown> = beSentQuote;
    backend(() => current);
    const message =
      "Dòng 1 (LY-GIAY-DEMO-12OZ-XANH) đã ngừng bán nên chưa chấp nhận được báo giá. Hãy yêu cầu Sale sửa báo giá.";
    vi.spyOn(api, "post").mockImplementation(async () => {
      current = withVerdict("PRODUCT_DISCONTINUED");
      throw new ApiError(409, "SKU_NOT_SELLABLE", message);
    });
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await user.click(await screen.findByRole("button", { name: "Chấp nhận báo giá" }));
    await user.click(await screen.findByRole("button", { name: "Chấp nhận" }));

    expect(await screen.findByText(NOTICE)).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
  });
});

describe("QuoteDetailScreen — asking for changes", () => {
  it("requires the feedback, then sends { version, feedback }", async () => {
    backend(beSentQuote);
    const post = vi
      .spyOn(api, "post")
      .mockResolvedValue({ data: { ...beSentQuote, status: "CHANGES_REQUESTED", version: 4 } });
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await user.click(await changeRequestButton());
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu sửa" }));
    expect(
      await within(dialog).findByText("Hãy ghi rõ điều cần sửa trong báo giá."),
    ).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await user.type(within(dialog).getByLabelText(/Nội dung cần sửa/), "Giảm giá bậc 50 thùng");
    await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu sửa" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(`/quotes/${quoteId}/change-request`, {
        version: 3,
        feedback: "Giảm giá bậc 50 thùng",
      }),
    );
  });

  it.each([
    ["INVALID_QUOTE_TRANSITION", 409, "Báo giá đang được Sale sửa: chưa thể trả lời.", 1],
    ["VALIDATION_FAILED", 400, "Nội dung yêu cầu sửa quá dài.", 2],
  ])(
    "a %s refusal: said once when the toast says it, inline otherwise",
    async (code, status, text, times) => {
      backend(beSentQuote);
      vi.spyOn(api, "post").mockRejectedValue(new ApiError(status, code, text));
      const user = userEvent.setup();
      renderWithProviders(
        <>
          <ToastProvider />
          <QuoteDetailScreen quoteId={quoteId} />
        </>,
      );
      await user.click(await changeRequestButton());
      const dialog = await screen.findByRole("dialog");
      await user.type(within(dialog).getByLabelText(/Nội dung cần sửa/), "Giảm giá");
      await user.click(within(dialog).getByRole("button", { name: "Gửi yêu cầu sửa" }));
      if (times === 1) {
        expect(await screen.findByText(text)).toBeInTheDocument();
        expect(screen.getAllByText(text)).toHaveLength(1);
        expect(within(dialog).queryByText(text)).not.toBeInTheDocument();
      } else {
        // Not a toasted code: the dialog says it itself.
        expect(await within(dialog).findByText(text)).toBeInTheDocument();
      }
    },
  );
});

const revising = {
  ...beSentQuote,
  status: "CHANGES_REQUESTED",
  validUntil: "2020-01-01T00:00:00Z",
  customerFeedback: "Xin thêm mốc giá",
  history: [
    { revision: 1, toStatus: "DRAFT", changedAt: "2099-11-19T02:00:00Z" },
    { revision: 1, fromStatus: "DRAFT", toStatus: "SENT", changedAt: "2099-11-20T02:00:00Z" },
    {
      revision: 1,
      fromStatus: "SENT",
      toStatus: "CHANGES_REQUESTED",
      changedAt: "2099-11-21T02:00:00Z",
    },
    {
      revision: 2,
      fromStatus: "CHANGES_REQUESTED",
      toStatus: "DRAFT",
      changedAt: "2099-11-22T02:00:00Z",
    },
  ],
};

describe("QuoteDetailScreen — a quote Sale is revising (PR #388)", () => {
  it("báo giá đang sửa không hiện Hiệu lực đến và không có nút", async () => {
    backend(revising);
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    expect(
      await screen.findByText("Quý khách đã yêu cầu sửa. Chúng tôi sẽ gửi bản mới."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Hiệu lực đến")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Yêu cầu sửa" })).not.toBeInTheDocument();
  });

  it("hides the Nháp rows of the history", async () => {
    backend(revising);
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    const history = await screen.findByRole("region", { name: "Lịch sử báo giá" });
    await userEvent
      .setup()
      .click(within(history).getByRole("button", { name: "Lịch sử báo giá", expanded: false }));
    expect(within(history).queryByText(/^Nháp/)).not.toBeInTheDocument();
    expect(within(history).getAllByRole("listitem")).toHaveLength(2);
  });

  it("hiện câu beingRevised của BE sau khi form biến mất", async () => {
    let current: Record<string, unknown> = beSentQuote;
    backend(() => current);
    const beingRevised = "Báo giá QT-20261120-9001 đang được Sale sửa: chưa thể trả lời.";
    vi.spyOn(api, "post").mockImplementation(async () => {
      current = revising;
      throw new ApiError(409, "INVALID_QUOTE_TRANSITION", beingRevised);
    });
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <ToastProvider />
        <QuoteDetailScreen quoteId={quoteId} />
      </>,
    );

    await screen.findByRole("button", { name: "Chấp nhận báo giá" });
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    await user.click(await screen.findByRole("button", { name: "Chấp nhận" }));

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument(),
    );
    expect(await screen.findByText(beingRevised)).toBeInTheDocument();
  });

  it("INVALID_QUOTE_TRANSITION is said once (the toast), not again inside the form", async () => {
    backend(beSentQuote);
    const refusal = "Báo giá QT-20261120-9001 đã thay đổi: chưa thể trả lời.";
    vi.spyOn(api, "post").mockRejectedValue(new ApiError(409, "INVALID_QUOTE_TRANSITION", refusal));
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <ToastProvider />
        <QuoteDetailScreen quoteId={quoteId} />
      </>,
    );

    await screen.findByRole("button", { name: "Chấp nhận báo giá" });
    await user.click(screen.getByRole("button", { name: "Chấp nhận báo giá" }));
    await user.click(await screen.findByRole("button", { name: "Chấp nhận" }));

    expect(await screen.findByText(refusal)).toBeInTheDocument();
    expect(screen.getAllByText(refusal)).toHaveLength(1);
    expect(screen.queryByText("Chưa chấp nhận được báo giá.")).not.toBeInTheDocument();
  });

  it("CONVERTED without an order yet says the contract is being drawn up", async () => {
    backend({ ...beSentQuote, status: "CONVERTED" });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    expect(
      await screen.findByText(
        "Chúng tôi đang lập hợp đồng. Quý khách sẽ nhận hợp đồng để ký ở trang đơn hàng và trong chat.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Mở đơn/ })).not.toBeInTheDocument();
  });
});

describe("QuoteDetailScreen — the PDF", () => {
  let pdfAccept = "";
  const originalAdapter = api.defaults.adapter;
  afterEach(() => {
    if (originalAdapter) api.defaults.adapter = originalAdapter;
    pdfAccept = "";
  });

  const pdfFailure = (status: number, errorCode: string, message: string) => {
    vi.spyOn(window, "open").mockReturnValue({ close: vi.fn() } as unknown as Window);
    api.defaults.adapter = async (config) => {
      const ok = (data: unknown) => ({ data, status: 200, statusText: "OK", headers: {}, config });
      if (config.url === "/identity/me/permissions") {
        return ok({ roles: ["CUSTOMER"], permissions, dataScope: "OWN" });
      }
      if (config.url === `/quotes/${quoteId}`) return ok(beSentQuote);
      pdfAccept = String(config.headers.get("Accept"));
      throw new AxiosError("failed", undefined, config, undefined, {
        data: new Blob([JSON.stringify({ success: false, errorCode, message })], {
          type: "application/json",
        }),
        status,
        statusText: "",
        headers: {},
        config,
      });
    };
  };

  it("PDF lỗi 503 JSON → hiện câu BE", async () => {
    pdfFailure(503, "SELLER_PROFILE_UNAVAILABLE", "Seller profile is not configured");
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await user.click(await screen.findByRole("button", { name: /Tải PDF báo giá/ }));
    expect(
      await screen.findByText("Chưa tạo được tệp PDF lúc này. Vui lòng thử lại sau."),
    ).toBeInTheDocument();
    expect(pdfAccept).toBe("application/pdf, application/json");
  });

  it("PDF lỗi 404 NOT_FOUND hiện câu không tìm thấy", async () => {
    pdfFailure(404, "NOT_FOUND", "Không tìm thấy báo giá");
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);

    await user.click(await screen.findByRole("button", { name: /Tải PDF báo giá/ }));
    expect(
      await screen.findByText(
        "Không tìm thấy báo giá, hoặc báo giá không thuộc tài khoản của Quý khách.",
      ),
    ).toBeInTheDocument();
  });
});

describe("Sales withdrawal (flow audit 2026-12-03)", () => {
  it("shows Sales' note and project, with no accept control while revising", async () => {
    backend({
      ...beSentQuote,
      status: "CHANGES_REQUESTED",
      revising: true,
      revisionCause: "SALES_WITHDRAWN",
      revisionNote: "Điều chỉnh lịch giao theo trao đổi.",
    });
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    expect(await screen.findByText(QUOTE_REVISING_STATUS.label)).toBeInTheDocument();
    expect(screen.getByText("Điều chỉnh lịch giao theo trao đổi.")).toBeInTheDocument();
    expect(screen.getByText("Dự án: Bộ ly quán Nhà Mình")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
    expect(screen.queryByText(/Quý khách đã yêu cầu sửa/)).not.toBeInTheDocument();
  });
  it("maps QUOTE_BEING_REVISED to Vietnamese and refreshes after an acceptance race", async () => {
    let withdrawn = false;
    const get = backend(() =>
      withdrawn
        ? {
            ...beSentQuote,
            status: "CHANGES_REQUESTED",
            revising: true,
            revisionCause: "SALES_WITHDRAWN",
            revisionNote: "Cập nhật phí vận chuyển.",
          }
        : beSentQuote,
    );
    vi.spyOn(api, "post").mockImplementation(async () => {
      withdrawn = true;
      throw new ApiError(409, "QUOTE_BEING_REVISED", "being revised");
    });
    const user = userEvent.setup();
    renderWithProviders(
      <>
        <ToastProvider />
        <QuoteDetailScreen quoteId={quoteId} />
      </>,
    );
    await user.click(await screen.findByRole("button", { name: "Chấp nhận báo giá" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Chấp nhận" }));
    await screen.findByText(QUOTE_REVISING_STATUS.label);
    expect(screen.getByText("Cập nhật phí vận chuyển.")).toBeInTheDocument();
    expect(screen.getAllByText("Chờ bản mới").length).toBeGreaterThan(0);
    expect(get.mock.calls.filter(([url]) => url === "/quotes/" + quoteId).length).toBeGreaterThan(
      1,
    );
    expect(screen.queryByRole("button", { name: "Chấp nhận báo giá" })).not.toBeInTheDocument();
  });
});
