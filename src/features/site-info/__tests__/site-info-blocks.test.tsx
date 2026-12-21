import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_FACTS, MOCK_SELLER_PROFILE } from "@/lib/api/mock-site-info";

import { FooterLegalBlock, SellerSection } from "../components/seller-blocks";
import { PrintMinimumsSection } from "../components/print-sections";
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
    expect(screen.getByText(MOCK_SELLER_PROFILE.name)).toBeInTheDocument();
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
});
