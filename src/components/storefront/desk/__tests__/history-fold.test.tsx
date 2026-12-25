import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { HistoryFold } from "../history-fold";

const TITLE = "Lịch sử đơn hàng";
const ITEMS = [
  { id: "a", label: "Chờ ký hợp đồng", time: "10:00, 07/09/2026" },
  { id: "b", label: "Đã hủy", time: "11:00, 08/09/2026", description: "Lý do: Đơn đặt trùng" },
];

describe("HistoryFold", () => {
  it("lies folded until asked for, and folds again", async () => {
    const user = userEvent.setup();
    render(<HistoryFold title={TITLE} items={ITEMS} />);
    const fold = screen.getByRole("button", { name: TITLE, expanded: false });
    expect(screen.queryByRole("list")).not.toBeInTheDocument();

    await user.click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "true");
    // Oldest first, as it was handed over.
    expect(screen.getAllByRole("listitem").map((step) => step.textContent)).toEqual([
      "Chờ ký hợp đồng10:00, 07/09/2026",
      "Đã hủyLý do: Đơn đặt trùng11:00, 08/09/2026",
    ]);

    await user.click(fold);
    expect(fold).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("lies open for one who came by a link to it", () => {
    render(<HistoryFold title={TITLE} items={ITEMS} open />);
    expect(screen.getByRole("button", { name: TITLE, expanded: true })).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(ITEMS.length);
  });

  it("is a heading of the page, so the history can be found among the others", () => {
    render(<HistoryFold title={TITLE} items={ITEMS} />);
    expect(screen.getByRole("heading", { name: TITLE })).toBeInTheDocument();
  });

  it("is not there when nothing has been recorded", () => {
    const { container } = render(<HistoryFold title={TITLE} items={[]} open />);
    expect(container).toBeEmptyDOMElement();
  });
});
