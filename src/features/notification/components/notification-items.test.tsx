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

describe("NotificationItems — the severity (SF-UX-14)", () => {
  it("is left out of a routine notice: its title says what it is", () => {
    render(
      <NotificationItems items={[item("INFO", "Thiết kế đã được duyệt")]} onSelect={vi.fn()} />,
    );
    const row = screen.getByRole("button", { name: /Thiết kế đã được duyệt/ });
    expect(within(row).queryByText("Thông tin")).toBeNull();
  });

  it("is said in words of a critical notice alone: a warning is told by its title", () => {
    render(
      <NotificationItems
        items={[item("WARN", "Đợt thanh toán sắp đến hạn"), item("CRITICAL", "Đợt đã quá hạn")]}
        onSelect={vi.fn()}
      />,
    );
    const row = (name: RegExp) => within(screen.getByRole("button", { name }));
    expect(row(/sắp đến hạn/).queryByText("Lưu ý")).toBeNull();
    expect(row(/đã quá hạn/).getByText("Khẩn cấp")).toBeVisible();
  });
});

describe("NotificationItems — the body", () => {
  it("is left out of a quote and a contract sent to be answered: the title has said it all", () => {
    render(
      <NotificationItems
        items={[
          {
            ...item("INFO", "Báo giá QT-1 đang chờ Quý khách trả lời"),
            category: "QUOTE",
            body: "Mở báo giá để chấp nhận hoặc yêu cầu chỉnh sửa.",
          },
          {
            ...item("INFO", "Hợp đồng HD-1 đang chờ Quý khách ký"),
            id: "c-0000-4000-8000-000000000002",
            category: "SALES_CONTRACT",
            body: "Mở đơn hàng để xem và ký hợp đồng.",
          },
        ]}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getAllByRole("button")).toHaveLength(2);
    expect(screen.queryByText(/^Mở/)).not.toBeInTheDocument();
  });

  it("stays where it says more than the title", () => {
    render(
      <NotificationItems
        items={[
          {
            ...item("WARN", "Báo giá QT-1 sắp hết hạn"),
            category: "QUOTE",
            body: "Báo giá có hiệu lực đến 28/12/2026.",
          },
          {
            ...item("INFO", "Đơn SO-1 đã giao một phần"),
            id: "o-0000-4000-8000-000000000003",
            body: "Đã giao 40 trên 60 thùng.",
          },
        ]}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: /QT-1/ })).toHaveTextContent("đến 28/12/2026");
    expect(screen.getByRole("button", { name: /SO-1/ })).toHaveTextContent("40 trên 60 thùng");
  });
});

describe("NotificationItems — when, and of which paper", () => {
  it("says the hour of today, yesterday in a word, and the day of what is older", () => {
    const at = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    render(
      <NotificationItems
        items={[0, 1, 9].map((days) => ({
          ...item("INFO", `Tin ${days}`),
          id: `${days}`,
          createdAt: at(days),
        }))}
        onSelect={vi.fn()}
      />,
    );
    const time = (name: string) =>
      screen.getByRole("button", { name: new RegExp(name) }).querySelector("time")?.textContent;
    expect(time("Tin 0")).toMatch(/^\d{2}:\d{2}$/);
    expect(time("Tin 1")).toBe("Hôm qua");
    expect(time("Tin 9")).toMatch(/^\d{2}\/\d{2}/);
  });

  it("never cuts the number of a paper in two", () => {
    render(
      <NotificationItems
        items={[item("INFO", "Đơn SO-20260910-900001 đã giao")]}
        onSelect={vi.fn()}
      />,
    );
    expect(screen.getByText("SO-20260910-900001")).toHaveClass("whitespace-nowrap");
  });
});
