import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render as rtlRender, screen, within } from "@testing-library/react";
import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { StorefrontShell } from "@/components/storefront/storefront-shell";
import { publishCurrentSearch } from "@/features/catalog/current-search-store";

import { HeaderSearch } from "../header-search";
import {
  footerColumns,
  guideMenu,
  mainLinks,
  paymentMethods,
  policyMenu,
  supportLinks,
  utilityLinks,
  publicLinks,
  publicTrailingLinks,
} from "../nav-config";
import { SiteFooter } from "../site-footer";
import { SiteHeader } from "../site-header";

const navigation = vi.hoisted(() => ({ pathname: "/" }));
// The shell draws a visitor's and a customer's version; most cases here are about the customer's.
const session = vi.hoisted(() => ({ signedIn: true as boolean | undefined }));

vi.mock("@/lib/auth/use-signed-in", () => ({
  useSignedIn: () => session.signedIn,
  useHasSession: () => session.signedIn,
}));

afterEach(() => {
  session.signedIn = true;
});

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

// The header search and the cart badge read the session and the cart; the app provides the cache.
const render = (ui: ReactElement) =>
  rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

vi.mock("@/components/storefront/theme-toggle", () => ({
  ThemeToggle: () => <button type="button">Chuyển giao diện</button>,
}));

describe("HeaderSearch", () => {
  it("submits a GET to /search with the q field", () => {
    render(<HeaderSearch />);
    const form = screen.getByRole("search");
    expect(form.getAttribute("action")).toMatch(/\/search$/);
    expect(form).toHaveAttribute("method", "get");
    expect(screen.getByRole("combobox", { name: "Tìm sản phẩm" })).toHaveAttribute("name", "q");
    expect(screen.getByRole("button", { name: "Tìm kiếm" })).toHaveAttribute("type", "submit");
  });
});

describe("HeaderSearch on /search", () => {
  afterEach(() => publishCurrentSearch(undefined));

  it("shows the text the search page is showing", () => {
    publishCurrentSearch({ q: "hoodie", sort: "title" });
    render(<HeaderSearch />);
    expect(screen.getByRole("combobox", { name: "Tìm sản phẩm" })).toHaveValue("hoodie");
  });

  it("starts empty anywhere else", () => {
    render(<HeaderSearch />);
    expect(screen.getByRole("combobox", { name: "Tìm sản phẩm" })).toHaveValue("");
  });
});

describe("SiteHeader", () => {
  it("keeps one account entry in the desktop main row", () => {
    render(<SiteHeader account />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual([
      "Sản phẩm",
      "Công nghệ in",
      "Quy trình",
      "Liên hệ",
      "Danh mục đặt in",
      "Dự án thiết kế",
      "Báo giá & đơn hàng",
    ]);
    expect(screen.queryByRole("navigation", { name: "Tiện ích" })).not.toBeInTheDocument();
  });
  it("renders a link for every main and utility entry", () => {
    render(<SiteHeader />);
    for (const { label } of [...mainLinks, ...utilityLinks]) {
      expect(screen.getAllByRole("link", { name: label }).length).toBeGreaterThan(0);
    }
  });

  it("names the logo and the account links, which show only an icon on small screens", () => {
    session.signedIn = false;
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "StockFlowCommerce – Trang chủ" })).toHaveAttribute(
      "href",
      "/",
    );
    // Signed out here: the entry is the sign-in link, named even where only its icon shows.
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
  });

  it("calls the chat 'Chat tư vấn' (SF-UX-4)", () => {
    render(<SiteHeader />);
    for (const link of screen.getAllByRole("link", { name: /chat/i })) {
      expect(link).toHaveAccessibleName(expect.stringMatching(/^Chat tư vấn/));
    }
  });

  it("has no retail category that leads nowhere but the catalogue (SF-UX-5)", () => {
    render(<SiteHeader />);
    for (const retail of ["Áo & hoodie", "Quà tặng in ấn", "Ấn phẩm doanh nghiệp"]) {
      expect(screen.queryByRole("link", { name: retail })).not.toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "Danh mục đặt in" })).toHaveAttribute(
      "href",
      "/catalog",
    );
  });

  it("offers a visitor the request for a business account (KE-HOACH sales owner §10.7)", async () => {
    session.signedIn = false;
    render(<SiteHeader />);
    expect(await screen.findByRole("link", { name: "Mở tài khoản" })).toHaveAttribute(
      "href",
      "/mo-tai-khoan",
    );
    // The phone menu has it under "Hỗ trợ".
    expect(supportLinks).toContainEqual({
      href: "/mo-tai-khoan",
      label: "Mở tài khoản doanh nghiệp",
    });
  });

  it("has no cart: the customer does not order on the portal (kltn-docs 14 BR-01)", () => {
    render(<SiteHeader />);
    expect(screen.queryByRole("link", { name: /Giỏ hàng/ })).not.toBeInTheDocument();
  });
});

