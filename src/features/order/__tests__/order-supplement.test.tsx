import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { amendmentContractNotice } from "../amendments";
import { contractStateMeta } from "../contract-labels";
import { ContractSigningActions } from "../components/contract-signing-actions";
import { ContractSigningError } from "../components/contract-signing-error";
import { OrderDetailScreen } from "../components/order-detail-screen";
import { contractDtoSchema } from "../contract-schemas";
import { describeSigningError } from "../contract-signing-rules";

import { beOrder, orderId } from "./fixtures";

// Flow audit 2026-12-03 §6: an order amended by a supplementary quote, and signing blocked while
// one is open.

vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

const BASE_ID = "5a1e0000-0000-4000-8000-0000000000b0";
const SUPPLEMENT_ID = "5a1e0000-0000-4000-8000-0000000000b1";

const sentContract = {
  id: "c0a70000-0000-4000-8000-000000000009",
  contractNumber: "HD-20260907-000431-1",
  orderId,
  orderNumber: beOrder.orderNumber,
  status: "SENT",
  totals: { netAmount: 469444, taxAmount: 37556, totalAmount: 507000 },
  canSign: true,
  canRequestChanges: true,
  signBy: "2099-12-31",
  version: 1,
};
const contract = contractDtoSchema.parse(sentContract);

const amendment = {
  supplementQuoteId: SUPPLEMENT_ID,
  supplementNumber: "QT-20261120-9001-BS1",
  contractRevision: 2,
  totalBefore: 507000,
  totalAfter: 650000,
  appliedAt: "2026-12-03T03:00:00Z",
};

const amendedOrder = {
  ...beOrder,
  sourceQuoteId: BASE_ID,
  sourceQuoteNumber: "QT-20261120-9001",
};

function backend({
  order,
  contract: shown,
  amendments = [],
  openSupplements = [],
}: {
  order: Record<string, unknown>;
  contract?: Record<string, unknown>;
  amendments?: unknown[];
  openSupplements?: unknown[];
}) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return {
        data: {
          roles: ["CUSTOMER"],
          permissions: ["sales-orders:READ", "sales-orders:UPDATE"],
          dataScope: "OWN",
        },
      };
    }
    if (url === `/orders/me/${orderId}`)
      return {
        data: {
          ...order,
          amendments,
          openSupplement: openSupplements[0]
            ? { ...openSupplements[0], quoteId: SUPPLEMENT_ID, visibleToCustomer: true }
            : null,
        },
      };
    if (url === `/orders/me/${orderId}/contract`) {
      if (shown) return { data: shown };
      throw new ApiError(404, "SALES_CONTRACT_NOT_FOUND", "none");
    }
    if (url === `/quotes/${BASE_ID}`) {
      return {
        data: {
          id: BASE_ID,
          quoteNumber: "QT-20261120-9001",
          supplement: { kind: "STANDARD", amendments },
        },
      };
    }
    if (url === "/quotes") {
      return {
        data: {
          items: openSupplements,
          page: 0,
          size: 20,
          totalElements: openSupplements.length,
          totalPages: 1,
          hasNext: false,
          hasPrevious: false,
        },
      };
    }
    throw new ApiError(404, "NOT_FOUND", `No fake route for ${url}`);
  });
}

beforeEach(() => signIn());
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("what the order page says about the contract after an amendment", () => {
  it("is being redrawn while the customer sees no contract or an older revision", () => {
    expect(amendmentContractNotice(amendment, null)).toBe(S.contractRevising(2));
    expect(amendmentContractNotice(amendment, { status: "SENT", revision: 1 })).toBe(
      S.contractRevising(2),
    );
    expect(amendmentContractNotice(amendment, { status: "CHANGES_REQUESTED", revision: 2 })).toBe(
      S.contractRevising(2),
    );
  });

  it("is sent again once the revision asked for reached the customer, and silent once signed", () => {
    expect(amendmentContractNotice(amendment, { status: "SENT", revision: 2 })).toBe(
      S.contractResent(2),
    );
    expect(amendmentContractNotice(amendment, { status: "SIGNED", revision: 2 })).toBeNull();
  });

  it("is left to the contract's own paper once that names the supplement it is redrawn for", () => {
    const redrawn = {
      status: "CHANGES_REQUESTED" as const,
      revision: 1,
      revisingFor: {
        supplementQuoteId: SUPPLEMENT_ID,
        supplementNumber: "QT-20261120-9001-BS1",
        revision: 2,
        appliedAt: "2026-11-20T03:00:00Z",
      },
    };
    expect(amendmentContractNotice(amendment, redrawn)).toBeNull();
    // Our doing: not "Đã yêu cầu chỉnh sửa", which says the customer asked for it.
    expect(contractStateMeta(redrawn).label).toBe("Đang soạn lại");
    expect(contractStateMeta({ status: "CHANGES_REQUESTED", revisingFor: null }).label).toBe(
      "Đã yêu cầu chỉnh sửa",
    );
  });
});

