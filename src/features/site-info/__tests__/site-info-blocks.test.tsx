import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_FACTS, MOCK_SELLER_PROFILE } from "@/lib/api/mock-site-info";

import {
  PrintComparisonLive,
  PrintMatrixLive,
  ProductTypeFactsLive,
} from "../components/print-live";
import {
  FooterLegalLive,
  SellerAddressLive,
  SellerContactsLive,
  SellerDetailsLive,
  SellerPhoneLive,
} from "../components/seller-live";
import { printFactsDtoSchema, sellerProfileDtoSchema } from "../schemas";

/**
 * The blocks as the browser draws them: while its read runs, when that failed, with an answer. What the server draws,
 * from the same views, and when it leaves a block to the browser: site-info-server.test.tsx.
 */
const state = vi.hoisted(() => ({
  seller: undefined as unknown,
  facts: undefined as unknown,
  /** The first call has not answered yet. */
  pending: false,
  refetch: vi.fn(),
}));

vi.mock("../queries", () => ({
  useSellerProfile: () => ({
    data: state.seller,
    isPending: state.pending,
    refetch: state.refetch,
  }),
  usePrintFacts: () => ({ data: state.facts, isPending: state.pending, refetch: state.refetch }),
}));

afterEach(() => {
  state.seller = undefined;
  state.facts = undefined;
  state.pending = false;
  state.refetch.mockClear();
});

const BLOCKS = [
  { name: "SellerDetails", Block: SellerDetailsLive },
  { name: "SellerContacts", Block: SellerContactsLive },
  { name: "PrintComparison", Block: PrintComparisonLive },
  { name: "PrintMatrix", Block: PrintMatrixLive },
];

