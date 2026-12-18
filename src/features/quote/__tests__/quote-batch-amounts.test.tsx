import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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

// Pricing plan 2026-12-03 §2 (Q3) and §4: the shipping fee's detail and a carton surcharge, as the BE's
// customer copy of QuoteResponse carries them.
const roadDetail = {
  revision: 1,
  sent: true,
  policyId: "5a1e5f00-0000-4000-8000-000000000001",
  policyVersionNo: 3,
  status: "ROAD",
  km: 32.5,
  bandCode: "B2",
  bandChosenByHand: false,
  batches: [
    {
      batchNo: 1,
      volumeM3: 1.8,
      dropFee: 300000,
      volumeFee: 270000,
      extraKmFee: 0,
      subtotal: 570000,
      minimumApplied: false,
      fee: 570000,
    },
    {
      batchNo: 2,
      volumeM3: 0.6,
      dropFee: 300000,
      volumeFee: 90000,
      extraKmFee: 0,
      subtotal: 390000,
      minimumApplied: true,
      fee: 500000,
    },
  ],
  distanceFee: 1070000,
  shippingFee: 1070000,
  computedAt: "2026-12-03T02:00:00Z",
};

const surchargedQuote = (detail: Record<string, unknown> | null) => {
  const [line] = beSentQuote.lines;
  return {
    ...beSentQuote,
    lines: [
      {
        ...line,
        cartonSurchargePerCarton: 3000,
        cartonSurchargeReason: "Đóng thùng riêng theo yêu cầu",
      },
    ],
    fees: [
      ...beSentQuote.fees,
      {
        id: "5a1e2200-0000-4000-8000-000000000003",
        kind: "SHIPPING_FEE",
        amount: 1070000,
        taxRate: 8,
        tax: 85600,
      },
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
    ...(detail ? { shippingFeeDetail: detail } : {}),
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

const detailSection = async () => {
  const section = within(await screen.findByRole("region", { name: "Chi tiết phí vận chuyển" }));
  const trigger = section.queryByRole("button", { name: "Chi tiết" });
  if (trigger) {
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(section.queryByText("Phí đợt")).not.toBeInTheDocument();
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
  }
  return section;
};

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("QuoteDetailScreen — Chi tiết phí vận chuyển (pricing plan §2)", () => {
  it("shows the shipping fee as the binding figure, then distance, band and each batch", async () => {
    backend(surchargedQuote(roadDetail));
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const section = await detailSection();
    expect(section.getByText("Phí vận chuyển").nextElementSibling).toHaveTextContent(/1\.070\.000/);
    expect(section.getByText("32,5 km")).toBeInTheDocument();
    // UX round 3, K10: the band's internal code is not the customer's to read.
    expect(section.queryByText("B2")).not.toBeInTheDocument();
    expect(section.getByText("Đợt 1 · 1,8 m³")).toBeInTheDocument();
    expect(section.getByText("Đợt 2 · 0,6 m³")).toBeInTheDocument();
    expect(section.getAllByText("Phí điểm giao")).toHaveLength(2);
    expect(section.getByText("Áp mức phí tối thiểu")).toBeInTheDocument();
    expect(section.queryByText(/Phí đã chốt riêng/)).not.toBeInTheDocument();
  });

  it("says when Sales chose the band by hand, and when their fee differs from the policy's sum", async () => {
    backend(
      surchargedQuote({
        ...roadDetail,
        status: "BAND_BY_HAND",
        km: undefined,
        bandChosenByHand: true,
        shippingFee: 1100000,
      }),
    );
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const section = await detailSection();
    expect(section.getByText(/Giá theo khoảng cách/)).toBeInTheDocument();
    expect(section.queryByText(/km$/)).not.toBeInTheDocument();
    expect(section.getByText("Phí vận chuyển").nextElementSibling).toHaveTextContent(/1\.100\.000/);
    expect(section.getByText("Cộng theo bảng giá").nextElementSibling).toHaveTextContent(
      /1\.070\.000/,
    );
    expect(section.getByText(/Phí đã chốt riêng/)).toBeInTheDocument();
  });

  it.each([
    ["NO_ORIGIN", /Chưa chọn kho xuất/],
    ["NO_DESTINATION", /Chưa định vị địa chỉ giao/],
    ["UNAVAILABLE", /Chưa đo được quãng đường/],
    ["NOTHING_ESTIMABLE", /Chưa đo được thể tích/],
    ["SOMETHING_NEW", /Chưa có chi tiết cách tính/],
  ])("explains %s in one sentence, without figures", async (status, sentence) => {
    backend(
      surchargedQuote({
        revision: 1,
        sent: true,
        policyVersionNo: 3,
        status,
        bandChosenByHand: false,
      }),
    );
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const section = await detailSection();
    expect(section.getByText(sentence)).toBeInTheDocument();
    expect(section.queryByText(/₫/)).not.toBeInTheDocument();
  });

  it("says Sales are completing a carton's size (INCOMPLETE), names the SKUs and shows no figure", async () => {
    backend(
      surchargedQuote({
        revision: 1,
        sent: true,
        policyVersionNo: 3,
        status: "INCOMPLETE",
        bandChosenByHand: false,
        unmeasuredSkus: ["LY-GIAY-DEMO-12OZ-XANH"],
      }),
    );
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const section = await detailSection();
    expect(section.getByText(/Đang bổ sung kích thước thùng/)).toBeInTheDocument();
    expect(section.getByText(/LY-GIAY-DEMO-12OZ-XANH/)).toBeInTheDocument();
    expect(section.queryByText(/₫/)).not.toBeInTheDocument();
  });

  it("shows what each batch charges and explains the rounding up per carton (item 11)", async () => {
    backend(
      surchargedQuote({
        ...roadDetail,
        batches: roadDetail.batches.map((batch, index) => ({
          ...batch,
          chargedFee: index === 0 ? 570300 : 500100,
        })),
        shippingFee: 1070400,
        roundingDifference: 400,
      }),
    );
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const section = await detailSection();
    expect(section.getByText("Phí vận chuyển").nextElementSibling).toHaveTextContent(/1\.070\.400/);
    const charged = section.getAllByText("Bạn trả cho đợt này");
    expect(charged).toHaveLength(2);
    expect(charged[0]?.nextElementSibling).toHaveTextContent(/570\.300/);
    expect(section.getByText(/Làm tròn lên/)).toHaveTextContent(/400/);
    expect(section.queryByText(/Phí đã chốt riêng/)).not.toBeInTheDocument();
    expect(section.queryByText("B2")).not.toBeInTheDocument();
  });

  it("shows no section when the quote carries no detail", async () => {
    backend(surchargedQuote(null));
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    expect((await screen.findAllByText("Phụ phí theo thùng")).length).toBeGreaterThan(0);
    expect(
      screen.queryByRole("region", { name: "Chi tiết phí vận chuyển" }),
    ).not.toBeInTheDocument();
  });
});

describe("QuoteDetailScreen — carton surcharge (pricing plan §4)", () => {
  it("names the fee on its own and says per carton × cartons with its reason, on the line too", async () => {
    backend(surchargedQuote(roadDetail));
    renderWithProviders(<QuoteDetailScreen quoteId={quoteId} />);
    const lines = within(await screen.findByRole("region", { name: /Sản phẩm/ }));
    expect(
      lines.getByText(/^Phụ phí 3\.000\s₫\/thùng · Đóng thùng riêng theo yêu cầu$/),
    ).toBeInTheDocument();
    expect(lines.getByText("Phụ phí theo thùng")).toBeInTheDocument();
    expect(
      lines.getByText(/3\.000\s₫\/thùng × 60 thùng · Đóng thùng riêng theo yêu cầu/),
    ).toBeInTheDocument();
    expect(lines.queryByText("Phí khác")).not.toBeInTheDocument();

    // The acceptance's money breakdown: the surcharge by name, with how it was made.
    const accept = within(screen.getByRole("region", { name: "Chấp nhận báo giá" }));
    expect(accept.getByText("Phụ phí theo thùng")).toBeInTheDocument();
    expect(accept.getByText(/3\.000\s₫\/thùng × 60 thùng/)).toBeInTheDocument();
  });
});
