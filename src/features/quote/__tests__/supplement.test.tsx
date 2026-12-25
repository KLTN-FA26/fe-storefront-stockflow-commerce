import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { PERM } from "@/lib/auth/permission-codes";
import { baseQuoteNumberOf } from "@/lib/domain/quote-supplement";
import { renderWithProviders, signIn, signOut } from "@/test/render";

import { QuoteDetailScreen } from "../components/quote-detail-screen";
import { QuotesScreen } from "../components/quotes-screen";
import { quoteDtoSchema } from "../schemas";
import { lineChange, supplementTotals, totalsWords } from "../supplement";

import { bePage, beQuoteRow, beSentQuote, beTwoLineQuote, cupLineId } from "./fixtures";

// Flow audit 2026-12-03 §6: a supplementary quote QT-…-BSn reads as a change of its order.

vi.mock("next/navigation", () => ({
  notFound: vi.fn(),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

const BASE_ID = "5a1e0000-0000-4000-8000-0000000000b0";
const SUPPLEMENT_ID = "5a1e0000-0000-4000-8000-0000000000b1";
const ORDER_ID = "5a1e4400-0000-4000-8000-000000000001";
const REMOVED_LINE = "5a1e5500-0000-4000-8000-000000000009";
const REQUEST_ID = "5a1e6600-0000-4000-8000-000000000001";

const baseQuote = {
  ...beSentQuote,
  id: BASE_ID,
  quoteNumber: "QT-20261120-9001",
  status: "CONVERTED",
  convertedOrder: {
    orderId: ORDER_ID,
    orderNumber: "SO-20261121-0007",
    status: "DRAFT",
    total: 76140000,
  },
  supplement: { kind: "STANDARD", amendments: [] },
};

/** The cup kept at a new count and price, the lid added, a straw line removed. */
const supplementQuote = {
  ...beTwoLineQuote,
  id: SUPPLEMENT_ID,
  quoteNumber: "QT-20261120-9001-BS1",
  lines: beTwoLineQuote.lines.map((line) => ({
    ...line,
    amendment:
      line.id === cupLineId
        ? { role: "CHANGE", cartonsBefore: 40, unitPriceBefore: 1250 }
        : { role: "ADD" },
  })),
  removals: [
    {
      orderLineId: REMOVED_LINE,
      sku: "ONG-HUT-DEMO",
      cartonsBefore: 10,
      unitPriceBefore: 90,
      plateFeeRemoved: true,
    },
  ],

  supplement: {
    kind: "SUPPLEMENT",
    baseQuoteId: BASE_ID,
    amendsOrderId: ORDER_ID,
    amendsOrderNumber: "SO-20261121-0007",
    baseQuoteNumber: "QT-20261120-9001",
    supplementNo: 1,
    orderTotalBefore: 55000000,
    shippingFeeBefore: 1200000,
  },
};

let permissions: string[];

function backend(routes: Record<string, unknown>) {
  return vi.spyOn(api, "get").mockImplementation(async (url: string) => {
    if (url === "/identity/me/permissions") {
      return { data: { roles: ["CUSTOMER"], permissions, dataScope: "OWN" } };
    }
    if (url in routes) return { data: routes[url] };
    throw new ApiError(404, "NOT_FOUND", `No fake route for ${url}`);
  });
}

beforeEach(() => {
  signIn();
  permissions = [PERM.quotesRead, PERM.quotesApprove, PERM.designQuoteRequest];
});
afterEach(() => {
  vi.restoreAllMocks();
  signOut();
});

describe("supplement rules", () => {
  it("reads the base number of a supplement and nothing for a plain quote", () => {
    expect(baseQuoteNumberOf("QT-20261120-9001-BS2")).toBe("QT-20261120-9001");
    expect(baseQuoteNumberOf("QT-20261120-9001")).toBeNull();
  });

  it("gives every line its change with what was before, and the order's total before", () => {
    const quote = quoteDtoSchema.parse(supplementQuote);
    expect(quote.lines.map((line) => [line.sku, lineChange(quote, line)])).toEqual([
      ["LY-GIAY-DEMO-12OZ-XANH", { change: "CHANGE", cartonsBefore: 40, unitPriceBefore: 1250 }],
      ["NAP-LY-DEMO-90-TRANG", { change: "ADD", cartonsBefore: null, unitPriceBefore: null }],
    ]);
    expect(supplementTotals(quote, null)).toMatchObject({
      totalBefore: 55000000,
      shippingBefore: 1200000,
    });
  });

  it("says what the supplement adds to the order or takes off it, and nothing where that is not known", () => {
    const totals = { totalBefore: 100, totalAfter: 150, shippingBefore: null, shippingAfter: null };
    const plain = (text: string | null) => text?.replace(/\s/g, " ");
    expect(plain(totalsWords(totals))).toBe("Thêm 50 ₫, tổng đơn 150 ₫");
    expect(plain(totalsWords({ ...totals, totalAfter: 80 }))).toBe("Bớt 20 ₫, tổng đơn 80 ₫");
    expect(totalsWords({ ...totals, totalBefore: null })).toBeNull();
    expect(totalsWords({ ...totals, totalAfter: 100 })).toBeNull();
  });

  it("takes the totals of the amendment once the supplement was applied", () => {
    const quote = quoteDtoSchema.parse(supplementQuote);
    const applied = {
      supplementQuoteId: SUPPLEMENT_ID,
      quoteNumber: "QT-20261120-9001-BS1",
      totalBefore: 50000000,
      totalAfter: 80000000,
    };
    expect(supplementTotals(quote, applied)).toMatchObject({
      totalBefore: 50000000,
      totalAfter: 80000000,
    });
  });
});

describe("a supplementary quote's page", () => {
  it("is one list of the order's goods, each with what was before, and the totals on the slip", async () => {
    backend({ [`/quotes/${SUPPLEMENT_ID}`]: supplementQuote, [`/quotes/${BASE_ID}`]: baseQuote });
    renderWithProviders(<QuoteDetailScreen quoteId={SUPPLEMENT_ID} />);

    expect(await screen.findByText(/Bổ sung cho đơn SO-20261121-0007/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent("SO-20261121-0007");
    expect(screen.getByRole("link", { name: /Báo giá gốc QT-20261120-9001/ })).toHaveAttribute(
      "href",
      `/account/quotes/${BASE_ID}`,
    );
    const [cup, lid, straw] = within(
      screen.getByRole("list", { name: "Các mặt hàng" }),
    ).getAllByRole("listitem");
    expect(cup).toHaveTextContent(/Trước đó 40 thùng\s*60 thùng/);
    expect(within(cup!).getByText("40 thùng").closest("s")).toBeInTheDocument();
    expect(lid).toHaveTextContent("Thêm mới");
    expect(straw).toHaveTextContent(/ONG-HUT-DEMO/);
    expect(straw).toHaveTextContent("Bỏ khỏi đơn");
    expect(straw).toHaveTextContent("Phí khuôn của mã này bỏ theo.");
    expect(within(straw!).getByText("10 thùng").closest("s")).toBeInTheDocument();
    const slip = within(screen.getByRole("region", { name: "Tổng báo giá" }));
    expect(slip.getByText("Tổng đơn trước đó").nextElementSibling).toHaveTextContent(
      /55\.000\.000/,
    );
    // 18/12: no shipping fee on the supplement, so no shipping row.
    expect(slip.queryByText("Phí vận chuyển trước đó")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Trả lời báo giá" })).toHaveTextContent(
      /^(Thêm|Bớt) .*, tổng đơn /,
    );
  });

  it("says accepting revises the contract and sends it again for signing", async () => {
    backend({ [`/quotes/${SUPPLEMENT_ID}`]: supplementQuote, [`/quotes/${BASE_ID}`]: baseQuote });
    const user = userEvent.setup();
    renderWithProviders(<QuoteDetailScreen quoteId={SUPPLEMENT_ID} />);

    const effect = S.acceptEffect("SO-20261121-0007");
    await user.click(await screen.findByRole("button", { name: "Chấp nhận báo giá" }));
    expect(await screen.findByRole("dialog")).toHaveTextContent(effect);
  });

  it("lists on the base quote the supplements applied to its order", async () => {
    backend({
      [`/quotes/${BASE_ID}`]: {
        ...baseQuote,
        supplement: {
          kind: "STANDARD",
          amendments: [
            {
              supplementQuoteId: SUPPLEMENT_ID,
              quoteNumber: "QT-20261120-9001-BS1",
              contractRevision: 2,
              totalBefore: 76140000,
              totalAfter: 90000000,
            },
          ],
        },
      },
    });
    renderWithProviders(<QuoteDetailScreen quoteId={BASE_ID} />);

    const amended = within(await screen.findByRole("region", { name: S.amendedTitle }));
    expect(amended.getByText(S.amendedBy("QT-20261120-9001-BS1"))).toBeInTheDocument();
    expect(amended.getByText(/90\.000\.000/)).toBeInTheDocument();
  });
});

describe("a merge ask waiting on the quote", () => {
  it("says 'Chờ Sale thêm vào QT-…' with the designs asked and offers the withdrawal", async () => {
    const quote = { ...beSentQuote, id: BASE_ID, status: "CHANGES_REQUESTED" };
    backend({
      [`/quotes/${BASE_ID}`]: quote,
      [`/design-projects/${beSentQuote.projectId}/quote-requests`]: [
        {
          id: REQUEST_ID,
          projectId: beSentQuote.projectId,
          status: "OPEN",
          lines: [{ designId: "5a1e7700-0000-4000-8000-000000000001", designName: "Ly B" }],
          merge: { quoteId: BASE_ID, quoteNumber: "QT-20261120-9001", state: "PENDING" },
        },
      ],
    });
    renderWithProviders(<QuoteDetailScreen quoteId={BASE_ID} />);

    const notice = within(await screen.findByRole("region", { name: M.onQuoteWaiting }));
    expect(notice.getByText(M.waiting("QT-20261120-9001"))).toBeInTheDocument();
    expect(notice.getByText("Ly B")).toBeInTheDocument();
    expect(notice.getByRole("button", { name: M.withdraw })).toBeInTheDocument();
  });

  it("shows nothing when no ask waits on this quote", async () => {
    backend({
      [`/quotes/${BASE_ID}`]: { ...beSentQuote, id: BASE_ID },
      [`/design-projects/${beSentQuote.projectId}/quote-requests`]: [],
    });
    renderWithProviders(<QuoteDetailScreen quoteId={BASE_ID} />);
    await screen.findAllByText("QT-20261120-9001");
    expect(screen.queryByRole("region", { name: M.onQuoteWaiting })).not.toBeInTheDocument();
  });
});

const rowOf = async (number: string) =>
  (await screen.findByRole("link", { name: new RegExp(`Xem báo giá ${number}$`) })).closest(
    "article",
  )!;

describe("the quote list", () => {
  it("links a supplement to its base quote", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: bePage([
        {
          ...beQuoteRow,
          id: SUPPLEMENT_ID,
          quoteNumber: "QT-20261120-9001-BS1",
          kind: "SUPPLEMENT",
          baseQuoteId: BASE_ID,
        },
        { ...beQuoteRow, id: BASE_ID, status: "CONVERTED" },
      ]),
    });
    renderWithProviders(<QuotesScreen />);

    const card = await rowOf("QT-20261120-9001-BS1");
    expect(within(card).getByRole("link", { name: S.listOf("QT-20261120-9001") })).toHaveAttribute(
      "href",
      `/account/quotes/${BASE_ID}`,
    );
  });

  it("links to the base quote even when it is not on the page", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: bePage([
        {
          ...beQuoteRow,
          id: SUPPLEMENT_ID,
          quoteNumber: "QT-20261120-9001-BS1",
          kind: "SUPPLEMENT",
          baseQuoteId: BASE_ID,
        },
      ]),
    });
    renderWithProviders(<QuotesScreen />);

    const card = await rowOf("QT-20261120-9001-BS1");
    expect(within(card).getByText(S.listOf("QT-20261120-9001"))).toBeInTheDocument();
    expect(
      within(card).queryByRole("link", { name: S.listOf("QT-20261120-9001") }),
    ).toHaveAttribute("href", `/account/quotes/${BASE_ID}`);
  });
});

