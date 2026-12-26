import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Link from "next/link";
import type { ComponentProps } from "react";
import { describe, expect, it } from "vitest";

import { placeOfOrder } from "@/lib/domain/order-way";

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
    row({ place: placeOfOrder("SHIPPING") });
    expect(screen.getByRole("img", { name: "Bước 8 trên 9: Giao hàng" })).toBeInTheDocument();
    // The same in figures, for the eye.
    expect(screen.getByText("Bước 8/9")).toHaveAttribute("aria-hidden", "true");
  });

  it("keeps the line and drops the number where the row speaks of something else than its stage", () => {
    row({ state: "Chưa giao được", place: placeOfOrder("SHIPPING", "open") });
    expect(screen.getByRole("img", { name: "Đang ở bước giao hàng" })).toBeInTheDocument();
    expect(screen.queryByText(/^Bước/)).not.toBeInTheDocument();
  });

  it("shows no way for a deal that goes none: cancelled, or no order yet", () => {
    row({ state: "Đã hủy", place: placeOfOrder("CANCELLED") });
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
