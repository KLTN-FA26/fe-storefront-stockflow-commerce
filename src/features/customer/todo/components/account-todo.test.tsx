import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { beInstallment } from "@/lib/installments/__tests__/fixtures";
import { installmentDtoSchema } from "@/lib/installments/schemas";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { installmentsToPay, samplesWaiting } from "../queries";
import { AccountTodo, waitedText } from "./account-todo";
import { printSampleListDtoSchema } from "@/lib/print-samples/schemas";

/** An installment still owing money (the shared fixture is a paid one). */
const owed = (over: Record<string, unknown>) =>
  beInstallment({ paidAmount: 0, outstanding: 152_100, paidAt: undefined, ...over });

const ALL = ["sales-quotes:READ", "sales-orders:READ", "payment-installments:READ"];
const QUOTE_ID = "01a2043f-3d65-706a-9d7b-dcc7bff017d6";
const ORDER_ID = "18a05a36-cbcf-93d9-afb5-7b69d242383d";

const page = (items: unknown[], totalElements = items.length) => ({
  items,
  page: 0,
  size: 5,
  totalElements,
  totalPages: items.length ? 1 : 0,
  hasNext: false,
  hasPrevious: false,
});

type Answers = {
  quotes?: unknown;
  orders?: unknown;
  installments?: (status: unknown) => unknown;
  designs?: unknown;
  samples?: unknown;
  returns?: unknown;
};