describe.each(BLOCKS)("$name without its data", ({ Block }) => {
  it("holds its place while the call runs", () => {
    state.pending = true;
    const { container } = render(<Block />);
    // Said in a line, or by the name of the bars that stand for the lines to come.
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(container.innerHTML).toContain("Đang tải");
    expect(screen.queryByText(/Chưa tải được/)).not.toBeInTheDocument();
  });

  it("says so when the call failed, shows no figure and can be tried again", async () => {
    render(<Block />);
    expect(screen.getByRole("status")).toHaveTextContent(/^Chưa tải được/);
    expect(screen.queryByText(/Từ [\d.]+ cái/)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Tải lại" }));
    expect(state.refetch).toHaveBeenCalledOnce();
  });
});

describe("seller blocks", () => {
  it("name no company in the footer until the back end does", () => {
    const { rerender } = render(<FooterLegalLive />);
    expect(screen.getByText(/^Chưa tải được thông tin pháp nhân/)).toBeInTheDocument();
    state.pending = true;
    rerender(<FooterLegalLive />);
    expect(screen.getByText("Đang tải thông tin pháp nhân.")).toBeInTheDocument();
    state.pending = false;
    state.seller = sellerProfileDtoSchema.parse({ taxCode: "0312345678" });
    rerender(<FooterLegalLive />);
    expect(screen.queryByText("0312345678")).not.toBeInTheDocument();
  });

  it("show the company and only the rows it has", () => {
    state.seller = sellerProfileDtoSchema.parse(MOCK_SELLER_PROFILE);
    render(<SellerDetailsLive />);
    expect(screen.getByText(MOCK_SELLER_PROFILE.legalName)).toBeInTheDocument();
    expect(screen.getByText("Mã số thuế")).toBeInTheDocument();
    expect(screen.queryByText("Hotline")).not.toBeInTheDocument();
  });

  it("set the telephone apart from the other channels, each a link where it can be one", () => {
    state.seller = sellerProfileDtoSchema.parse({
      ...MOCK_SELLER_PROFILE,
      supportZalo: "0901 234 567",
      supportEmail: "hotro@example.test",
    });
    render(<SellerContactsLive />);
    expect(screen.getByRole("link", { name: /^Điện thoại:\s*\(028\) 3765 0000$/ })).toHaveAttribute(
      "href",
      "tel:02837650000",
    );
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
      "Zalo: ",
      "Email hỗ trợ: ",
    ]);
    expect(screen.getByRole("link", { name: "hotro@example.test" })).toBeInTheDocument();
  });

  it("say there is no phone when the company has set none, and give no address it has not", () => {
    state.seller = sellerProfileDtoSchema.parse({ legalName: "Công ty A" });
    render(<SellerContactsLive />);
    expect(screen.getByText("Hiện chưa có số điện thoại chung.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(render(<SellerAddressLive />).container).toBeEmptyDOMElement();
  });
});

describe("SellerPhone (inside a sentence)", () => {
  it("is the number itself, to be called; without one it leads to the contact page", () => {
    state.seller = sellerProfileDtoSchema.parse(MOCK_SELLER_PROFILE);
    const { rerender } = render(<SellerPhoneLive />);
    expect(screen.getByRole("link", { name: "(028) 3765 0000" })).toHaveAttribute(
      "href",
      "tel:02837650000",
    );
    state.seller = sellerProfileDtoSchema.parse({ legalName: "Công ty A" });
    rerender(<SellerPhoneLive />);
    expect(screen.getByRole("link", { name: "số điện thoại ở trang Liên hệ" })).toHaveAttribute(
      "href",
      "/lien-he",
    );
  });
});

describe("print sections", () => {
  it("still tell the methods apart in words when the figures are missing", () => {
    render(<PrintComparisonLive />);
    expect(screen.getByRole("columnheader", { name: "In lụa" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Cách in" })).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "Mực trắng" })).not.toBeInTheDocument();
  });

  it("compare the methods the configuration has, leaving out a row no method fills", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    const { container } = render(<PrintComparisonLive />);
    expect(screen.getByRole("rowheader", { name: "Mực trắng" })).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "Ghi chú" })).not.toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Nên đặt từ 1.000 cái" })).toBeInTheDocument();
    expect(container.querySelector("#so-luong")).toHaveTextContent("Nên đặt từ 1.000 cái");
    expect(screen.getByText("In khoảng 5 ngày làm việc")).toBeInTheDocument();
  });

  it("show a method the page has no words for by its figures", () => {
    state.facts = printFactsDtoSchema.parse({
      productTypes: [],
      methods: [{ code: "UV", name: "In UV", maxColours: 4, offers: [] }],
    });
    render(<PrintComparisonLive />);
    expect(screen.getByRole("columnheader", { name: "In UV" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Tối đa 4 màu" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "In lụa" })).not.toBeInTheDocument();
  });
});

describe("ProductTypeFacts (products page)", () => {
  const offer = (productTypeCode: string) => ({ productTypeCode, layout: "ONE_SIDE" });
  const facts = (flexo: unknown[]) =>
    printFactsDtoSchema.parse({
      productTypes: [
        { code: "BAG_KRAFT_BROWN", name: "Túi kraft nâu", templates: [] },
        { code: "BAG_KRAFT_WHITE", name: "Túi kraft trắng", templates: [] },
      ],
      methods: [
        {
          code: "SCREEN",
          name: "In lụa",
          minOrderQuantity: 1000,
          leadTimeDays: 5,
          offers: [offer("BAG_KRAFT_BROWN"), offer("BAG_KRAFT_WHITE")],
        },
        { code: "FLEXO", name: "In flexo", minOrderQuantity: 5000, offers: flexo },
      ],
    });
  const both = <ProductTypeFactsLive code="BAG_KRAFT_BROWN BAG_KRAFT_WHITE" />;

  it("says once what both products of a window are printed by", () => {
    state.facts = facts([offer("BAG_KRAFT_BROWN"), offer("BAG_KRAFT_WHITE")]);
    render(both);
    expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "In lụa",
      "In flexo",
    ]);
    expect(screen.getByRole("row", { name: /^Số lượng nên đặt/ })).toHaveTextContent(
      "Từ 1.000 cáiTừ 5.000 cái",
    );
    expect(screen.getByRole("row", { name: /^Thời gian in/ })).toHaveTextContent(
      "Khoảng 5 ngày làm việc",
    );
  });

  it("says where on the product each method prints, and of the white ink only where they differ in it", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    const { rerender } = render(<ProductTypeFactsLive code="CUP_PAPER_WHITE CUP_KRAFT" />);
    const cells = (row: RegExp) =>
      within(screen.getByRole("row", { name: row }))
        .getAllByRole("cell")
        .map((cell) => cell.textContent);
    expect(cells(/^Vùng in/)).toEqual(["Một mặt", "Quấn quanh thân", "Quấn quanh thân"]);
    expect(cells(/^Mực in/)).toEqual(["Có mực trắng", "Không có mực trắng", "Có mực trắng"]);
    rerender(<ProductTypeFactsLive code="CUP_PET CUP_PP" />);
    expect(cells(/^Vùng in/)).toEqual([
      "Một mặt, hai mặt, quấn quanh thân",
      "Hai mặt, quấn quanh thân",
    ]);
    expect(screen.queryByRole("rowheader", { name: "Mực in" })).not.toBeInTheDocument();
  });

  it("says it under each of them where they differ", () => {
    state.facts = facts([offer("BAG_KRAFT_WHITE")]);
    render(both);
    // One table, so that their figures stand on the same lines: the brown bag's one method, then the white bag's two.
    expect(screen.getAllByRole("columnheader").map((head) => head.textContent)).toEqual([
      "In lụa",
      "In lụa",
      "In flexo",
    ]);
    const row = screen.getByRole("row", { name: /^Số lượng nên đặt/ });
    expect(
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["Từ 1.000 cái", "Từ 1.000 cái", "Từ 5.000 cái"]);
  });

  it("says so when the call failed or does not know a product", () => {
    const { rerender } = render(both);
    expect(screen.getByText(/^Chưa tải được số liệu công nghệ in/)).toBeInTheDocument();
    state.facts = facts([]);
    rerender(<ProductTypeFactsLive code="BAG_KRAFT_BROWN NOPE" />);
    expect(screen.getByText(/^Chưa tải được số liệu công nghệ in/)).toBeInTheDocument();
  });
});
