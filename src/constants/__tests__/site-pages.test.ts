import { describe, expect, it } from "vitest";

import {
  GUIDE_PAGES,
  isPublicPath,
  POLICY_PAGES,
  PRIVATE_PATH_PREFIXES,
  SITE_PAGE_LIST,
  SITEMAP_PATHS,
} from "../site-pages";

describe("isPublicPath", () => {
  it.each([
    "/",
    "/mo-tai-khoan",
    "/xac-minh-hop-dong/abc123",
    "/giao-hang",
    "/giao-hang/",
    "/cau-hoi-thuong-gap",
  ])("opens %s to a visitor", (path) => {
    expect(isPublicPath(path)).toBe(true);
  });

  it.each([
    "/catalog",
    "/account",
    "/account/orders",
    "/giao-hang/x",
    "/xac-minh-hop-dong",
    "/chat",
  ])("keeps %s behind the session", (path) => {
    expect(isPublicPath(path)).toBe(false);
  });
});

describe("robots", () => {
  it("blocks a private area without blocking a content page that shares its first letters", async () => {
    const { default: robots } = await import("@/app/robots");
    const rules = robots().rules;
    const disallow = (Array.isArray(rules) ? rules[0] : rules)?.disallow ?? [];
    expect(disallow).toContain("/chat$");
    expect(disallow).toContain("/chat/");
    // `/chat` alone would also block /chat-lieu.
    expect(disallow).not.toContain("/chat");
  });
});

describe("site pages", () => {
  it("lists fifteen content pages with distinct addresses, every one public and in the sitemap", () => {
    const hrefs = SITE_PAGE_LIST.map((page) => page.href);
    expect(hrefs).toHaveLength(15);
    expect(new Set(hrefs).size).toBe(15);
    for (const href of hrefs) {
      expect(isPublicPath(href)).toBe(true);
      expect(SITEMAP_PATHS).toContain(href);
    }
  });

  it("puts no private area in the sitemap and no content page under a private prefix", () => {
    for (const path of SITEMAP_PATHS) {
      expect(
        PRIVATE_PATH_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)),
      ).toBe(false);
    }
  });

  it("menus point only at content pages", () => {
    for (const page of [...POLICY_PAGES, ...GUIDE_PAGES]) {
      expect(SITE_PAGE_LIST).toContain(page);
    }
  });
});
