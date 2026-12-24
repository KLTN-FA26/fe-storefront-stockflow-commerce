import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "@/lib/api/client";
import { beInvoice } from "@/lib/einvoices/__tests__/fixtures";
import { createDefaultMockContractBook } from "@/lib/api/mock-contracts";
import { renderWithProviders, signIn, signOut } from "@/test/render";
import { ContractsScreen } from "./contracts-screen";
import { InvoicesScreen } from "./invoices-screen";
import { customerContractSchema } from "./contracts";

const pageOf = (items: unknown[]) => ({
  items,
  page: 0,
  size: 20,
  totalElements: items.length,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
});
beforeEach(signIn);
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("customer document indexes", () => {
  it("keeps payment progress and due date in the contracts payment column", async () => {
    const contract = createDefaultMockContractBook().list()[0]!;
    const row = {
      ...contract,
      totalValue: contract.totals.totalAmount,
      installmentsPaid: 1,
      installmentsTotal: 3,
      nextDueDate: "2026-12-15",
      nextDueAmount: 21_000_000,
    };
    vi.spyOn(api, "get").mockResolvedValue({
      data: pageOf([
        row,
        {
          ...row,
          id: "11111111-1111-4111-8111-111111111111",
          installmentsPaid: null,
          installmentsTotal: null,
          nextDueDate: null,
        },
      ]),
    });
    renderWithProviders(<ContractsScreen />);
    const list = await screen.findByRole("list", { name: "Hợp đồng của tôi" });
    const rows = within(list).getAllByRole("listitem");
    expect(within(rows[0]!).getByText("Đã trả 1/3 đợt")).toBeInTheDocument();
    expect(within(rows[0]!).getByText("Hạn 15/12/2026")).toBeInTheDocument();
    expect(within(rows[1]!).queryByText(/đợt|Hạn /)).not.toBeInTheDocument();
    expect(within(rows[1]!).queryByText("—")).not.toBeInTheDocument();
  });

  it("renders contracts from the shared book, filters and searches through the API", async () => {
    const rows = createDefaultMockContractBook()
      .list()
      .map((row) => customerContractSchema.parse({ ...row, totalValue: row.totals.totalAmount }));
    const get = vi.spyOn(api, "get").mockImplementation(async (_url, config) => {
      const params = (config?.params ?? {}) as { status?: string; search?: string };
      return {
        data: pageOf(
          rows.filter(
            (row) =>
              (!params.status || row.status === params.status) &&
              (!params.search || row.contractNumber.includes(params.search)),
          ),
        ),
      };
    });
    const onUrlUpdate = vi.fn();
    const user = userEvent.setup();
    renderWithProviders(<ContractsScreen />, { onUrlUpdate });
    const list = await screen.findByRole("list", { name: "Hợp đồng của tôi" });
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    expect(within(list).getAllByRole("listitem")).toHaveLength(rows.length);
    expect(within(list).getByRole("link", { name: rows[0]!.contractNumber })).toHaveAttribute(
      "href",
      `/account/orders/${rows[0]!.orderId}?tab=contract`,
    );
    await user.click(screen.getByRole("button", { name: "Chờ ký" }));
    expect(await screen.findByRole("list", { name: "Hợp đồng của tôi" })).toBeInTheDocument();
    expect(get).toHaveBeenLastCalledWith(
      "/orders/me/contracts",
      expect.objectContaining({ params: expect.objectContaining({ status: "SENT" }) }),
    );
    await user.type(screen.getByRole("textbox", { name: "Tìm hợp đồng" }), "missing");
    expect(await screen.findByText("Chưa có hợp đồng")).toBeInTheDocument();
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: expect.stringContaining("search=missing") }),
    );
  });

  it("renders invoice number, order, date, value, status and downloads from the file endpoint", async () => {
    const invoice = beInvoice();
    const get = vi.spyOn(api, "get").mockImplementation(async (url) => {
      if (url === "/identity/me/permissions")
        return { data: { roles: ["CUSTOMER"], permissions: ["einvoices:READ"], dataScope: "OWN" } };
      if (url === "/einvoices/me") return { data: pageOf([invoice]) };
      return {
        data: { url: "https://files.example/invoice.pdf", expiresAt: "2099-01-01T00:00:00Z" },
      };
    });
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    renderWithProviders(<InvoicesScreen />);
    const list = await screen.findByRole("list", { name: "Hóa đơn của tôi" });
    expect(list).toHaveTextContent("547.560");
    expect(list).toHaveTextContent("10/11/2026");
    expect(within(list).getByRole("link", { name: /SO-20260907-000431/ })).toHaveAttribute(
      "href",
      `/account/orders/${invoice.orderId}?tab=invoices`,
    );
    await userEvent.setup().click(within(list).getByRole("button", { name: /^Tải PDF/ }));
    expect(get).toHaveBeenCalledWith(`/einvoices/me/${invoice.id}/files/PDF`);
    expect(open).toHaveBeenCalledWith(
      "https://files.example/invoice.pdf",
      "_blank",
      "noopener,noreferrer",
    );
  });

  it("accepts future contract statuses", () => {
    const row = createDefaultMockContractBook().list()[0]!;
    expect(
      customerContractSchema.parse({
        ...row,
        status: "FUTURE_STATUS",
        totalValue: row.totals.totalAmount,
      }).status,
    ).toBe("UNKNOWN");
  });
});
