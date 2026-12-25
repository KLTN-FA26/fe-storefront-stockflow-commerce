import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { vnDayOf } from "@/lib/format/date";
import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { WaitingWork } from "./waiting-work";

const DEALS = ["sales-quotes:READ", "sales-orders:READ", "payment-installments:READ"];
const GOODS = ["design-designs:READ", "production-samples:READ", "sales-rmas:READ"];
const QUOTE_ID = "01a2043f-3d65-706a-9d7b-dcc7bff017d6";
const ORDER_ID = "18a05a36-cbcf-93d9-afb5-7b69d242383d";
const DESIGN_ID = "0193f0aa-0000-7000-8000-000000000011";
const RETURN_ID = "0193f0aa-0000-7000-8000-000000000022";

const NOTHING = "Không có việc nào đang chờ Quý khách.";
/** The refusal React Query does not try again. */
const refused = () => new ApiError(403, "FORBIDDEN", "Missing permission");

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const uuid = (n: number) => `0193f0aa-0000-7000-8000-${String(n).padStart(12, "0")}`;

const page = (items: unknown[], totalElements = items.length) => ({
  items,
  page: 0,
  size: 5,
  totalElements,
  totalPages: items.length ? 1 : 0,
  hasNext: false,
  hasPrevious: false,
});

/** An installment still owing money (the shared fixture is a paid one). */
const owed = (over: Record<string, unknown>) =>
  beInstallment({
    orderId: ORDER_ID,
    paidAmount: 0,
    outstanding: 152_100,
    paidAt: undefined,
    ...over,
  });
const quote = (n: number, over: Record<string, unknown> = {}) => ({
  id: uuid(n),
  quoteNumber: `QT-${n}`,
  firstItemName: `Ly giấy số ${n}`,
  validUntil: daysAgo(-n),
  ...over,
});
const sample = (id: string, openedAt: string) => ({
  productionOrderId: id,
  status: "IN_PRODUCTION",
  waitingRoundId: `${id}-r1`,
  rounds: [{ id: `${id}-r1`, roundNo: 1, openedAt, status: "WAITING", media: [], skus: [] }],
});

/** What each address answers; an error is thrown. `/installments/me` is asked once per status. */
type Answers = Record<string, unknown>;

