/** P8 (hợp đồng API P8 §D1; 15 §5.6): khoản trừ còn lại của khách trên trang Thanh toán. */
import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { CustomerCreditsCard } from "./customer-credits-card";

const page = (items: unknown[]) => ({
  items,
  page: 0,
  size: 200,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const credit = {
  creditId: "c-1",
  code: "KT-000123",
  customerId: "cu-1",
  sourceOrderId: "0b7d3c1e-0000-4000-8000-000000000001",
  sourceOrderNumber: "SO-20260907-000431",
  sourceKind: "REDUCTION",
  payableId: "p-1",
  currency: "VND",
  amount: 120_000,
  usedAmount: 20_000,
  refundedAmount: 0,
  remaining: 100_000,
  status: "OPEN",
  createdAt: "2026-12-12T03:00:00Z",
  version: 0,
};

function backend(routes: Record<string, () => unknown>, permissions = ["payment-refunds:READ"]) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions")
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    const route = routes[url];
    if (!route) throw new ApiError(404, "NOT_FOUND", url);
    return { data: route() };
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("CustomerCreditsCard", () => {
  it("hiện khoản trừ còn lại và từng khoản, đơn nguồn", async () => {
    backend({
      "/customer-credits/me/summary": () => ({
        customerId: "cu-1",
        currency: "VND",
        openCount: 1,
        remaining: 100_000,
      }),
      "/customer-credits/me": () => page([credit]),
    });
    renderWithProviders(<CustomerCreditsCard />);
    expect(await screen.findByText("Khoản trừ còn lại")).toBeInTheDocument();
    expect(screen.getByText("Khoản trừ còn lại").nextElementSibling).toHaveTextContent(/100\.000/);
    expect(screen.getByText("KT-000123")).toBeInTheDocument();
    expect(screen.getByText("Còn dùng được")).toBeInTheDocument();
    expect(screen.getByText("Bớt phần giao thiếu")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Từ đơn SO-20260907-000431/ })).toHaveAttribute(
      "href",
      `/account/orders/${credit.sourceOrderId}`,
    );
  });

  it("GT-44: khoản trừ giữ từ phí giao lại được hủy có nhãn nguồn; nguồn chung không ghi", async () => {
    backend({
      "/customer-credits/me/summary": () => ({ currency: "VND", openCount: 2, remaining: 150_000 }),
      "/customer-credits/me": () =>
        page([
          { ...credit, sourceKind: "FEE_CANCELLED" },
          { ...credit, creditId: "c-2", code: "KT-000124", sourceKind: "SETTLEMENT" },
        ]),
    });
    renderWithProviders(<CustomerCreditsCard />);
    expect(await screen.findByText("Phí giao lại được hủy")).toBeInTheDocument();
    expect(screen.getByText("KT-000124")).toBeInTheDocument();
    expect(screen.queryByText("Số tiền phải trả bạn")).toBeNull();
  });

  it("không có khoản trừ, BE chưa có P8 (404) hay thiếu quyền: không hiện gì", async () => {
    backend({
      "/customer-credits/me/summary": () => ({ currency: "VND", openCount: 0, remaining: 0 }),
      "/customer-credits/me": () => page([]),
    });
    const empty = renderWithProviders(<CustomerCreditsCard />);
    await vi.waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/customer-credits/me", expect.anything()),
    );
    expect(empty.container).toBeEmptyDOMElement();
    empty.unmount();
    vi.restoreAllMocks();

    backend({});
    const old = renderWithProviders(<CustomerCreditsCard />);
    await vi.waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/customer-credits/me/summary", expect.anything()),
    );
    expect(old.container).toBeEmptyDOMElement();
    old.unmount();
    vi.restoreAllMocks();

    const get = backend({}, []);
    const none = renderWithProviders(<CustomerCreditsCard />);
    await vi.waitFor(() =>
      expect(get).toHaveBeenCalledWith("/identity/me/permissions", expect.anything()),
    );
    expect(none.container).toBeEmptyDOMElement();
    expect(get).not.toHaveBeenCalledWith("/customer-credits/me/summary", expect.anything());
  });
});
