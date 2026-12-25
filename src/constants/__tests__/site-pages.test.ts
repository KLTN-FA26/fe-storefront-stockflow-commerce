import { describe, expect, it } from "vitest";

import { FACTS } from "@/content/facts";
import { CANCELLATION_OPENING } from "@/content/pages/cancellation";
import { FAQ } from "@/content/pages/faq";
import { ORDER_PROCESS } from "@/content/pages/order-process";

import {
  GUIDE_PAGES,
  isPublicPath,
  nextPage,
  POLICY_PAGES,
  PRIVATE_PATH_PREFIXES,
  SITE_PAGE_LIST,
  SITE_PAGES,
  type SitePageKey,
  SITEMAP_PATHS,
  UNLISTED_PATH_PREFIXES,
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
    // An address with a question after it is the same area.
    expect(disallow).toContain("/search?");
    // `/chat` alone would also block /chat-lieu.
    expect(disallow).not.toContain("/chat");
  });

  it("lets a crawler read the pages that ask not to be listed", async () => {
    const { default: robots } = await import("@/app/robots");
    const rules = robots().rules;
    const disallow = [(Array.isArray(rules) ? rules[0] : rules)?.disallow ?? []].flat();
    for (const prefix of UNLISTED_PATH_PREFIXES)
      expect(disallow.some((path) => path.startsWith(prefix))).toBe(false);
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
        [...PRIVATE_PATH_PREFIXES, ...UNLISTED_PATH_PREFIXES].some(
          (prefix) => path === prefix || path.startsWith(`${prefix}/`),
        ),
      ).toBe(false);
    }
  });

  it("dates each page in the sitemap by its own text", async () => {
    const { default: sitemap } = await import("@/app/sitemap");
    const dated = new Map(
      sitemap().map(({ url, lastModified }) => [new URL(url).pathname, lastModified]),
    );
    expect(dated.get("/giao-hang")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dated.get("/")).toBeUndefined();
  });

  it("menus point only at content pages", () => {
    for (const page of [...POLICY_PAGES, ...GUIDE_PAGES]) {
      expect(SITE_PAGE_LIST).toContain(page);
    }
  });
});

describe("the way through the pages", () => {
  it("leads from the products through every page once, to the contacts", () => {
    const seen: SitePageKey[] = ["products"];
    const keyOf = (href: string) =>
      (Object.keys(SITE_PAGES) as SitePageKey[]).find((key) => SITE_PAGES[key].href === href)!;
    for (let next = nextPage("products"); next; next = nextPage(seen.at(-1)!))
      seen.push(keyOf(next.href));
    expect(seen).toHaveLength(SITE_PAGE_LIST.length);
    expect(new Set(seen).size).toBe(SITE_PAGE_LIST.length);
    expect(seen.at(-1)).toBe("contact");
  });

  it("never ends on the colour a page itself opened on, nor shows one twice in a menu", () => {
    for (const key of Object.keys(SITE_PAGES) as SitePageKey[])
      expect(nextPage(key)?.tone).not.toBe(SITE_PAGES[key].tone);
    for (const menu of [GUIDE_PAGES, POLICY_PAGES])
      expect(new Set(menu.map(({ tone }) => tone)).size).toBe(menu.length);
  });
});

describe("what a page is said to hold", () => {
  const { says } = SITE_PAGES.faq;
  it("gives the figures the page itself gives", () => {
    expect(says).toContain(String(FAQ.groups.flatMap(({ items }) => items).length));
    expect(SITE_PAGES.orderProcess.says).toContain(
      String(ORDER_PROCESS.phases.flatMap(({ steps }) => steps).length),
    );
    expect(SITE_PAGES.printSamples.says).toContain(`${FACTS.freeSampleRounds} lần`);
    expect(SITE_PAGES.returns.says).toContain(`${FACTS.returnWindowDays} ngày`);
    expect(SITE_PAGES.cancellation.says).toContain(CANCELLATION_OPENING.fee);
  });
});
