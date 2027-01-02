import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, render as rtlRender, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { StorefrontShell } from "@/components/storefront/storefront-shell";
import { publishCurrentSearch } from "@/features/catalog/current-search-store";
import { signIn, signOut } from "@/test/render";

import { AccountEntry } from "../customer-parts";
import { HeaderSearch } from "../header-search";
import {
  footerColumns,
  guideMenu,
  mainLinks,
  policyMenu,
  supportLinks,
  publicLinks,
  publicTrailingLinks,
} from "../nav-config";
import { SiteFooter } from "../site-footer";
import { SiteHeader } from "../site-header";

const navigation = vi.hoisted(() => ({ pathname: "/", push: vi.fn() }));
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
  useRouter: () => ({ push: navigation.push }),
}));

// The header search and the cart badge read the session and the cart; the app provides the cache.
const render = (ui: ReactElement) =>
  rtlRender(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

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

const hrefs = (links: readonly HTMLElement[]) => links.map((link) => link.getAttribute("href"));

describe("SiteHeader", () => {
  it("gives a customer a row of their own under the public one", async () => {
    render(<SiteHeader />);
    const own = await screen.findByRole("navigation", { name: "Đặt in" });
    expect(
      within(own)
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual(mainLinks.map(({ label, href }) => [label, href]));
    expect(screen.getByRole("search")).toBeInTheDocument();
  });

  it("has one search, in the first row on a wide window and in the second below it", async () => {
    render(<SiteHeader />);
    const links = await screen.findByRole("navigation", { name: "Đặt in" });
    expect(links.parentElement).toContainElement(screen.getByRole("search"));
    cleanup();

    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query === "(min-width: 80rem)",
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    render(<SiteHeader />);
    const search = await screen.findByRole("search");
    const work = await screen.findByRole("navigation", { name: "Đặt in" });
    expect(work.parentElement).not.toContainElement(search);
    vi.unstubAllGlobals();
  });

  it("offers no search for goods above a conversation, which has a search of its own", async () => {
    navigation.pathname = "/chat/c4a70000";
    render(<SiteHeader />);
    await screen.findByRole("navigation", { name: "Đặt in" });
    expect(screen.queryByRole("search")).not.toBeInTheDocument();
    navigation.pathname = "/";
  });

  // The page on materials has an address that begins like the chat's.
  it("does not take /chat-lieu for the chat", async () => {
    navigation.pathname = "/chat-lieu";
    render(<SiteHeader />);
    expect(await screen.findByRole("search")).toBeInTheDocument();
    navigation.pathname = "/";
  });

  it("leaves the quote request to a visitor: a customer asks from a design project", async () => {
    render(<SiteHeader />);
    const own = await screen.findByRole("navigation", { name: "Đặt in" });
    expect(within(own).getByRole("link", { name: "Dự án thiết kế" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Yêu cầu báo giá" })).not.toBeInTheDocument();
  });

  describe("says where in the customer's own work a page lies", () => {
    afterEach(() => {
      navigation.pathname = "/";
    });

    it.each<[string, string | null, string | null]>([
      ["/account/orders", "Đơn hàng", "page"],
      // What belongs to the orders has no entry of its own: it is found among them.
      ["/account/quotes", "Đơn hàng", "true"],
      ["/account/quotes/q1", "Đơn hàng", "true"],
      ["/my-designs/print-samples", "Đơn hàng", "true"],
      ["/account/returns", "Đơn hàng", "true"],
      ["/account/payments", "Thanh toán", "page"],
      ["/account/invoices", "Thanh toán", "true"],
      ["/design/projects/p1", "Dự án thiết kế", "page"],
      // The catalogue is under "Sản phẩm", in the row above.
      ["/search", null, null],
      // The company's own pages lie behind its name.
      ["/account", null, null],
      ["/account/addresses", null, null],
    ])("%s: %s", async (pathname, label, current) => {
      navigation.pathname = pathname;
      render(<SiteHeader />);
      const own = await screen.findByRole("navigation", { name: "Đặt in" });
      const marked = within(own)
        .getAllByRole("link")
        .filter((link) => link.hasAttribute("aria-current"));
      expect(marked.map((link) => [link.textContent, link.getAttribute("aria-current")])).toEqual(
        label ? [[label, current]] : [],
      );
    });
  });

  it("names the wordmark and the account links, which show only an icon on small screens", () => {
    session.signedIn = false;
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "StockFlow – Trang chủ" })).toHaveAttribute(
      "href",
      "/",
    );
    // Signed out here: the entry is the sign-in link, named even where only its icon shows.
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
  });

  it("has no retail category that leads nowhere but the catalogue (SF-UX-5)", async () => {
    navigation.pathname = "/catalog/ly-giay-12oz";
    render(<SiteHeader />);
    await screen.findByRole("navigation", { name: "Đặt in" });
    const products = screen.getByRole("link", { name: "Sản phẩm" });
    expect(products).toHaveAttribute("href", "/san-pham");
    expect(products).toHaveAttribute("aria-current", "true");
    expect(screen.queryByRole("link", { name: "Danh mục đặt in" })).not.toBeInTheDocument();
    navigation.pathname = "/";
    for (const retail of ["Áo & hoodie", "Quà tặng in ấn", "Ấn phẩm doanh nghiệp"]) {
      expect(screen.queryByRole("link", { name: retail })).not.toBeInTheDocument();
    }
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
  beforeEach(() => {
    session.signedIn = false;
  });

  it("shows the public pages and the two menus, no search and no chat", async () => {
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
    for (const { label } of [guideMenu, policyMenu])
      expect(within(nav).getByRole("button", { name: label })).toBeInTheDocument();
    // What only a customer has is loaded on demand: a visitor's browser never asks for it.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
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
    ])("on %s is marked once in the row: %s", (pathname, label) => {
      navigation.pathname = pathname;
      render(<SiteHeader />);
      const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
      const entries = [...within(nav).getAllByRole("link"), ...within(nav).getAllByRole("button")];
      const marked = entries.filter((entry) => entry.matches("[aria-current], [data-current]"));
      // A menu's button also says, to a screen reader, which of its pages is open.
      expect(marked.map((entry) => entry.textContent?.split(", đang xem: ")[0])).toEqual(
        label ? [label] : [],
      );
      // The bar is the current entry's alone: a hover must not be able to look like it.
      for (const entry of entries) {
        expect(entry.className).not.toMatch(/hover:after|hover:text-accent/);
        expect(entry.className.includes("after:bg-ink-primary")).toBe(marked.includes(entry));
      }
    });
  });

  it("keeps every public page in reach once signed in, beside the customer's own work", () => {
    session.signedIn = true;
    render(<SiteHeader />);
    const nav = screen.getByRole("navigation", { name: "Điều hướng chính" });
    expect(hrefs(within(nav).getAllByRole("link"))).toEqual(
      [...publicLinks, ...publicTrailingLinks].map(({ href }) => href),
    );
    for (const { label } of [guideMenu, policyMenu])
      expect(within(nav).getByRole("button", { name: label })).toBeInTheDocument();
  });
});

describe("the header on the page its button leads to", () => {
  afterEach(() => {
    navigation.pathname = "/";
  });

  it("leaves the button out, and marks the entry of the page", () => {
    session.signedIn = false;
    navigation.pathname = "/mo-tai-khoan";
    render(<SiteHeader />);
    expect(screen.queryByRole("link", { name: "Yêu cầu báo giá" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Mở tài khoản" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});

describe("the header's menus", () => {
  beforeEach(() => {
    session.signedIn = false;
    navigation.pathname = "/huy-don";
  });
  afterEach(() => {
    navigation.pathname = "/";
  });

  const policy = () =>
    screen.getByRole("button", { name: `${policyMenu.label}, đang xem: Hủy đơn hàng` });

  it("open under the header on every page of theirs, and mark the one being read", async () => {
    render(<SiteHeader />);
    expect(screen.queryByRole("link", { name: /^Thanh toán / })).not.toBeInTheDocument();
    await userEvent.click(policy());
    expect(policy()).toHaveAttribute("aria-expanded", "true");
    const panel = document.getElementById(policy().getAttribute("aria-controls") ?? "");
    const leaves = within(panel!).getAllByRole("link");
    expect(hrefs(leaves)).toEqual(policyMenu.links.map(({ href }) => href));
    // Under each name what one comes for: the menu answers the short questions itself.
    expect(leaves[1]).toHaveTextContent(policyMenu.links[1]!.says);
    expect(leaves.filter((leaf) => leaf.matches('[aria-current="page"]'))).toEqual([
      screen.getByRole("link", { name: /^Hủy đơn hàng / }),
    ]);
  });

  it("open on another page than theirs without looking like the place one is at", async () => {
    render(<SiteHeader />);
    const guide = screen.getByRole("button", { name: guideMenu.label });
    await userEvent.click(guide);
    expect(guide).toHaveAttribute("aria-expanded", "true");
    expect(guide.className).not.toContain("after:bg-ink-primary");
    expect(policy().className).toContain("after:bg-ink-primary");
  });

  it("close on Escape and give the focus back to their button", async () => {
    render(<SiteHeader />);
    policy().focus();
    await userEvent.keyboard("{Enter}{Tab}");
    expect(screen.getByRole("link", { name: /^Thanh toán / })).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(policy()).toHaveFocus();
    expect(policy()).toHaveAttribute("aria-expanded", "false");
  });

  it("close when the focus or a press goes elsewhere", async () => {
    render(<SiteHeader />);
    await userEvent.click(policy());
    await userEvent.click(screen.getByRole("button", { name: guideMenu.label }));
    expect(policy()).toHaveAttribute("aria-expanded", "false");
    expect(screen.getByRole("button", { name: guideMenu.label })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await userEvent.click(document.body);
    expect(screen.getByRole("button", { name: guideMenu.label })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
  });
});

describe("the colour of the header", () => {
  afterEach(() => {
    navigation.pathname = "/";
  });

  it.each(["/", "/lien-he", "/account/orders", "/khong-co-trang-nay"])(
    "is white on %s",
    (pathname) => {
      navigation.pathname = pathname;
      render(<SiteHeader />);
      expect(screen.getByRole("banner").getAttribute("style")).toContain("--page-white");
    },
  );
});

describe("the customer's own name in the header", () => {
  beforeEach(() => signIn());
  afterEach(() => {
    signOut();
    navigation.pathname = "/";
  });

  it("opens what belongs to the company, and the way out", async () => {
    render(<AccountEntry className="x" />);
    const name = await screen.findByRole("button", { name: "Tài khoản của Khách" });
    expect(name).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("link", { name: "Đăng nhập" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sổ địa chỉ" })).not.toBeInTheDocument();

    await userEvent.click(name);
    const menu = within(screen.getByRole("navigation", { name: "Tài khoản" }));
    expect(
      menu.getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["Thông tin công ty", "/account"],
      ["Sổ địa chỉ", "/account/addresses"],
      ["Mật khẩu", "/account/security"],
    ]);
    expect(menu.getByRole("button", { name: "Đăng xuất" })).toBeInTheDocument();
  });

  it("marks the page of the company one is on, and no other", async () => {
    navigation.pathname = "/account/addresses";
    render(<AccountEntry className="x" />);
    await userEvent.click(await screen.findByRole("button", { name: "Tài khoản của Khách" }));
    const links = within(screen.getByRole("navigation", { name: "Tài khoản" })).getAllByRole(
      "link",
    );
    expect(links.filter((link) => link.hasAttribute("aria-current"))).toEqual([
      screen.getByRole("link", { name: "Sổ địa chỉ", current: "page" }),
    ]);
  });
});

describe("SiteFooter", () => {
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
    // The open page is told, and told once.
    expect(
      links.filter(({ label }) => screen.getByRole("link", { name: label }).ariaCurrent),
    ).toEqual([]);
    // A visitor's account column offers only what opens without a session.
    expect(screen.queryByRole("link", { name: "Chat tư vấn" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute("href", "/login");
  });

  it("never speaks of bowls or boxes: the company prints cups and kraft bags", () => {
    const { container } = render(<SiteFooter />);
    // Word by word: \b does not see Vietnamese letters as part of a word.
    const words = (container.textContent ?? "").toLowerCase().split(/[\s,.;:()]+/);
    expect(words).not.toContain("tô");
    expect(words).not.toContain("hộp");
  });

  it("offers bank transfer only: no card brand, and no code that may not be there", () => {
    render(<SiteFooter />);
    const footer = screen.getByRole("contentinfo");
    expect(footer).toHaveTextContent("Thanh toán bằng chuyển khoản ngân hàng");
    expect(footer).not.toHaveTextContent(/Visa|Mastercard|VietQR/);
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
  const chats = () => screen.findAllByRole("link", { name: /^Chat tư vấn/ });
  const page = (footer = true) => (
    <StorefrontShell footer={footer}>
      <p>Nội dung</p>
    </StorefrontShell>
  );
  afterEach(() => {
    navigation.pathname = "/";
  });

  it("lets the keyboard pass the header: its first stop leads to the page itself", async () => {
    render(page());
    await userEvent.tab();
    const skip = screen.getByRole("link", { name: "Tới nội dung chính" });
    expect(skip).toHaveFocus();
    expect(skip).toHaveAttribute("href", `#${screen.getByRole("main").id}`);
  });

  it("drops the floating cart button and keeps the chat button", async () => {
    render(page());
    // The footer and the floating button: one name for the chat everywhere (SF-UX-4).
    await vi.waitFor(async () => expect(await chats()).toHaveLength(2));
    for (const chat of await chats()) expect(chat).toHaveAttribute("href", "/chat");
    expect(screen.queryByLabelText("Mở giỏ hàng")).toBeNull();
    expect(screen.getByText("Nội dung")).toBeInTheDocument();
  });

  it.each(["/chat/c1", "/design/projects/p1"])(
    "hides the floating button on %s, which has its own chat entry (sf-04, sf-12)",
    async (pathname) => {
      navigation.pathname = pathname;
      const { container } = render(page());
      await screen.findByRole("navigation", { name: "Đặt in" });
      await vi.waitFor(async () => expect(await chats()).toHaveLength(1));
      expect(container.querySelector("[data-chat-fab-space]")).toBeNull();
    },
  );

  it.each(["/account", "/account/quotes", "/account/orders/o1"])(
    "keeps the floating button off %s on a phone alone (sf-10)",
    async (pathname) => {
      navigation.pathname = pathname;
      const { container } = render(page());
      await vi.waitFor(() =>
        expect(container.querySelector("[data-chat-fab-space]")).toHaveClass("max-sm:hidden"),
      );
      expect(await chats()).toHaveLength(2);
    },
  );

  it("keeps room under the page so the floating button covers no content", async () => {
    navigation.pathname = "/catalog";
    const { container } = render(page());
    await vi.waitFor(() =>
      expect(container.querySelector("[data-chat-fab-space]")).toBeInTheDocument(),
    );
    const space = container.querySelector("[data-chat-fab-space]");
    expect(space).toHaveAttribute("aria-hidden", "true");
    // 80px ≥ the button (48px) and its offset (20px); coloured like the footer above it.
    expect(space?.className.split(" ")).toEqual(expect.arrayContaining(["h-20", "bg-stock-ink"]));
    // The last thing on the page, after the footer: nothing scrolls past it.
    expect(space?.previousElementSibling?.tagName).toBe("FOOTER");
  });

  it("keeps no room on the chat thread, where the button is hidden", async () => {
    navigation.pathname = "/chat/c1";
    const { container } = render(page(false));
    await screen.findByRole("navigation", { name: "Đặt in" });
    expect(container.querySelector("[data-chat-fab-space]")).toBeNull();
  });
});
