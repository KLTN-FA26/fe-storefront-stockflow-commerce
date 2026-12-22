import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TERMS_LEDGER } from "../data/landing-facts";
import { MethodTable } from "../method-table";
import { PriceReference } from "../price-reference";
import { FAQ_ITEMS, QuickFaq } from "../quick-faq";
import { TermsLedger } from "../terms-ledger";

import type { PrintFacts, PrintMethodFact } from "../data/print-facts";

// The products are drawn by WebGL, which this environment has not.
vi.mock("../price-stand", () => ({
  PriceStand: ({ chosen }: { chosen: string }) => <i data-testid="stand">{chosen}</i>,
}));

beforeEach(() => {
  // Reduced motion: every change shows its end state at once.
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});

const said = () => document.querySelector("[aria-live]")?.textContent;

describe("market prices", () => {
  it("answers one product and one quantity at a time", () => {
    render(<PriceReference />);
    expect(said()).toBe("Ly giấy trắng 12oz, 1.000 cái: 730 đến 1.400 đồng mỗi cái");
    expect(screen.getByText(/Giá ly đã in do 6 nhà in khác công bố/)).toHaveTextContent(
      "khảo sát ngày 22/12/2026. Đây không phải giá của chúng tôi.",
    );
    fireEvent.click(screen.getByRole("radio", { name: "Ly nhựa PP" }));
    fireEvent.click(screen.getByRole("radio", { name: /^10\.000 cái/ }));
    expect(screen.getByTestId("stand")).toHaveTextContent("CUP_PP");
    expect(said()).toBe("Ly nhựa PP 360 ml, 10.000 cái: 480 đến 950 đồng mỗi cái");
    expect(screen.getByText(/480/, { selector: "p[aria-hidden]" })).toHaveTextContent("480 – 950");
  });

  it("says so where fewer than two printers publish a price", () => {
    render(<PriceReference />);
    fireEvent.click(screen.getByRole("radio", { name: "Ly giấy kraft" }));
    expect(said()).toContain("chưa đủ hai nhà in công bố giá");
    expect(screen.getByText("Chưa đủ dữ liệu")).toBeInTheDocument();
  });

  it("keeps the whole table and its pages one click away", () => {
    Element.prototype.scrollIntoView = vi.fn();
    render(<PriceReference />);
    expect(screen.queryByRole("table")).toBeNull();
    const more = screen.getByRole("button", { name: "Xem bảng giá đầy đủ và nguồn tham khảo" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    const table = screen.getByRole("table");
    expect(within(table).getAllByRole("columnheader")).toHaveLength(4);
    expect(within(table).getAllByRole("rowheader").length).toBeGreaterThan(5);
    expect(screen.getByRole("button", { name: "Đóng bảng giá" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("counts to the next range without touching the figures of the table", async () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Element.prototype.scrollIntoView = vi.fn();
    render(<PriceReference />);
    fireEvent.click(screen.getByRole("radio", { name: "Túi kraft nâu" }));
    await waitFor(() =>
      expect(screen.getByText(/3\.900/, { selector: "p[aria-hidden]" })).toHaveTextContent(
        "3.900 – 5.500",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Xem bảng giá đầy đủ và nguồn tham khảo" }));
    expect(screen.getByRole("row", { name: /^Ly giấy 12oz/ })).toHaveTextContent("730 – 1.400");
  });

  it("is absent without a figure", () => {
    const { container } = render(<PriceReference rows={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

const fact = (code: string, more: Partial<PrintMethodFact> = {}): PrintMethodFact => ({
  code,
  name: code,
  maxColours: 6,
  whiteInk: false,
  offers: [],
  ...more,
});
const factsOf = (...methods: PrintMethodFact[]): PrintFacts => ({
  asOf: "2026-12-22T00:00:00Z",
  methods,
  productTypes: [],
});

describe("print methods", () => {
  it("shows all four and no figure when the configuration was not read", () => {
    render(<MethodTable facts={null} />);
    expect(screen.getByRole("heading")).toHaveTextContent("Bốn công nghệ in");
    expect(screen.getAllByRole("listitem")).toHaveLength(4);
    expect(screen.queryByText(/Tối đa/)).toBeNull();
  });

  it("leaves out a method the configuration no longer has, and quantities unless all declare one", () => {
    render(<MethodTable facts={factsOf(fact("SCREEN", { minQuantity: 1000 }), fact("OFFSET"))} />);
    expect(screen.getByRole("heading")).toHaveTextContent("Hai công nghệ in");
    expect(screen.getAllByText(/Tối đa 6 màu, không có mực trắng\./)).toHaveLength(2);
    expect(screen.queryByText(/Nên đặt từ/)).toBeNull();
  });

  it("gives quantity and days when every method declares them", () => {
    const more = { minQuantity: 5000, leadTimeDays: 7, whiteInk: true };
    render(<MethodTable facts={factsOf(fact("SCREEN", more), fact("FLEXO", more))} />);
    expect(
      screen.getAllByText(/có mực trắng\.Nên đặt từ 5\.000 cái, in khoảng 7 ngày\./),
    ).toHaveLength(2);
  });

  it("prints the whole picture by the pressed method, and lets go of it", () => {
    render(<MethodTable facts={null} />);
    const flexo = screen.getByRole("button", { name: /^In flexo/ });
    fireEvent.click(flexo);
    expect(flexo).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(flexo);
    expect(flexo).toHaveAttribute("aria-pressed", "false");
  });
});

describe("contract figures", () => {
  it("states every figure with its own page", () => {
    render(<TermsLedger />);
    expect(screen.getAllByRole("term").map((term) => term.textContent)).toEqual([
      "6tháng",
      "0đồng",
      "7ngày",
      "3mốc",
      "±5%",
    ]);
    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual(
      TERMS_LEDGER.map((row) => row.href),
    );
  });
});

describe("questions", () => {
  it("has one answer open from the start and swaps it for another", () => {
    render(<QuickFaq />);
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByRole("tabpanel")).toHaveTextContent(FAQ_ITEMS[0]!.answer);
    fireEvent.click(screen.getByRole("tab", { name: FAQ_ITEMS[2]!.question }));
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getByRole("tabpanel")).toHaveTextContent(FAQ_ITEMS[2]!.answer);
  });

  it("walks with the arrow keys, round the ends", () => {
    render(<QuickFaq />);
    const tabs = screen.getAllByRole("tab");
    tabs[0]!.focus();
    fireEvent.keyDown(tabs[0]!, { key: "ArrowUp" });
    expect(tabs.at(-1)).toHaveFocus();
    fireEvent.keyDown(tabs.at(-1)!, { key: "Home" });
    expect(tabs[0]).toHaveFocus();
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
  });
});