describe("SiteHeader for a visitor", () => {
  it("shows the public pages and the policy menu, no search and no chat", () => {
    session.signedIn = false;
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Sản phẩm", "/san-pham"],
      ["Công nghệ in", "/phuong-phap-in"],
      ["Quy trình", "/quy-trinh-dat-hang"],
      ["Liên hệ", "/lien-he"],
    ]);
    expect(within(nav).getByRole("button", { name: "Chính sách" })).toBeInTheDocument();
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Chat tư vấn/ })).not.toBeInTheDocument();
  });

  describe("the current page", () => {
    afterEach(() => {
      navigation.pathname = "/";
    });

    it.each<[string, string | null]>([
      ...[...publicLinks, ...publicTrailingLinks].map(({ href, label }): [string, string] => [
        href,
        label,
      ]),
      ...guideMenu.links.map(({ href }): [string, string] => [href, guideMenu.label]),
      ...policyMenu.links.map(({ href }): [string, string] => [href, policyMenu.label]),
      ["/", null],
      ["/gioi-thieu", null],
    ])("on %s is marked once in the menu: %s", (pathname, label) => {
      session.signedIn = false;
      navigation.pathname = pathname;
      render(<SiteHeader />);
      const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
      const marked = nav.querySelectorAll("[aria-current], [data-current]");
      expect([...marked].map((entry) => entry.textContent)).toEqual(label ? [label] : []);
      // The bar is the current entry's alone: a hover must not be able to look like it.
      for (const entry of nav.querySelectorAll("a, button")) {
        expect(entry.className).not.toMatch(/hover:after|hover:text-accent/);
        expect(entry.className.includes("after:bg-ink-primary")).toBe([...marked].includes(entry));
      }
    });
  });

  it("keeps every public page in reach once signed in, beside the customer's own work", () => {
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([...publicLinks, ...publicTrailingLinks, ...mainLinks].map(({ href }) => href));
    for (const { label } of [guideMenu, policyMenu])
      expect(within(nav).getByRole("button", { name: label })).toBeInTheDocument();
  });
});