describe("an accepted supplement reads as applied to its order, not as an order made", () => {
  it("says 'Đã áp dụng vào đơn' on its page", async () => {
    backend({
      [`/quotes/${SUPPLEMENT_ID}`]: { ...supplementQuote, status: "CONVERTED" },
      [`/quotes/${BASE_ID}`]: baseQuote,
    });
    renderWithProviders(<QuoteDetailScreen quoteId={SUPPLEMENT_ID} />);

    const heading = await screen.findByRole("heading", { level: 1 });
    expect(within(heading.parentElement!).getByText(S.appliedStatus)).toBeInTheDocument();
    expect(within(heading.parentElement!).queryByText("Đã tạo đơn")).not.toBeInTheDocument();
  });

  it("says 'Đã áp dụng vào đơn' in the list, while the base quote still says 'Đã tạo đơn'", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: bePage([
        {
          ...beQuoteRow,
          id: SUPPLEMENT_ID,
          quoteNumber: "QT-20261120-9001-BS1",
          kind: "SUPPLEMENT",
          baseQuoteId: BASE_ID,
          status: "CONVERTED",
          convertedOrderId: ORDER_ID,
          convertedOrderNumber: "SO-20261121-0007",
        },
        { ...beQuoteRow, id: BASE_ID, status: "CONVERTED" },
      ]),
    });
    renderWithProviders(<QuotesScreen />);

    const supplement = await rowOf("QT-20261120-9001-BS1");
    expect(within(supplement).getByText(S.appliedStatus)).toBeInTheDocument();
    expect(
      within(supplement).getByRole("link", { name: "Xem đơn SO-20261121-0007" }),
    ).toHaveAttribute("href", `/account/orders/${ORDER_ID}`);
    expect(within(supplement).queryByText("Đã tạo đơn")).not.toBeInTheDocument();
    expect(screen.getByText("Đã tạo đơn")).toBeInTheDocument();
  });
});

it("reads line amendment and top-level removals only, ignoring stale supplement facts", () => {
  const quote = quoteDtoSchema.parse({
    ...supplementQuote,
    supplement: {
      ...supplementQuote.supplement,
      lines: [{ lineId: cupLineId, sku: "stale", role: "KEEP", cartonsBefore: 999 }],
      removals: [{ orderLineId: REMOVED_LINE, sku: "stale", cartonsBefore: 999 }],
    },
  });
  expect(quote.lines.map((line) => lineChange(quote, line))[0]).toMatchObject({
    change: "CHANGE",
    cartonsBefore: 40,
  });
  expect(quote.removals.map(({ sku }) => sku)).toEqual(["ONG-HUT-DEMO"]);
  const noMetadata = quoteDtoSchema.parse({
    ...supplementQuote,
    lines: beTwoLineQuote.lines,
    removals: null,
  });
  expect(noMetadata.lines.every((line) => lineChange(noMetadata, line)?.change === "UNKNOWN")).toBe(
    true,
  );
});