describe("signing while a supplementary quote is open", () => {
  it("words the BE's CONTRACT_SUPPLEMENT_OPEN with the supplement's number", () => {
    const refusal = new ApiError(409, "CONTRACT_SUPPLEMENT_OPEN", "open", [], undefined, {
      quoteNumber: "QT-20261120-9001-BS1",
    });
    expect(describeSigningError(refusal)).toBe(S.openHint("QT-20261120-9001-BS1"));
  });

  it("words CONTRACT_SUPPLEMENT_IN_PREPARATION without a number and offers the chat", () => {
    const refusal = new ApiError(409, "CONTRACT_SUPPLEMENT_IN_PREPARATION", "preparing", []);
    expect(describeSigningError(refusal)).toBe(S.inPreparation);
    expect(S.inPreparation).not.toMatch(/QT-/);

    renderWithProviders(<ContractSigningError error={refusal} orderId={orderId} />);
    expect(screen.getByRole("alert")).toHaveTextContent(S.inPreparation);
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toHaveAttribute(
      "href",
      `/chat/new?kind=ORDER&id=${orderId}`,
    );
  });

  it("offers no chat link for any other refusal", () => {
    const refusal = new ApiError(409, "CONTRACT_SUPPLEMENT_OPEN", "open", [], undefined, {
      quoteNumber: "QT-20261120-9001-BS1",
    });
    renderWithProviders(<ContractSigningError error={refusal} orderId={orderId} />);
    expect(screen.queryByRole("link", { name: "Chat tư vấn" })).not.toBeInTheDocument();
  });

  it("offers no signing and says why, with a link to the supplement", async () => {
    backend({ order: beOrder });
    renderWithProviders(
      <ContractSigningActions
        contract={contract}
        openSupplement={{
          quoteId: SUPPLEMENT_ID,
          quoteNumber: "QT-20261120-9001-BS1",
          visibleToCustomer: true,
        }}
      />,
    );

    expect(await screen.findByText(S.openHint("QT-20261120-9001-BS1"))).toBeInTheDocument();
    expect(screen.getByRole("link", { name: S.viewSupplement })).toHaveAttribute(
      "href",
      `/account/quotes/${SUPPLEMENT_ID}`,
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Yêu cầu sửa" })).toBeInTheDocument(),
    );
    expect(screen.queryByRole("button", { name: "Ký hợp đồng" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Tải lên bản đã ký" })).not.toBeInTheDocument();
  });
});

describe("OrderDetailScreen with a supplementary quote", () => {
  it("shows the amendment, its totals and that the contract is being redrawn", async () => {
    backend({ order: amendedOrder, amendments: [amendment] });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    // It stands under the contract it changed.
    await userEvent.setup().click(await screen.findByRole("tab", { name: "Hợp đồng" }));
    const card = within(await screen.findByRole("region", { name: S.amendedTitle }));
    expect(card.getByRole("link", { name: S.amendedBy("QT-20261120-9001-BS1") })).toHaveAttribute(
      "href",
      `/account/quotes/${SUPPLEMENT_ID}`,
    );
    // Said before and after, not only by a line through the first.
    const totals = card.getByText(new RegExp(`^${S.amendedTotals}`));
    expect(totals).toHaveTextContent(/507\.000.*650\.000/);
    expect(within(totals).getByLabelText(S.after)).toBeInTheDocument();
    expect(card.getByRole("status")).toHaveTextContent(S.contractRevising(2));
  });

  it("finds the open supplement of a sent contract and keeps signing back", async () => {
    const get = backend({
      order: amendedOrder,
      contract: sentContract,
      openSupplements: [{ id: SUPPLEMENT_ID, quoteNumber: "QT-20261120-9001-BS1", status: "SENT" }],
    });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    await userEvent.setup().click(await screen.findByRole("tab", { name: "Hợp đồng" }));
    expect(await screen.findByText(S.openHint("QT-20261120-9001-BS1"))).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).startsWith("/quotes"))).toBe(false);
    expect(screen.queryByRole("button", { name: /ký hợp đồng/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: S.amendedTitle })).not.toBeInTheDocument();
  });

  it("asks nothing about supplements for an order made from no quote", async () => {
    const get = backend({ order: beOrder, contract: sentContract });
    renderWithProviders(<OrderDetailScreen orderId={orderId} />);

    expect(await screen.findByRole("button", { name: "Xem và ký hợp đồng" })).toBeInTheDocument();
    expect(get.mock.calls.some(([url]) => String(url).startsWith("/quotes"))).toBe(false);
  });
});

it("shows the backend revisingFor notice without a signing action or quote search", async () => {
  const get = backend({
    order: amendedOrder,
    contract: {
      ...sentContract,
      status: "CHANGES_REQUESTED",
      canSign: false,
      revisingFor: {
        supplementQuoteId: SUPPLEMENT_ID,
        supplementNumber: "QT-20261120-9001-BS1",
        revision: 2,
        appliedAt: "2026-12-03T03:00:00Z",
      },
    },
  });
  renderWithProviders(<OrderDetailScreen orderId={orderId} />);
  await userEvent.setup().click(await screen.findByRole("tab", { name: "Hợp đồng" }));
  // Said once, on the contract's own paper.
  expect(await screen.findByText(`${S.revisingFor("QT-20261120-9001-BS1")}.`)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /ký hợp đồng/i })).not.toBeInTheDocument();
  expect(get.mock.calls.some(([url]) => String(url).startsWith("/quotes"))).toBe(false);
});