describe("SiteFooter", () => {
  it("renders every payment method", () => {
    render(<SiteFooter />);
    for (const method of paymentMethods) {
      expect(screen.getByText(method)).toBeInTheDocument();
    }
  });

  it("links every public page and the legal pages, for a visitor too", () => {
    session.signedIn = false;
    render(<SiteFooter />);
    const links = footerColumns.flatMap((column) => column.links);
    expect(links.map((link) => link.href)).toEqual(
      expect.arrayContaining(["/dieu-khoan", "/bao-mat"]),
    );
    // Each page once: the footer listed the account request and the legal pages twice.
    for (const { label, href } of links) {
      expect(screen.getByRole("link", { name: label })).toHaveAttribute("href", href);
    }
    expect(screen.getByRole("link", { name: "Mở tài khoản doanh nghiệp" })).toBeInTheDocument();
    // A visitor's account column offers only what opens without a session.
    expect(screen.queryByRole("link", { name: "Chat tư vấn" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
  });

  it("calls the products cups and kraft bags, never bowls or boxes", () => {
    const { container } = render(<SiteFooter />);
    expect(container).toHaveTextContent("Ly và túi kraft in theo thiết kế");
    // Word by word: \b does not see Vietnamese letters as part of a word.
    const words = (container.textContent ?? "").toLowerCase().split(/[\s,.;:()]+/);
    expect(words).not.toContain("tô");
    expect(words).not.toContain("hộp");
  });

  it("offers bank transfer only, no card brand (installments are paid by transfer)", () => {
    render(<SiteFooter />);
    const methods = screen.getByRole("list", { name: "Phương thức thanh toán" });
    expect(methods).toHaveTextContent("VietQR");
    expect(methods).toHaveTextContent("Chuyển khoản ngân hàng");
    expect(methods).not.toHaveTextContent(/Visa|Mastercard/);
  });

  it("makes no retail promise and names everything in Vietnamese (SF-UX-4, SF-UX-5)", () => {
    const { container } = render(<SiteFooter />);
    for (const retail of [
      /Đổi trả 7 ngày/,
      /2–4 ngày/,
      /thẻ/i,
      /Sales chat/,
      /Customer portal/,
      /Catalog/,
      /mobile-first/,
    ]) {
      expect(container).not.toHaveTextContent(retail);
    }
    expect(screen.getByRole("link", { name: "Chat tư vấn" })).toHaveAttribute("href", "/chat");
  });

  it("links to the request for a business account (KE-HOACH sales owner §10.7)", () => {
    session.signedIn = false;
    render(<SiteFooter />);
    for (const link of screen.getAllByRole("link", { name: "Mở tài khoản doanh nghiệp" })) {
      expect(link).toHaveAttribute("href", "/mo-tai-khoan");
    }
  });

  it("links only to pages that exist: the public privacy page, not the old account one (a 404)", () => {
    render(<SiteFooter />);
    for (const link of screen.getAllByRole("link", { name: "Bảo vệ dữ liệu cá nhân" })) {
      expect(link).toHaveAttribute("href", "/bao-mat");
    }
    const hrefs = footerColumns.flatMap((column) => column.links.map((link) => link.href));
    expect(hrefs).not.toContain("/account/privacy");
  });
});

describe("StorefrontShell", () => {
  it("drops the floating cart button and keeps the chat button", () => {
    navigation.pathname = "/";
    render(
      <StorefrontShell>
        <p>Nội dung</p>
      </StorefrontShell>,
    );
    expect(screen.queryByLabelText("Mở giỏ hàng")).toBeNull();
    // The header, the footer and the floating button: one name for the chat everywhere (SF-UX-4).
    expect(screen.getAllByRole("link", { name: "Chat tư vấn" })).toHaveLength(3);
    expect(screen.getByText("Nội dung")).toBeInTheDocument();
  });

  it("hides the chat button on chat pages so it does not cover the composer", () => {
    navigation.pathname = "/chat/c1";
    render(
      <StorefrontShell>
        <p>Nội dung</p>
      </StorefrontShell>,
    );
    // Only the header's and the footer's: no floating button over the composer.
    expect(screen.getAllByRole("link", { name: "Chat tư vấn" })).toHaveLength(2);
  });

  it.each(["/account", "/account/quotes", "/account/orders/o1", "/design/projects/p1"])(
    "hides the floating button on %s, which has its own chat entry (sf-04, sf-10, sf-12)",
    (pathname) => {
      navigation.pathname = pathname;
      const { container } = render(
        <StorefrontShell>
          <p>Nội dung</p>
        </StorefrontShell>,
      );
      expect(screen.getAllByRole("link", { name: "Chat tư vấn" })).toHaveLength(2);
      expect(container.querySelector("[data-chat-fab-space]")).toBeNull();
    },
  );

  it("keeps room under the page on a phone so the floating button covers no content", () => {
    navigation.pathname = "/catalog";
    const { container } = render(
      <StorefrontShell>
        <p>Nội dung</p>
      </StorefrontShell>,
    );
    const space = container.querySelector("[data-chat-fab-space]");
    expect(space).not.toBeNull();
    expect(space).toHaveAttribute("aria-hidden", "true");
    // 80px ≥ the button (48px) and its offset (20px); only below md, coloured like the footer above it.
    expect(space?.className.split(" ")).toEqual(
      expect.arrayContaining(["h-20", "md:hidden", "bg-bg-surface"]),
    );
    // The last thing on the page, after the footer: nothing scrolls past it.
    expect(space?.previousElementSibling?.tagName).toBe("FOOTER");
  });

  it("keeps no room on the chat thread, where the button is hidden", () => {
    navigation.pathname = "/chat/c1";
    const { container } = render(
      <StorefrontShell footer={false}>
        <p>Nội dung</p>
      </StorefrontShell>,
    );
    expect(container.querySelector("[data-chat-fab-space]")).toBeNull();
  });
});
