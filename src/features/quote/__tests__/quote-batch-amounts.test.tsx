import { screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { PERM } from "@/lib/auth/permission-codes";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { QuoteDetailScreen } from "../components/quote-detail-screen";
import { beSentQuote, quoteId } from "./fixtures";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

// HOP-DONG-API 18/12 §6.7: a quote drawn from a pricing request - one price per line, its cartons per batch, the
// amounts per batch (indicative), a "Phụ phí" per carton, and no shipping fee (owner 18/12).
const batchAmounts = [
  {
    batchNo: 1,
    deliveryDate: "2099-12-09",
    cartons: 30,
    units: 30000,
    goods: 34500000,
    surcharge: 90000,
    plateFees: 1500000,
    tax: 2887200,
    total: 38977200,
    lines: [
      {
        lineNo: 1,
        sku: "LY-GIAY-DEMO-12OZ-XANH",
        cartons: 30,
        cartonPrice: 1150000,
        amount: 34500000,
      },
    ],
  },
  {
    batchNo: 2,
    cartons: 30,
    units: 30000,
    goods: 34500000,
    surcharge: 90000,
    plateFees: 0,
    tax: 2767200,
    total: 37357200,
    lines: [
      {
        lineNo: 1,
        sku: "LY-GIAY-DEMO-12OZ-XANH",
        cartons: 30,
        cartonPrice: 1150000,
        amount: 34500000,
      },
    ],
  },
];

const dealQuote = (extra: Record<string, unknown> = {}) => {
  const [line] = beSentQuote.lines;
  return {
    ...beSentQuote,
    lines: [
      {
        ...line,
        tiers: [{ minQuantity: 20, unitPrice: 1150 }],
        batchCartons: [30, 30],
        cartonSurchargePerCarton: 3000,
        cartonSurchargeReason: "Đóng thùng riêng theo yêu cầu",
      },
    ],
    fees: [
      ...beSentQuote.fees,
      {
        id: "5a1e2200-0000-4000-8000-000000000004",
        kind: "CARTON_SURCHARGE",
        sku: "LY-GIAY-DEMO-12OZ-XANH",
        amount: 180000,
        taxRate: 8,
        tax: 14400,
        reason: "Đóng thùng riêng theo yêu cầu",
        cartonSurchargePerCarton: 3000,
        cartons: 60,
      },
    ],
    batchAmounts,
    batchesFixed: true,
    ...extra,
  };
};

function backend(quote: Record<string, unknown>) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return {
        data: {
          roles: ["CUSTOMER"],
          permissions: [PERM.quotesRead, PERM.quotesApprove],
          dataScope: "OWN",
        },
      };
    }
    if (url === `/quotes/${quoteId}`) return { data: quote };
    throw new ApiError(404, "NOT_FOUND", `No fake route for ${url}`);
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("QuoteDetailScreen — amounts per delivery batch (HOP-DONG-API 18/12 §6.7)", () => {
  it("shows each batch, its date, surcharge, plate fee and total, marked indicative", async () => {
    backend(dealQuote());
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const table = within(await screen.findByRole("region", { name: "Giá trị theo đợt" }));
    expect(table.getByText("Dự kiến")).toBeInTheDocument();
    const rows = table.getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent(/Đợt 1/);
    expect(rows[1]).toHaveTextContent("09/12/2099");
    expect(rows[1]).toHaveTextContent(/1\.500\.000/);
    expect(rows[1]).toHaveTextContent(/38\.977\.200/);
    expect(rows[2]).toHaveTextContent(/Đợt 2/);
    expect(rows[2]).toHaveTextContent(/37\.357\.200/);
    expect(table.getByRole("columnheader", { name: "Phụ phí" })).toBeInTheDocument();
    expect(table.getByRole("columnheader", { name: "Phí khuôn" })).toBeInTheDocument();
  });

  it("shows no table while the BE sends no batch, and no shipping fee anywhere", async () => {
    backend(dealQuote({ batchAmounts: [] }));
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    await screen.findByRole("region", { name: /Sản phẩm/ });
    expect(screen.queryByRole("region", { name: "Giá trị theo đợt" })).not.toBeInTheDocument();
    expect(screen.queryByText(/vận chuyển/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Bậc giá" })).not.toBeInTheDocument();
  });

  it("still names an old quote's SHIPPING_FEE line, read only", async () => {
    backend(
      dealQuote({
        batchAmounts: [],
        fees: [
          ...beSentQuote.fees,
          {
            id: "5a1e2200-0000-4000-8000-000000000003",
            kind: "SHIPPING_FEE",
            amount: 1070000,
            taxRate: 8,
            tax: 85600,
          },
        ],
      }),
    );
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const lines = within(await screen.findByRole("region", { name: /Sản phẩm/ }));
    expect(lines.getByText("Phí vận chuyển")).toBeInTheDocument();
    expect(lines.queryByText("Phí khác")).not.toBeInTheDocument();
  });
});

describe('QuoteDetailScreen — carton surcharge, "Phụ phí" (pricing plan §4, label 18/12)', () => {
  it("names the fee on its own and says per carton × cartons with its reason, on the line too", async () => {
    backend(dealQuote());
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const lines = within(await screen.findByRole("region", { name: /Sản phẩm/ }));
    expect(
      lines.getByText(/^Phụ phí 3\.000\s₫\/thùng · Đóng thùng riêng theo yêu cầu$/),
    ).toBeInTheDocument();
    expect(lines.getByText("Phụ phí", { selector: "p" })).toBeInTheDocument();
    expect(
      lines.getByText(/3\.000\s₫\/thùng × 60 thùng · Đóng thùng riêng theo yêu cầu/),
    ).toBeInTheDocument();
    expect(lines.queryByText("Phụ phí theo thùng")).not.toBeInTheDocument();
    expect(lines.queryByText("Phí khác")).not.toBeInTheDocument();

    // The slip beside it: the same fee by its name, how it was made is said on the line.
    const slip = within(screen.getByRole("region", { name: "Tổng báo giá" }));
    expect(slip.getByText("Phụ phí", { selector: "dt" }).nextElementSibling).toHaveTextContent(
      /180\.000/,
    );
    expect(slip.queryByText(/60 thùng/)).not.toBeInTheDocument();
  });
});
