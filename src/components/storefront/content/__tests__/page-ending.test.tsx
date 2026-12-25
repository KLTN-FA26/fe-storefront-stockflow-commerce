import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SITE_PAGES } from "@/constants/site-pages";

import { PageEnding } from "../page-ending";

const session = vi.hoisted(() => ({ signedIn: false }));
vi.mock("@/lib/auth/use-signed-in", () => ({ useSignedIn: () => session.signedIn }));

const hrefs = () => screen.getAllByRole("link").map((link) => link.getAttribute("href"));

describe("PageEnding", () => {
  beforeEach(() => {
    session.signedIn = false;
  });

  it("ends a page on the next one: its name, what it holds, its colour", () => {
    render(<PageEnding from="payment" />);
    const { href, label, says } = SITE_PAGES.cancellation;
    const next = within(screen.getByRole("navigation", { name: "Trang tiếp theo" })).getByRole(
      "link",
      { name: `${label} ${says}` },
    );
    expect(next).toHaveAttribute("href", href);
    expect(next.closest("[data-passage-field]")).toHaveAttribute("data-head", "paper");
    expect(hrefs()).toEqual([href, "/mo-tai-khoan", SITE_PAGES.contact.href]);
  });

  it("never offers the same page twice in one ending, nor the page it stands on", () => {
    render(<PageEnding from="about" />);
    expect(hrefs()).toEqual([SITE_PAGES.contact.href, "/mo-tai-khoan", SITE_PAGES.faq.href]);
  });

  it("leads from the last page to an account, and a customer back to the products", () => {
    const { rerender } = render(<PageEnding from="contact" />);
    expect(hrefs()).toEqual(["/mo-tai-khoan", SITE_PAGES.faq.href]);
    session.signedIn = true;
    rerender(<PageEnding from="contact" key="customer" />);
    expect(hrefs()[0]).toBe(SITE_PAGES.products.href);
  });
});
