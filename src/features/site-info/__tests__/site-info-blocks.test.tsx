import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_FACTS, MOCK_SELLER_PROFILE } from "@/lib/api/mock-site-info";

import { FooterLegalBlock, SellerSection } from "../components/seller-blocks";
import {
  PrintMethodsSection,
  PrintMinimumsSection,
  ProductTypesSection,
} from "../components/print-sections";
import { ProductPrintTerms } from "../components/product-print-terms";
import { printFactsDtoSchema, sellerProfileDtoSchema } from "../schemas";

const state = vi.hoisted(() => ({
  seller: undefined as unknown,
  facts: undefined as unknown,
}));

vi.mock("../queries", () => ({
  useSellerProfile: () => ({ data: state.seller }),
  usePrintFacts: () => ({ data: state.facts }),
}));

afterEach(() => {
  state.seller = undefined;
  state.facts = undefined;
});

describe("seller blocks", () => {
  it("draw nothing while the call failed or gave no name", () => {
    const { container } = render(
      <>
        <FooterLegalBlock />
        <SellerSection id="ben-ban" title="Bên bán" />
      </>,
    );
    expect(container).toBeEmptyDOMElement();
    state.seller = sellerProfileDtoSchema.parse({ taxCode: "0312345678" });
    const again = render(<FooterLegalBlock />);
    expect(again.container).toBeEmptyDOMElement();
  });

  it("show the company and only the rows it has", () => {
    state.seller = sellerProfileDtoSchema.parse(MOCK_SELLER_PROFILE);
    render(<SellerSection id="ben-ban" title="Bên bán" />);
    expect(screen.getByRole("heading", { name: "Bên bán" })).toBeInTheDocument();
    expect(screen.getByText(MOCK_SELLER_PROFILE.legalName)).toBeInTheDocument();
    expect(screen.getByText("Mã số thuế:")).toBeInTheDocument();
    expect(screen.queryByText("Hotline:")).not.toBeInTheDocument();
  });
});

describe("print sections", () => {
  it("hide the minimums without data and show each declared one with it", () => {
    const { container, rerender } = render(<PrintMinimumsSection id="so-luong" title="Số lượng" />);
    expect(container).toBeEmptyDOMElement();
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    rerender(<PrintMinimumsSection id="so-luong" title="Số lượng" />);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getByText("Từ 1.000 cái")).toBeInTheDocument();
  });

  it("leave out a column no method fills", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    render(<PrintMethodsSection id="so-sanh" title="So sánh" />);
    expect(screen.getByRole("columnheader", { name: "Mực trắng" })).toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Ghi chú" })).not.toBeInTheDocument();
  });

  it("list the product types with the methods that print them", () => {
    state.facts = printFactsDtoSchema.parse(MOCK_PRINT_FACTS);
    render(<ProductTypesSection id="tung-loai" title="Loại hàng" />);
    expect(screen.getAllByRole("cell", { name: "In lụa, In offset khô" })).toHaveLength(2);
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
    expect(screen.getByText(/Số tham khảo của từng cách in/)).toBeInTheDocument();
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