function backend(permissions: string[], answers: Answers = {}) {
  return vi.spyOn(api, "get").mockImplementation(async (url, config) => {
    const params = (config?.params ?? {}) as Record<string, unknown>;
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    }
    if (url === "/quotes") return { data: answers.quotes ?? page([]) };
    if (url === "/orders/me") return { data: answers.orders ?? page([]) };
    if (url === "/installments/me") {
      return { data: answers.installments?.(params.status) ?? page([]) };
    }
    if (url === "/designs") return { data: answers.designs ?? page([]) };
    if (url === "/customer/production-samples") return { data: answers.samples ?? [] };
    if (url === "/returns/me") return { data: answers.returns ?? page([]) };
    throw new Error(`unexpected GET ${url}`);
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("AccountTodo — 'Việc cần làm' on the account home (SF-UX-39)", () => {
  it("links one quote to answer and one contract to sign straight to the document", async () => {
    const get = backend(ALL, {
      quotes: page([{ id: QUOTE_ID, quoteNumber: "QT-20261123-0001" }]),
      orders: page([{ orderId: ORDER_ID, orderNumber: "SO-20261120-900001" }]),
    });
    renderWithProviders(<AccountTodo />);

    expect(await screen.findByRole("link", { name: "1 báo giá chờ bạn phản hồi" })).toHaveAttribute(
      "href",
      `/account/quotes/${QUOTE_ID}`,
    );
    expect(screen.getByRole("link", { name: "1 hợp đồng chờ bạn ký" })).toHaveAttribute(
      "href",
      `/account/orders/${ORDER_ID}`,
    );
    expect(get).toHaveBeenCalledWith(
      "/quotes",
      expect.objectContaining({ params: expect.objectContaining({ status: "SENT" }) }),
    );
    expect(get).toHaveBeenCalledWith(
      "/orders/me",
      expect.objectContaining({ params: expect.objectContaining({ status: "PENDING_CONTRACT" }) }),
    );
  });

  it("sends several quotes to the list filtered to the ones waiting for an answer", async () => {
    backend(ALL, {
      quotes: page(
        [
          { id: QUOTE_ID, quoteNumber: "QT-1" },
          { id: ORDER_ID, quoteNumber: "QT-2" },
        ],
        3,
      ),
    });
    renderWithProviders(<AccountTodo />);
    expect(await screen.findByRole("link", { name: "3 báo giá chờ bạn phản hồi" })).toHaveAttribute(
      "href",
      "/account/quotes?status=SENT",
    );
  });

  it("counts the installments to pay now, overdue ones said apart, and links the payments page", async () => {
    backend(ALL, {
      installments: (status) =>
        status === "DUE"
          ? page([owed({ status: "DUE", overdue: true }), owed({ status: "DUE" })])
          : page([owed({ status: "PARTIALLY_PAID", overdue: false, reachedAt: null })]),
    });
    renderWithProviders(<AccountTodo />);
    expect(
      await screen.findByRole("link", { name: "2 khoản thanh toán đến hạn, 1 quá hạn" }),
    ).toHaveAttribute("href", "/account/payments");
  });

  it("says there is nothing to do when nothing waits", async () => {
    backend(ALL);
    renderWithProviders(<AccountTodo />);
    expect(await screen.findByText("Không có việc nào cần bạn làm lúc này.")).toBeInTheDocument();
  });

  it("reads nothing it may not read, and shows nothing without any of the permissions", async () => {
    const get = backend([]);
    const { container } = renderWithProviders(<AccountTodo />);
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalledWith("/quotes", expect.anything());
    expect(get).not.toHaveBeenCalledWith("/orders/me", expect.anything());
  });
});

describe("AccountTodo — the three kinds of HOP-DONG-API-B §B3", () => {
  const THREE = ["design-designs:READ", "production-samples:READ", "sales-rmas:READ"];
  const DESIGN_ID = "0193f0aa-0000-7000-8000-000000000011";
  const RETURN_ID = "0193f0aa-0000-7000-8000-000000000022";
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const sample = (id: string, waitingRoundId: string | null, openedAt: string) => ({
    productionOrderId: id,
    status: "IN_PRODUCTION",
    waitingRoundId,
    rounds: [{ id: `${id}-r1`, roundNo: 1, openedAt, status: "WAITING", media: [], skus: [] }],
  });

  it("counts each with its oldest wait and links one item straight to it", async () => {
    const get = backend(THREE, {
      designs: page([{ id: DESIGN_ID, reviewedAt: daysAgo(3) }]),
      samples: [sample("po-1", "po-1-r1", daysAgo(5))],
      returns: page([{ id: RETURN_ID, decidedAt: daysAgo(0) }]),
    });
    renderWithProviders(<AccountTodo />);

    expect(
      await screen.findByRole("link", { name: /1 thiết kế bị trả về cần sửa\s*chờ 3 ngày/ }),
    ).toHaveAttribute("href", `/design/${DESIGN_ID}`);
    expect(
      screen.getByRole("link", { name: /1 mẫu in chờ bạn duyệt\s*chờ 5 ngày/ }),
    ).toHaveAttribute("href", "/my-designs/print-samples?round=po-1-r1");
    expect(
      screen.getByRole("link", { name: /1 đơn trả hàng chờ bạn gửi hàng về\s*từ hôm nay/ }),
    ).toHaveAttribute("href", `/account/returns/${RETURN_ID}`);
    expect(get).toHaveBeenCalledWith(
      "/designs",
      expect.objectContaining({ params: expect.objectContaining({ returned: true, size: 1 }) }),
    );
    expect(get).toHaveBeenCalledWith(
      "/returns/me",
      expect.objectContaining({
        params: expect.objectContaining({
          status: "AWAITING_RETURN",
          sort: "decidedAt,asc",
          size: 1,
        }),
      }),
    );
  });

  it("sends several to their lists", async () => {
    backend(THREE, {
      designs: page([{ id: DESIGN_ID, reviewedAt: daysAgo(1) }], 4),
      samples: [sample("po-1", "po-1-r1", daysAgo(2)), sample("po-2", "po-2-r1", daysAgo(7))],
      returns: page([{ id: RETURN_ID, decidedAt: daysAgo(2) }], 2),
    });
    renderWithProviders(<AccountTodo />);
    expect(await screen.findByRole("link", { name: /4 thiết kế/ })).toHaveAttribute(
      "href",
      "/design/projects",
    );
    expect(
      screen.getByRole("link", { name: /2 mẫu in chờ bạn duyệt\s*chờ 7 ngày/ }),
    ).toHaveAttribute("href", "/my-designs/print-samples");
    expect(screen.getByRole("link", { name: /2 đơn trả hàng/ })).toHaveAttribute(
      "href",
      "/account/returns",
    );
  });

  it("reads only what each permission allows", async () => {
    const get = backend(["sales-rmas:READ"]);
    renderWithProviders(<AccountTodo />);
    expect(await screen.findByText("Không có việc nào cần bạn làm lúc này.")).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith("/returns/me", expect.anything());
    expect(get).not.toHaveBeenCalledWith("/designs", expect.anything());
    expect(get).not.toHaveBeenCalledWith("/customer/production-samples", expect.anything());
  });

  it("offers a retry when one source fails and still shows the others", async () => {
    vi.spyOn(api, "get").mockImplementation(async (url) => {
      if (url === "/identity/me/permissions") {
        return { data: { roles: ["CUSTOMER"], permissions: THREE, dataScope: "OWN" } };
      }
      if (url === "/designs") throw new Error("down");
      if (url === "/customer/production-samples") return { data: [] };
      return { data: page([{ id: RETURN_ID, decidedAt: daysAgo(1) }]) };
    });
    renderWithProviders(<AccountTodo />);
    expect(await screen.findByRole("link", { name: /1 đơn trả hàng/ })).toBeInTheDocument();
    expect(await screen.findByText("Chưa tải được một phần việc cần làm.")).toBeInTheDocument();
  });
});

describe("waitedText and samplesWaiting", () => {
  const now = new Date("2026-12-22T03:00:00Z");
  it("counts Vietnam calendar days", () => {
    expect(waitedText("2026-12-22T01:00:00Z", now)).toBe("từ hôm nay");
    expect(waitedText("2026-12-19T16:59:00Z", now)).toBe("chờ 3 ngày");
    expect(waitedText(null, now)).toBeUndefined();
  });
  it("takes only production orders with a waiting round, and the oldest round's opening", () => {
    const samples = printSampleListDtoSchema.parse([
      {
        productionOrderId: "a",
        status: "X",
        waitingRoundId: "a1",
        rounds: [{ id: "a1", roundNo: 1, openedAt: "2026-12-20T00:00:00Z", status: "WAITING" }],
      },
      {
        productionOrderId: "b",
        status: "X",
        waitingRoundId: "b2",
        rounds: [{ id: "b2", roundNo: 2, openedAt: "2026-12-18T00:00:00Z", status: "WAITING" }],
      },
      { productionOrderId: "c", status: "X", waitingRoundId: null, rounds: [] },
    ]);
    expect(samplesWaiting(samples)).toEqual({
      total: 2,
      oldestAt: "2026-12-18T00:00:00Z",
      onlyId: null,
    });
  });
});

describe("installmentsToPay", () => {
  it("counts what the payments page counts: DUE, overdue, and partial ones past their milestone", () => {
    const row = (over: Record<string, unknown>) => installmentDtoSchema.parse(owed(over));
    expect(
      installmentsToPay([
        row({ status: "DUE", overdue: false }),
        row({ status: "PARTIALLY_PAID", overdue: true }),
        row({ status: "PARTIALLY_PAID", overdue: false, reachedAt: "2026-09-07T03:00:00Z" }),
        // Paid in part before its milestone: not owed yet.
        row({ status: "PARTIALLY_PAID", overdue: false, reachedAt: null }),
      ]),
    ).toEqual({ due: 3, overdue: 1 });
  });
});