function backend(permissions: string[], answers: Answers = {}) {
  return vi.spyOn(api, "get").mockImplementation(async (url, config) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    }
    const asked = (config?.params as { status?: string | string[] } | undefined)?.status;
    const status = Array.isArray(asked) ? asked[0] : asked;
    // The orders on the road are asked for as well: a list of orders answers only for the status it stands for.
    const plain = url === "/orders/me" && status !== "PENDING_CONTRACT" ? undefined : answers[url];
    const answer = answers[`${url} ${status}`] ?? plain;
    if (answer instanceof Error) throw answer;
    // The face of a deal: these tests say nothing of its picture unless they name one.
    if (/^\/(quotes|orders\/me)\/.+/.test(url)) return { data: answer ?? { lines: [] } };
    return { data: answer ?? (url === "/customer/production-samples" ? [] : page([])) };
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("WaitingWork: what waits for the customer, over their orders (SF-UX-39)", () => {
  it("leads from a quote to answer and a contract to sign straight to the document", async () => {
    const get = backend(DEALS, {
      "/quotes": page([
        quote(2, { id: QUOTE_ID, firstItemName: "Ly giấy 12oz", total: 62_640_000 }),
      ]),
      "/orders/me": page([
        {
          orderId: ORDER_ID,
          orderNumber: "SO-20261120-900001",
          firstItemName: "Túi kraft",
          placedAt: daysAgo(3),
        },
      ]),
    });
    renderWithProviders(<WaitingWork />);

    expect(await screen.findByText("Có 2 việc đang chờ Quý khách.")).toBeInTheDocument();
    const answer = screen.getByRole("link", { name: /^Trả lời báo giá/ });
    expect(answer).toHaveAttribute("href", `/account/quotes/${QUOTE_ID}`);
    expect(answer).toHaveTextContent(/Ly giấy 12oz.*Còn 2 ngày.*62\.640\.000\s₫/);
    const sign = screen.getByRole("link", { name: /^Ký hợp đồng/ });
    expect(sign).toHaveAttribute("href", `/account/orders/${ORDER_ID}?tab=contract`);
    expect(sign).toHaveTextContent(/Túi kraft.*Đã chờ 3 ngày/);

    for (const [url, status] of [
      ["/quotes", "SENT"],
      ["/orders/me", "PENDING_CONTRACT"],
    ] as const) {
      expect(get).toHaveBeenCalledWith(
        url,
        expect.objectContaining({ params: expect.objectContaining({ status }) }),
      );
    }
  });

  // The BE keeps an order PENDING_CONTRACT until the company has signed too (QĐ-1); its row says so.
  it("does not ask for a signature the customer has given already", async () => {
    backend(DEALS, {
      "/orders/me": page([
        { orderId: ORDER_ID, orderNumber: "SO-1", contractStatus: "CUSTOMER_SIGNED" },
      ]),
    });
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByText(NOTHING)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Ký hợp đồng/ })).not.toBeInTheDocument();
  });

  // Flow audit §4: an addition to the quote is answered first; its own card asks for that.
  it("does not ask for a signature while an addition to the quote is open", async () => {
    backend(DEALS, {
      "/quotes": page([quote(1, { id: QUOTE_ID, kind: "SUPPLEMENT" })]),
      "/orders/me PENDING_CONTRACT": page([{ orderId: ORDER_ID, orderNumber: "SO-1" }]),
      [`/orders/me/${ORDER_ID}/contract`]: { canSign: true, openSupplement: { quoteId: QUOTE_ID } },
    });
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByText("Có 1 việc đang chờ Quý khách.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Trả lời báo giá bổ sung/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /^Ký hợp đồng/ })).not.toBeInTheDocument();
  });

  it("asks for a word about goods that came back, by the day the order says", async () => {
    const inThreeDays = vnDayOf(new Date(daysAgo(-3)));
    backend(DEALS, {
      "/orders/me SHIPPED": page([
        { orderId: ORDER_ID, orderNumber: "SO-1", firstItemName: "Ly giấy 16oz" },
        { orderId: uuid(8), orderNumber: "SO-2", firstItemName: "Túi kraft" },
      ]),
      [`/orders/me/${ORDER_ID}`]: {
        lines: [],
        deliveryFailures: [
          { state: "AWAITING_CUSTOMER", replyDueOn: inThreeDays },
          { state: "RESOLVED", replyDueOn: vnDayOf(new Date(daysAgo(9))) },
        ],
      },
    });
    renderWithProviders(<WaitingWork />);
    const answer = await screen.findByRole("link", { name: /^Trả lời về lần giao/ });
    expect(answer).toHaveAttribute("href", `/account/orders/${ORDER_ID}?tab=shipping`);
    expect(answer).toHaveTextContent(/Ly giấy 16oz.*Còn 3 ngày/);
    // The other order is on its way: nothing to do.
    expect(screen.getByText("Có 1 việc đang chờ Quý khách.")).toBeInTheDocument();
  });

  it("puts an overdue installment first and says how late it is, with what is still owed", async () => {
    backend(DEALS, {
      "/quotes": page([quote(1)]),
      "/installments/me DUE": page([
        owed({ seq: 1, status: "DUE", overdue: true, dueDate: vnDayOf(new Date(daysAgo(4))) }),
      ]),
      "/installments/me PARTIALLY_PAID": page([
        // Paid in part before its milestone: not owed yet (the payments page counts by the same rule).
        owed({
          installmentId: uuid(9),
          seq: 2,
          status: "PARTIALLY_PAID",
          overdue: false,
          reachedAt: null,
        }),
      ]),
    });
    renderWithProviders(<WaitingWork />);

    expect(await screen.findByText("Có 2 việc đang chờ Quý khách.")).toBeInTheDocument();
    const [first] = screen.getAllByRole("listitem");
    const pay = within(first!).getByRole("link", { name: /^Chuyển khoản đợt 1/ });
    expect(pay).toHaveTextContent(/Quá hạn 4 ngày.*152\.100\s₫/);
    expect(pay).toHaveAttribute("href", `/account/orders/${ORDER_ID}?tab=payments`);
    expect(screen.queryByText(/đợt 2/)).not.toBeInTheDocument();
  });

  it("names the goods of a payment, which its list does not, by the order itself", async () => {
    backend(DEALS, {
      "/installments/me DUE": page([owed({ status: "DUE" })]),
      [`/orders/me/${ORDER_ID}`]: { lines: [{ sku: "CUP-1", designName: "Ly mùa lễ hội" }] },
    });
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByText("Ly mùa lễ hội")).toBeInTheDocument();
  });

  it("still leads to the work when the goods it is about cannot be read", async () => {
    backend(DEALS, {
      "/installments/me DUE": page([owed({ status: "DUE" })]),
      [`/orders/me/${ORDER_ID}`]: refused(),
    });
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByRole("link", { name: /^Chuyển khoản đợt 1/ })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}?tab=payments`,
    );
  });

  it("leads to a design sent back, a sample to approve and goods to send back (HOP-DONG-API-B §B3)", async () => {
    const get = backend(GOODS, {
      "/designs": page([{ id: DESIGN_ID, name: "Ly Tết", reviewedAt: daysAgo(3) }]),
      "/customer/production-samples": [sample("po-1", daysAgo(5))],
      "/returns/me": page([{ id: RETURN_ID, orderNumber: "SO-1", decidedAt: daysAgo(0) }]),
    });
    renderWithProviders(<WaitingWork />);

    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(3));
    // None has a day to be done by: what has waited longest comes first.
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/my-designs/print-samples?round=po-1-r1",
      `/design/${DESIGN_ID}`,
      `/account/returns/${RETURN_ID}`,
    ]);
    expect(screen.getByRole("link", { name: /^Duyệt mẫu in/ })).toHaveTextContent("Đã chờ 5 ngày");
    expect(screen.getByRole("link", { name: /^Sửa thiết kế/ })).toHaveTextContent("Đã chờ 3 ngày");
    expect(screen.getByRole("link", { name: /^Gửi hàng trả về/ })).toHaveTextContent("Từ hôm nay");
    expect(get).toHaveBeenCalledWith(
      "/designs",
      expect.objectContaining({ params: expect.objectContaining({ returned: true }) }),
    );
    expect(get).toHaveBeenCalledWith(
      "/returns/me",
      expect.objectContaining({
        params: expect.objectContaining({ status: "AWAITING_RETURN", sort: "decidedAt,asc" }),
      }),
    );
  });

  it("shows a sample by its own goods, not by the first thing in its order", async () => {
    backend([...DEALS, ...GOODS], {
      "/customer/production-samples": [
        {
          ...sample("po-1", daysAgo(5)),
          salesOrderId: ORDER_ID,
          rounds: [
            {
              id: "po-1-r1",
              roundNo: 1,
              openedAt: daysAgo(5),
              status: "WAITING",
              media: [],
              skus: [{ productionOrderLineId: "l-2", sku: "BAG-1", name: null }],
            },
          ],
        },
      ],
      [`/orders/me/${ORDER_ID}`]: {
        lines: [
          { sku: "CUP-1", designName: "Ly mùa lễ hội" },
          { sku: "BAG-1", designName: "Túi mùa lễ hội" },
        ],
      },
    });
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByText("Túi mùa lễ hội")).toBeInTheDocument();
    expect(screen.queryByText("Ly mùa lễ hội")).not.toBeInTheDocument();
  });

  it("shows the three most pressing, and the rest when asked for", async () => {
    const user = userEvent.setup();
    backend(DEALS, { "/quotes": page([quote(5), quote(1), quote(4), quote(2)]) });
    renderWithProviders(<WaitingWork />);

    const more = await screen.findByRole("button", { name: "Xem cả 4 việc", expanded: false });
    const shown = () => screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    expect(shown()).toEqual([1, 2, 4].map((n) => `/account/quotes/${uuid(n)}`));

    await user.click(more);
    expect(shown()).toEqual([1, 2, 4, 5].map((n) => `/account/quotes/${uuid(n)}`));
    await user.click(screen.getByRole("button", { name: "Thu gọn", expanded: true }));
    expect(shown()).toHaveLength(3);
  });

  it("shows one card for each kind of work, and every single thing when asked for", async () => {
    const user = userEvent.setup();
    backend(DEALS, {
      "/quotes": page([quote(5), quote(1), quote(4)]),
      "/orders/me PENDING_CONTRACT": page([{ orderId: ORDER_ID, orderNumber: "SO-1" }]),
    });
    renderWithProviders(<WaitingWork />);

    const more = await screen.findByRole("button", { name: "Xem cả 4 việc", expanded: false });
    const shown = () => screen.getAllByRole("link").map((link) => link.getAttribute("href"));
    const sign = `/account/orders/${ORDER_ID}?tab=contract`;
    // The third place is for what one may start.
    expect(shown().slice(0, 2)).toEqual(["/account/quotes", sign]);
    const quotes = screen.getByRole("link", { name: /^Trả lời 3 báo giá/ });
    expect(quotes).toHaveTextContent(/Gấp nhất: Ly giấy số 1.*Còn 1 ngày/);

    await user.click(more);
    expect(shown()).toEqual([...[1, 4, 5].map((n) => `/account/quotes/${uuid(n)}`), sign]);
    // Cards of the same goods are told apart by their numbers.
    expect(screen.getAllByRole("link")[0]).toHaveTextContent("QT-1");
  });
});

describe("WaitingWork with nothing to do, or nothing known", () => {
  it("says so, and offers what one may start instead", async () => {
    backend(DEALS);
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByText(NOTHING)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Đặt in mặt hàng mới/ })).toHaveAttribute(
      "href",
      "/catalog",
    );
  });

  it("does not say there is nothing before every list has answered", async () => {
    let answer: (page: unknown) => void = () => {};
    const quotes = new Promise((resolve) => (answer = resolve));
    const get = backend(DEALS);
    const others = get.getMockImplementation()!;
    get.mockImplementation(async (url, config) =>
      url === "/quotes" ? { data: await quotes } : others(url, config),
    );
    renderWithProviders(<WaitingWork />);

    await waitFor(() => expect(get).toHaveBeenCalledWith("/orders/me", expect.anything()));
    expect(screen.getByRole("status")).toHaveTextContent("Đang xem việc của Quý khách…");
    answer(page([quote(1)]));
    expect(await screen.findByText("Có 1 việc đang chờ Quý khách.")).toBeInTheDocument();
  });

  it("reads only what each permission allows", async () => {
    const get = backend(["sales-rmas:READ"]);
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByText(NOTHING)).toBeInTheDocument();
    const asked = get.mock.calls.map(([url]) => url);
    expect(asked).toContain("/returns/me");
    for (const url of [
      "/quotes",
      "/orders/me",
      "/installments/me",
      "/designs",
      "/customer/production-samples",
    ]) {
      expect(asked).not.toContain(url);
    }
  });

  it("is not there, and reads nothing, without any of the permissions", async () => {
    const get = backend([]);
    renderWithProviders(<WaitingWork />);
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: "Việc đang chờ" })).not.toBeInTheDocument(),
    );
    expect(get.mock.calls.map(([url]) => url)).toEqual(["/identity/me/permissions"]);
  });
});

describe("WaitingWork when a list cannot be read", () => {
  it("still shows the others, and reads the one that failed again when asked to", async () => {
    const user = userEvent.setup();
    const answers: Answers = {
      "/designs": refused(),
      "/returns/me": page([{ id: RETURN_ID, decidedAt: daysAgo(1) }]),
    };
    const get = backend(GOODS, answers);
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByRole("link", { name: /^Gửi hàng trả về/ })).toBeInTheDocument();

    const before = get.mock.calls.filter(([url]) => url === "/returns/me").length;
    answers["/designs"] = page([{ id: DESIGN_ID, name: "Ly Tết", reviewedAt: daysAgo(3) }]);
    await user.click(await screen.findByRole("button", { name: "Tải lại" }));

    expect(await screen.findByRole("link", { name: /^Sửa thiết kế/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tải lại" })).not.toBeInTheDocument();
    // What was read well is not asked for again.
    expect(get.mock.calls.filter(([url]) => url === "/returns/me")).toHaveLength(before);
  });

  it("does not give what it could read for all there is", async () => {
    backend(GOODS, {
      "/designs": refused(),
      "/returns/me": page([{ id: RETURN_ID, decidedAt: daysAgo(1) }]),
    });
    renderWithProviders(<WaitingWork />);
    await screen.findByRole("button", { name: "Tải lại" });
    expect(screen.getByRole("region", { name: "Việc đang chờ" })).toHaveTextContent(/chưa tải/i);
  });

  it("does not say there is nothing to do when it read nothing", async () => {
    backend(["design-designs:READ"], { "/designs": refused() });
    renderWithProviders(<WaitingWork />);
    expect(await screen.findByText("Chưa tải được việc đang chờ.")).toBeInTheDocument();
    expect(screen.queryByText(NOTHING)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tải lại" })).toBeEnabled();
  });
});
