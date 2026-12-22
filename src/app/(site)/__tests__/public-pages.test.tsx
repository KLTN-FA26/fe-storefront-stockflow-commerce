import { readdirSync } from "node:fs";
import path from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, type RenderResult } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { SiteFooter } from "@/components/storefront/shell/site-footer";
import { SiteHeader } from "@/components/storefront/shell/site-header";
import { STOREFRONT_REDIRECTS } from "@/constants/redirects";

import type { ComponentType, ReactElement } from "react";

vi.mock("next/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/lib/auth/use-signed-in", () => ({
  useSignedIn: () => false,
  useHasSession: () => false,
}));
vi.mock("@/components/storefront/theme-toggle", () => ({ ThemeToggle: () => null }));

/** Every page of the app as a route pattern: folders in parentheses are not in the URL, `[x]` takes any segment. */
function routes(dir: string, prefix = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isFile()) return entry.name === "page.tsx" ? [prefix || "/"] : [];
    if (entry.name.startsWith("__")) return [];
    const segment = entry.name.startsWith("(") ? "" : `/${entry.name}`;
    return routes(path.join(dir, entry.name), prefix + segment);
  });
}

const APP_ROUTES_ON_DISK = routes(path.resolve("src/app")).map(
  (route) => new RegExp(`^${route.replace(/\[[^\]]+\]/g, "[^/]+")}$`),
);

const draw = (ui: ReactElement): RenderResult =>
  render(<QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>);

// Vitest runs on Vite's glob; the types here are Next's, whose glob has no eager option.
const modules = import.meta.glob("../*/page.tsx", { eager: true } as never) as unknown as Record<
  string,
  { default: ComponentType }
>;
const PAGES = Object.entries(modules).map(([file, module]) => ({
  url: `/${file.split("/")[1]}`,
  Page: module.default,
}));

const linksOf = ({ container }: RenderResult) =>
  [...container.querySelectorAll("a[href]")].map((link) => link.getAttribute("href") ?? "");

describe("public pages", () => {
  const anchors = new Map<string, Set<string>>();
  const links = new Map<string, string[]>();
  for (const { url, Page } of PAGES) {
    const result = draw(<Page />);
    const ids = [...result.container.querySelectorAll("[id]")].map((element) => element.id);
    anchors.set(url, new Set(ids));
    links.set(url, linksOf(result));
    const titles = result.container.querySelectorAll("h1").length;
    it(`${url} has one h1 and no id twice`, () => {
      expect(titles).toBe(1);
      expect(ids).toHaveLength(new Set(ids).size);
    });
    result.unmount();
  }
  const shell = draw(
    <>
      <SiteHeader />
      <SiteFooter />
    </>,
  );
  links.set("header and footer", linksOf(shell));
  shell.unmount();

  it("finds the pages", () => {
    expect(PAGES.length).toBeGreaterThanOrEqual(15);
  });

  it.each([...links])("%s links only to pages and sections that exist", (from, hrefs) => {
    const dead = hrefs.filter((href) => {
      if (/^(https?:|mailto:|tel:)/.test(href)) return false;
      const [target = "", hash] = href.split("#");
      const page = (target || from).split("?")[0] ?? "";
      const known =
        APP_ROUTES_ON_DISK.some((route) => route.test(page)) ||
        STOREFRONT_REDIRECTS.some((redirect) => redirect.source === page);
      if (!known) return true;
      return Boolean(hash) && anchors.has(page) && !anchors.get(page)?.has(hash ?? "");
    });
    expect(dead).toEqual([]);
  });

  it("keeps the sections other sites and notices may link to", () => {
    const KEPT: Record<string, string[]> = {
      "/thanh-toan": [
        "cac-dot",
        "chuyen-khoan",
        "han-muc",
        "nhac-han",
        "khoan-phi",
        "hoa-don",
        "hoan-tien",
      ],
      "/giao-hang": [
        "cach-giao",
        "theo-doi",
        "dieu-kien",
        "nhan-hang",
        "luu-kho",
        "doi-dia-chi",
        "giao-khong-thanh",
        "giao-thieu",
      ],
      "/huy-don": ["tung-giai-doan", "gui-yeu-cau", "phi-huy", "sau-khi-huy"],
      "/tra-hang-khieu-nai": [
        "thoi-han",
        "cac-buoc",
        "giao-thieu",
        "giao-khong-thanh",
        "khieu-nai",
      ],
      "/dieu-khoan": [
        "ben-ban",
        "ben-mua",
        "hinh-thanh",
        "ky-dien-tu",
        "moc-thoi-gian",
        "dieu-khoan-in-san",
        "thiet-ke",
        "tom-tat",
        "tranh-chap",
      ],
      "/bao-mat": [
        "form-mo-tai-khoan",
        "trong-tai-khoan",
        "khi-ky",
        "nhat-ky",
        "dich-vu-ngoai",
        "trang-xac-minh",
      ],
      "/san-pham": ["theo-thung", "gia", "xem-mau"],
      "/phuong-phap-in": ["so-sanh", "so-luong", "loai-hang", "ai-chon"],
      "/chat-lieu": ["tung-loai", "mau-tren-nen"],
      "/quy-trinh-dat-hang": [
        "mo-tai-khoan",
        "hop-dong",
        "mau-in",
        "tra-sau-giao",
        "cham",
        "xac-minh",
      ],
      "/mau-in-thu": ["cac-buoc", "mien-phi", "nhac", "sau-khi-duyet"],
      "/huong-dan-thiet-ke": ["tep-nhan", "kiem-truoc", "ai-duyet", "mau-man-hinh", "noi-dung"],
      "/gioi-thieu": ["lam-gi", "phap-nhan", "lam-va-giao", "lam-viec-voi-ai"],
      "/cau-hoi-thuong-gap": [
        "so-luong",
        "thiet-ke",
        "bao-gia",
        "thanh-toan",
        "giao-hang",
        "su-co",
        "tai-khoan",
      ],
      "/lien-he": ["co-tai-khoan", "chua-co-tai-khoan", "kenh-khac"],
    };
    for (const [url, ids] of Object.entries(KEPT)) {
      expect([...(anchors.get(url) ?? [])], url).toEqual(expect.arrayContaining(ids));
    }
  });
});
