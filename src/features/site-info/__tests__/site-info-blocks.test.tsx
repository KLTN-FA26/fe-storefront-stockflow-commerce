import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_FACTS, MOCK_SELLER_PROFILE } from "@/lib/api/mock-site-info";

import { FooterLegalBlock, SellerContacts, SellerDetails } from "../components/seller-blocks";
import { PrintComparison, PrintMatrix, ProductTypes } from "../components/print-sections";
import { ProductTypeFacts } from "../components/product-facts";
import { ProductPrintTerms } from "../components/product-print-terms";
import { printFactsDtoSchema, sellerProfileDtoSchema } from "../schemas";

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
  { name: "SellerDetails", Block: SellerDetails },
  { name: "SellerContacts", Block: SellerContacts },
  { name: "PrintComparison", Block: PrintComparison },
  { name: "PrintMatrix", Block: PrintMatrix },
  { name: "ProductTypes", Block: ProductTypes },
];

describe.each(BLOCKS)("$name without its data", ({ Block }) => {
  it("holds its place while the call runs", () => {
    state.pending = true;
    render(<Block />);
    expect(screen.getByRole("status", { name: /^Đang tải/ })).toBeInTheDocument();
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
    const { rerender } = render(<FooterLegalBlock />);
    expect(screen.getByText(/^Chưa tải được thông tin pháp nhân/)).toBeInTheDocument();
    state.pending = true;
    rerender(<FooterLegalBlock />);
    expect(screen.getByText("Đang tải thông tin pháp nhân.")).toBeInTheDocument();
    state.pending = false;
    state.seller = sellerProfileDtoSchema.parse({ taxCode: "0312345678" });
    rerender(<FooterLegalBlock />);
    expect(screen.queryByText("0312345678")).not.toBeInTheDocument();
  });

  it("show the company and only the rows it has", () => {
    state.seller = sellerProfileDtoSchema.parse(MOCK_SELLER_PROFILE);
    render(<SellerDetails />);
    expect(screen.getByText(MOCK_SELLER_PROFILE.legalName)).toBeInTheDocument();
    expect(screen.getByText("Mã số thuế")).toBeInTheDocument();
    expect(screen.queryByText("Hotline")).not.toBeInTheDocument();
  });

  it("say there is no phone or e-mail when the company has set none", () => {
    state.seller = sellerProfileDtoSchema.parse({ legalName: "Công ty A" });
    render(<SellerContacts />);
    expect(screen.getByText(/^Hiện chưa có số điện thoại và email chung/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});

describe("print sections", () => {
  it("still tell the methods apart in words when the figures are missing", () => {
    render(<PrintComparison />);
    expect(screen.getByRole("columnheader", { name: "In lụa" })).toBeInTheDocument();
    expect(screen.getByRole("rowheader", { name: "Nguyên lý in" })).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "Mực trắng" })).not.toBeInTheDocument();
  });

  it("compare the methods the configuration has, leaving out a row no method fills", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    const { container } = render(<PrintComparison />);
    expect(screen.getByRole("rowheader", { name: "Mực trắng" })).toBeInTheDocument();
    expect(screen.queryByRole("rowheader", { name: "Ghi chú" })).not.toBeInTheDocument();
    expect(screen.getByText("Từ 1.000 cái")).toBeInTheDocument();
    expect(container.querySelector("#so-luong")).toHaveTextContent("Từ 1.000 cái");
  });

  it("show a method the page has no words for by its figures", () => {
    state.facts = printFactsDtoSchema.parse({
      productTypes: [],
      methods: [{ code: "UV", name: "In UV", maxColours: 4, offers: [] }],
    });
    render(<PrintComparison />);
    expect(screen.getByRole("columnheader", { name: "In UV" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "4" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "In lụa" })).not.toBeInTheDocument();
  });

  it("list the product types with the methods that print them", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    render(<ProductTypes />);
    expect(screen.getAllByRole("cell", { name: "In lụa, in offset khô" })).toHaveLength(2);
  });
});

describe("ProductTypeFacts (products page)", () => {
  const facts = (templates: unknown[]) =>
    printFactsDtoSchema.parse({
      productTypes: [{ code: "CUP_PP", name: "Ly nhựa PP", templates }],
      methods: [
        {
          code: "SCREEN",
          name: "In lụa",
          minOrderQuantity: 1000,
          offers: [{ productTypeCode: "CUP_PP", layout: "ONE_SIDE" }],
        },
        { code: "OFFSET", name: "In offset", offers: [] },
      ],
    });

  it("lists the methods that print the product and each size once", () => {
    state.facts = facts([
      { variantName: "12 oz" },
      { variantName: "12 oz" },
      { variantName: "16 oz" },
    ]);
    render(<ProductTypeFacts code="CUP_PP" />);
    expect(screen.getByRole("listitem")).toHaveTextContent("In lụaTừ 1.000 cái");
    expect(screen.getByText("12 oz, 16 oz")).toBeInTheDocument();
  });

  it("leaves the sizes out when no template is published", () => {
    state.facts = facts([]);
    render(<ProductTypeFacts code="CUP_PP" />);
    expect(screen.queryByText("Kích cỡ đã có khuôn")).not.toBeInTheDocument();
  });

  it("says so when the call failed or does not know the product", () => {
    const { rerender } = render(<ProductTypeFacts code="CUP_PP" />);
    expect(screen.getByText(/^Chưa tải được công nghệ in của sản phẩm này/)).toBeInTheDocument();
    state.facts = facts([]);
    rerender(<ProductTypeFacts code="NOPE" />);
    expect(screen.getByText(/^Chưa tải được công nghệ in của sản phẩm này/)).toBeInTheDocument();
  });
});

describe("ProductPrintTerms (product page)", () => {
  it("lists only the product's methods, with their minimum and time, labelled indicative", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    render(<ProductPrintTerms methodCodes={["SCREEN", "SCREEN", "OFFSET"]} />);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows.map((row) => row.querySelector("th")?.textContent)).toEqual([
      "In lụa",
      "In offset",
    ]);
    expect(screen.getByText(/Số liệu tham khảo của từng công nghệ in/)).toBeInTheDocument();
    expect(screen.getAllByText(/^Từ .* cái$/).length).toBeGreaterThan(0);
  });

  it("draws nothing without methods, without facts, or when the methods have no figure", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    expect(render(<ProductPrintTerms methodCodes={undefined} />).container).toBeEmptyDOMElement();
    expect(render(<ProductPrintTerms methodCodes={["NOPE"]} />).container).toBeEmptyDOMElement();
    state.facts = undefined;
    expect(render(<ProductPrintTerms methodCodes={["SCREEN"]} />).container).toBeEmptyDOMElement();
  });
});
