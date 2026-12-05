import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DealFilterRow } from "../components/deal-filter-row";
import { chatDealsDtoSchema } from "../deal-schemas";

// Owner, 2026-12-05: the deal filter row never scrolls; chips with no room fold into a "+n" menu.

const deal = (n: string) => ({
  key: `0193d000-0000-7000-8000-0000000000${n}`,
  label: `QT-00${n}`,
  messageCount: 1,
  lastSeq: 1,
  quote: { id: `0193d000-0000-7000-8000-0000000000${n}`, number: `QT-00${n}`, status: "SENT" },
  invoices: [],
  requests: [],
});

const deals = (count: number) =>
  chatDealsDtoSchema.parse({
    conversationId: "c",
    total: count + 1,
    untagged: 0,
    design: { key: "DESIGN", messageCount: 1, lastSeq: 1 },
    deals: ["01", "02", "03", "04"].slice(0, count).map(deal),
  });

/** A row 400 px wide: "Tất cả" 80, "Thiết kế" 90, each deal chip 150, the "+n" trigger 50. */
function layOut() {
  vi.spyOn(Element.prototype, "clientWidth", "get").mockImplementation(function (this: Element) {
    return this.getAttribute("role") === "toolbar" ? 400 : 0;
  });
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const title = this.getAttribute("title");
    const width = this.hasAttribute("data-deal-chip")
      ? 150
      : title === "Tất cả"
        ? 80
        : title === "Thiết kế"
          ? 90
          : 50;
    return { width, height: 28, top: 0, left: 0, right: width, bottom: 28, x: 0, y: 0 } as DOMRect;
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly callback: (entries: unknown[], observer: unknown) => void) {}
      observe() {
        this.callback([], this);
      }
      unobserve() {}
      disconnect() {}
    },
  );
}

beforeEach(layOut);
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the deal filter row fits its width", () => {
  it("folds the chips with no room into +n instead of scrolling", async () => {
    const onChange = vi.fn();
    render(<DealFilterRow deals={deals(3)} active={null} onChange={onChange} />);
    const row = screen.getByRole("toolbar", { name: "Lọc theo giao dịch" });
    expect(row).toHaveClass("overflow-hidden");
    expect(row).not.toHaveClass("overflow-x-auto");
    const names = within(row)
      .getAllByRole("button")
      .map((button) => button.getAttribute("title") ?? button.textContent);
    expect(names).toEqual(["Tất cả", "QT-0001", "+2", "Thiết kế"]);
    const user = userEvent.setup();
    await user.click(within(row).getByRole("button", { name: "+2" }));
    const items = await screen.findAllByRole("menuitem");
    expect(items.map((item) => item.textContent)).toEqual(["QT-00021", "QT-00031"]);
    await user.click(items[1] as HTMLElement);
    expect(onChange).toHaveBeenCalledWith("0193d000-0000-7000-8000-000000000003");
  });

  it("shows the chosen folded deal on the +n trigger", () => {
    render(
      <DealFilterRow
        deals={deals(3)}
        active="0193d000-0000-7000-8000-000000000002"
        onChange={() => undefined}
      />,
    );
    const row = screen.getByRole("toolbar", { name: "Lọc theo giao dịch" });
    expect(within(row).getByRole("button", { name: /QT-0002/ })).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: "+2" })).not.toBeInTheDocument();
  });

  it("keeps the from-four rule: one Giao dịch n menu", () => {
    render(<DealFilterRow deals={deals(4)} active={null} onChange={() => undefined} />);
    const row = screen.getByRole("toolbar", { name: "Lọc theo giao dịch" });
    expect(within(row).getByRole("button", { name: /Giao dịch 4/ })).toBeInTheDocument();
    expect(within(row).queryByRole("button", { name: /QT-0001/ })).not.toBeInTheDocument();
  });
});
