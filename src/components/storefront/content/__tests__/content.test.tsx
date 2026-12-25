import { readFileSync } from "node:fs";

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ORDER_PROCESS } from "@/content/pages/order-process";

import { namedBy } from "../../screen-stops";
import { ProcessPage } from "../process-page";
import { parseRich } from "../rich-text";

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
