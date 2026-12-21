import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FAQ } from "@/content/pages/faq";
import { ORDER_PROCESS } from "@/content/pages/order-process";
import { faqStructuredData } from "@/content/structured-data";

import { FaqPage } from "../faq-page";
import { ProcessPage } from "../process-page";
import { ReadingPage } from "../reading-page";
import { parseRich } from "../rich-text";

import type { ReadingPageContent } from "@/content/types";

vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

describe("parseRich", () => {
  it("turns [label](href) into links and keeps the text around them", () => {
    expect(parseRich("Xem [Giao hàng](/giao-hang#x) và [Liên hệ](/lien-he).")).toEqual([
      "Xem ",
      { label: "Giao hàng", href: "/giao-hang#x" },
      " và ",
      { label: "Liên hệ", href: "/lien-he" },
      ".",
    ]);
    expect(parseRich("Không có liên kết")).toEqual(["Không có liên kết"]);
  });
});

const page: ReadingPageContent = {
  title: "Trang thử",
  description: "Mô tả",
  updated: "2026-12-22",
  summary: ["Câu trả lời ngắn."],
  sections: [
    { id: "mot", title: "Phần một", blocks: [{ kind: "p", text: "Đoạn văn." }] },
    { id: "hai", title: "Phần hai", slot: "seller" },
    { id: "ba", title: "Phần ba", slot: "missing" },
  ],
  related: [],
};

describe("ReadingPage", () => {
  it("draws static sections, a slot with its renderer, and drops a slot nobody renders", () => {
    render(
      <ReadingPage
        content={page}
        slots={{ seller: ({ id, title }) => <section id={id}>{title} từ máy chủ</section> }}
      />,
    );
    expect(screen.getByRole("heading", { level: 1, name: "Trang thử" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Phần một" })).toBeInTheDocument();
    expect(screen.getByText("Phần hai từ máy chủ")).toBeInTheDocument();
    expect(screen.queryByText(/Phần ba/)).not.toBeInTheDocument();
  });
});

describe("ProcessPage", () => {
  it("numbers every step in order", () => {
    render(<ProcessPage content={ORDER_PROCESS} />);
    const steps = screen.getAllByRole("list").find((list) => list.tagName === "OL");
    expect(steps).toBeDefined();
    expect(within(steps!).getAllByRole("listitem").length).toBeGreaterThanOrEqual(
      ORDER_PROCESS.steps.length,
    );
    expect(
      screen.getByRole("heading", { name: `Bước 1: ${ORDER_PROCESS.steps[0]!.title}` }),
    ).toBeInTheDocument();
  });
});

describe("FaqPage", () => {
  it("shows every question with the page that states its rule", () => {
    render(<FaqPage content={FAQ} />);
    const questions = FAQ.groups.flatMap((group) => group.items);
    for (const item of questions) expect(screen.getByText(item.q)).toBeInTheDocument();
    expect(faqStructuredData(FAQ).mainEntity).toHaveLength(questions.length);
  });
});
