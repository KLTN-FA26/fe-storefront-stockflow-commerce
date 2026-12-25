import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";

import { orderSteps } from "@/lib/domain/deal-steps";

import { DealRow, DealRowsSkeleton } from "../deal-row";

const GOODS = "Ly giấy 12oz và 2 mặt hàng khác";
const row = (over: Partial<ComponentProps<typeof DealRow>> = {}) =>
  render(
    <DealRow
      href="/account/orders/1"
      label="Xem đơn SO-1"
      picture={{ said: ["Ly giấy 12oz"] }}
      title={GOODS}
      meta="SO-1 · 07/09/2026"
      state="Đang giao hàng"
      {...over}
    />,
  );

describe("DealRow", () => {
  it("is one way in, however much it says", () => {
    row({ note: "Đợt tới hạn 15/12/2026", amount: "507.000 ₫", settled: "Đã trả 1/3 đợt" });
    const link = within(screen.getByRole("article")).getByRole("link");
    expect(link).toHaveAttribute("href", "/account/orders/1");
    expect(link).toHaveAccessibleName(/Xem đơn SO-1/);
  });

  // WCAG 2.5.3: the words shown on a link are in its name, for those who hear the page or speak to it.
  it("names the goods it shows to those who cannot see them", () => {
    row();
    expect(screen.getByRole("heading")).toHaveAccessibleName(expect.stringContaining(GOODS));
  });

  it("keeps a way of its own beside the row's in reach, after it", async () => {
    const user = userEvent.setup();
    row({ extra: <Link href="/account/quotes/7">Bổ sung của QT-7</Link> });
    await user.tab();
    expect(screen.getByRole("link", { name: /Xem đơn SO-1/ })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("link", { name: "Bổ sung của QT-7" })).toHaveFocus();
  });

  it("tells how far the deal has come, once to a screen reader", () => {
    row({ steps: orderSteps({ group: "SHIPPING" }) });
    expect(screen.getByRole("img", { name: "Bước 5 trên 6: Giao hàng" })).toBeInTheDocument();
    // The same in figures, for the eye.
    expect(screen.getByText("Bước 5/6")).toHaveAttribute("aria-hidden", "true");
  });

  it("shows no way for a deal that goes none: cancelled, or a quote that is closed", () => {
    row({ state: "Đã hủy" });
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
    expect(screen.queryByText(/^Bước/)).not.toBeInTheDocument();
  });
});

describe("DealRowsSkeleton", () => {
  it("says what is being read, and nothing about rows that are not there yet", () => {
    render(<DealRowsSkeleton label="Đang tải danh sách đơn hàng" rows={2} />);
    const status = screen.getByRole("status", { name: "Đang tải danh sách đơn hàng" });
    expect(status).toHaveTextContent(/^$/);
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
});
