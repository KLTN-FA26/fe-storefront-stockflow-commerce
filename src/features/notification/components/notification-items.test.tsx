import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { NotificationItem } from "../types";
import { NotificationItems } from "./notification-items";

const item = (severity: NotificationItem["severity"], title: string): NotificationItem => ({
  id: `${severity}-0000-4000-8000-000000000001`,
  category: "ORDER",
  severity,
  title,
  body: null,
  link: null,
  createdAt: "2026-11-22T08:00:00Z",
  read: true,
});

describe("NotificationItems — the severity badge (SF-UX-14)", () => {
  it("shows no badge on a routine notice: its title says what it is", () => {
    render(
      <NotificationItems items={[item("INFO", "Thiết kế đã được duyệt")]} onSelect={vi.fn()} />,
    );
    const row = screen.getByRole("button", { name: /Thiết kế đã được duyệt/ });
    expect(within(row).queryByText("Thông tin")).toBeNull();
  });

  it("badges a warning and a critical notice in primary ink, the tone on the icon", () => {
    render(
      <NotificationItems
        items={[item("WARN", "Đợt thanh toán sắp đến hạn"), item("CRITICAL", "Đợt đã quá hạn")]}
        onSelect={vi.fn()}
      />,
    );
    const warn = screen.getByText("Cảnh báo");
    const critical = screen.getByText("Khẩn cấp");
    for (const badge of [warn, critical]) {
      expect(badge).toHaveClass("text-ink-primary");
      expect(badge.className).not.toMatch(/\btext-(warning|danger)\b/);
    }
  });
});

describe("NotificationItems — the category tag (SalesDocumentNotificationListener)", () => {
  it("names a quote and a contract notice, and tags no other category", () => {
    render(
      <NotificationItems
        items={[
          { ...item("INFO", "Báo giá QT-1 đang chờ Quý khách trả lời"), category: "QUOTE" },
          {
            ...item("INFO", "Hợp đồng HD-1 của đơn SO-1 đang chờ Quý khách ký"),
            id: "c-0000-4000-8000-000000000002",
            category: "SALES_CONTRACT",
          },
          { ...item("INFO", "Đơn đã giao"), id: "o-0000-4000-8000-000000000003" },
        ]}
        onSelect={vi.fn()}
      />,
    );
    const quote = screen.getByRole("button", { name: /QT-1/ });
    expect(within(quote).getByText("Báo giá")).toBeVisible();
    const contract = screen.getByRole("button", { name: /HD-1/ });
    expect(within(contract).getByText("Hợp đồng")).toBeVisible();
    const order = screen.getByRole("button", { name: /Đơn đã giao/ });
    expect(within(order).queryByText(/Báo giá|Hợp đồng|Mẫu in/)).toBeNull();
  });
});
