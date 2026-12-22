import { readFileSync } from "node:fs";

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { FAQ } from "@/content/pages/faq";
import { ORDER_PROCESS } from "@/content/pages/order-process";
import { faqStructuredData } from "@/content/structured-data";

import { namedBy } from "../../screen-stops";
import { FaqPage } from "../faq-page";
import { sectionBeingRead } from "../page-toc";
import { ProcessPage } from "../process-page";
import { ReadingBody } from "../reading-page";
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
    {
      id: "mot",
      title: "Phần một",
      point: "Quy định của phần một.",
      ground: true,
      blocks: [
        { kind: "p", text: "Đoạn văn." },
        { kind: "figure", name: "mot" },
        { kind: "figure", name: "missing" },
      ],
    },
    { id: "hai", title: "Phần hai", slot: "seller" },
    { id: "ba", title: "Phần ba", slot: "missing" },
  ],
  related: [],
};

describe("ReadingBody", () => {
  it("draws static sections, a slot with its renderer, and drops a slot nobody renders", () => {
    render(
      <ReadingBody
        content={page}
        slots={{ seller: () => <p>Từ máy chủ</p> }}
        figures={{ mot: <p>Hình của phần một</p> }}
      />,
    );
    expect(screen.getByRole("heading", { name: "Phần một" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Phần hai" })).toBeInTheDocument();
    expect(screen.getByText("Hình của phần một")).toBeInTheDocument();
    expect(screen.getByText("Từ máy chủ")).toBeInTheDocument();
    expect(screen.queryByText(/Phần ba/)).not.toBeInTheDocument();
  });

  it("says a section's rule between its heading and its detail, and marks a section on the page's ground", () => {
    render(<ReadingBody content={page} figures={{ mot: <p>Hình của phần một</p> }} />);
    const section = document.getElementById("mot");
    expect(section).toHaveAttribute("data-band");
    const said = section?.textContent ?? "";
    const places = ["Phần một", "Quy định của phần một.", "Đoạn văn.", "Hình của phần một"].map(
      (text) => said.indexOf(text),
    );
    expect(places).not.toContain(-1);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });
});

describe("ProcessPage", () => {
  it("numbers every step through the phases and marks the customer's own", () => {
    render(<ProcessPage />);
    const steps = ORDER_PROCESS.phases.flatMap((phase) => phase.steps);
    steps.forEach((step, index) => {
      expect(
        screen.getByRole("heading", { name: `Bước ${index + 1}: ${step.title}` }),
      ).toBeInTheDocument();
    });
    expect(screen.getAllByText("Quý khách thực hiện")).toHaveLength(
      steps.filter((step) => step.yours).length,
    );
  });
});

describe("sectionBeingRead", () => {
  it("is the last section past the header, and the last of all at the foot of the page", () => {
    expect(sectionBeingRead([40, 300, 900], false)).toBe(0);
    expect(sectionBeingRead([-400, 0, 500], false)).toBe(1);
    expect(sectionBeingRead([-400, 100, 500], true)).toBe(2);
  });
});

describe("FaqPage", () => {
  it("shows every question with the page that states its rule", () => {
    render(<FaqPage />);
    const questions = FAQ.groups.flatMap((group) => group.items);
    for (const item of questions) expect(screen.getByText(item.q)).toBeInTheDocument();
    const told = faqStructuredData(FAQ).mainEntity;
    expect(told).toHaveLength(questions.length);
    // A search engine is told the whole answer, its first sentence too.
    questions.forEach((item, index) => {
      expect(told[index]?.acceptedAnswer.text).toContain(item.point);
    });
  });
});

describe("the grounds of the public pages", () => {
  it("never reach a status badge: those carry data-tone", () => {
    expect(readFileSync("src/app/globals.css", "utf8")).not.toContain("[data-tone");
  });
});

describe("namedBy", () => {
  it("finds the element a hash names, and nothing for one that is no proper text", () => {
    render(<p id="đổi-trả">Đổi trả</p>);
    expect(namedBy(`#${encodeURIComponent("đổi-trả")}`)).toBe(screen.getByText("Đổi trả"));
    expect(namedBy("#%E0%A4%A")).toBeNull();
    expect(namedBy("")).toBeNull();
  });
});
