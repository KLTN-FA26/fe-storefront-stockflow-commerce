import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { beInvoice } from "@/lib/einvoices/__tests__/fixtures";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { stubSeen } from "../shared/seen-stub";
import { InvoicesScreen } from "./invoices-screen";

const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
const goods = { lines: [{ sku: "CUP-1", designName: "Ly mùa lễ hội" }] };

beforeEach(() => {
  stubSeen();
  signIn();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  signOut();
});

describe("InvoicesScreen", () => {
  const first = beInvoice();
  const replaced = beInvoice({
    id: "5e1a0000-0000-4000-8000-000000000002",
    invoiceNumber: 43,
    status: "REPLACED",
    replacedBy: { id: "5e1a0000-0000-4000-8000-000000000003", code: "EINV-3" },
  });
  const replacement = beInvoice({
    id: "5e1a0000-0000-4000-8000-000000000003",
    invoiceNumber: 44,
    type: "REPLACEMENT",
    replaces: { id: "5e1a0000-0000-4000-8000-000000000002", code: "EINV-2" },
  });

  function backend({
    invoices = [first] as unknown[],
    permissions = ["einvoices:READ"],
    notices = [] as unknown[],
    profile = null as unknown,
    file = async () => ({
      data: { url: "https://files.example/invoice.pdf", expiresAt: "2099-01-01T00:00:00Z" },
    }),
  } = {}) {
    return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
      if (url === "/identity/me/permissions")
        return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
      if (url === "/einvoices/me") return { data: pageOf(invoices) };
      if (url.endsWith("/error-notices")) return { data: notices };
      if (url === "/customers/me/legal-profile") return { data: profile };
      if (url.startsWith("/orders/me/")) return { data: goods };
      if (url.includes("/files/")) return file();
      throw new ApiError(404, "NOT_FOUND", `nothing at ${url}`);
    });
  }

  it("lists each invoice under its order with its day and amount, and opens its file", async () => {
    const get = backend();
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    renderWithProviders(<InvoicesScreen />);
    const list = await screen.findByRole("list", { name: "Hóa đơn của Quý khách" });
    expect(await within(list).findByRole("link", { name: "Ly mùa lễ hội" })).toHaveAttribute(
      "href",
      `/account/orders/${first.orderId}?tab=invoices`,
    );
    expect(list).toHaveTextContent("Đơn SO-20260907-000431");
    expect(list).toHaveTextContent("Ngày 10/11/2026");
    expect(list).toHaveTextContent("547.560");
    await userEvent.setup().click(within(list).getByRole("button", { name: /^Tải PDF hóa đơn / }));
    expect(get).toHaveBeenCalledWith(`/einvoices/me/${first.id}/files/PDF`);
    expect(open).toHaveBeenCalledWith(
      "https://files.example/invoice.pdf",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("says in words which invoice stands for which, by the numbers the customer reads", async () => {
    backend({ invoices: [replacement, replaced] });
    renderWithProviders(<InvoicesScreen />);
    expect(await screen.findByText(/^Hóa đơn thay thế cho .*43$/)).toBeInTheDocument();
    expect(screen.getByText(/^Đã được thay bằng hóa đơn .*44$/)).toBeInTheDocument();
    expect(screen.queryByText(/EINV-/)).not.toBeInTheDocument();
  });

  it("says when a file could not be opened, on that invoice's row", async () => {
    backend({ file: () => Promise.reject(new ApiError(500, "INTERNAL_ERROR", "down")) });
    renderWithProviders(<InvoicesScreen />);
    await userEvent.setup().click(await screen.findByRole("button", { name: /^Tải XML hóa đơn / }));
    expect(await screen.findByRole("alert")).not.toBeEmptyDOMElement();
  });

  it("shows what the invoices are made out to, beside them", async () => {
    backend({ profile: { legalName: "Công ty TNHH Mộc Lan", taxCode: "0312345678" } });
    renderWithProviders(<InvoicesScreen />);
    const paper = await screen.findByRole("region", { name: "Thông tin xuất hóa đơn" });
    expect((await within(paper).findByText("Mã số thuế")).nextElementSibling).toHaveTextContent(
      "0312345678",
    );
    expect(within(paper).queryByText("Email nhận")).not.toBeInTheDocument();
  });

  it("says when the first invoice comes, and when the account may not see any", async () => {
    backend({ invoices: [] });
    const { unmount } = renderWithProviders(<InvoicesScreen />);
    expect(await screen.findByRole("heading", { name: "Chưa có hóa đơn" })).toBeInTheDocument();
    unmount();
    const get = backend({ permissions: [] });
    get.mockClear();
    renderWithProviders(<InvoicesScreen />);
    expect(await screen.findByText("Tài khoản này chưa xem được hóa đơn")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalledWith("/einvoices/me", expect.anything());
  });
});
