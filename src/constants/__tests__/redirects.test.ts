import type { IncomingMessage } from "node:http";

import { getPathMatch } from "next/dist/shared/lib/router/utils/path-match";
import { matchHas } from "next/dist/shared/lib/router/utils/prepare-destination";
import { describe, expect, it } from "vitest";

import { STOREFRONT_REDIRECTS } from "../redirects";

/** Resolves a URL the way Next applies `redirects()`: first source + `has` match wins. */
function redirectOf(url: string): string | undefined {
  const { pathname, searchParams } = new URL(url, "http://shop.test");
  const query = Object.fromEntries(searchParams);
  const request = { headers: {}, cookies: {} } as unknown as IncomingMessage;
  for (const rule of STOREFRONT_REDIRECTS) {
    const params = getPathMatch(rule.source, { removeUnnamedParams: true, strict: true })(pathname);
    if (!params) continue;
    if (rule.has && !matchHas(request, query, rule.has)) continue;
    return rule.destination.replace(/:(\w+)/g, (_, name: string) => String(params[name]));
  }
  return undefined;
}

describe("storefront redirects (next.config.ts)", () => {
  it("leads the former list of contracts to the orders, which hold them", () => {
    expect(redirectOf("/account/contracts")).toBe("/account/orders");
  });

  it("sends a catalogue search to /search (SCRUM-469)", () => {
    expect(redirectOf("/catalog?q=hoodie&sort=title")).toBe("/search");
  });

  it("leaves the catalogue alone without a search text", () => {
    expect(redirectOf("/catalog")).toBeUndefined();
    expect(redirectOf("/catalog?q=")).toBeUndefined();
    expect(redirectOf("/catalog?page=2")).toBeUndefined();
  });

  it("leaves every /catalog/<segment> to the routes, so a new /catalog page is never hijacked", () => {
    // Old product links are redirected by catalog/[slug]/page.tsx: a static route wins over it.
    expect(redirectOf("/catalog/ly-giay-2-lop-8oz")).toBeUndefined();
    expect(redirectOf("/catalog/categories")).toBeUndefined();
    expect(redirectOf("/catalog/products")).toBeUndefined();
    expect(redirectOf("/search?q=hoodie")).toBeUndefined();
  });

  it("keeps the old returns page address working after the rename", () => {
    expect(redirectOf("/doi-tra-khieu-nai")).toBe("/tra-hang-khieu-nai");
    expect(redirectOf("/tra-hang-khieu-nai")).toBeUndefined();
  });

  it("sends the BE order link /orders/{uuid} to the customer's order page", () => {
    const id = "0e380000-0000-4000-8000-000000000201";
    expect(redirectOf(`/orders/${id}`)).toBe(`/account/orders/${id}`);
    expect(redirectOf("/orders/not-a-uuid")).toBeUndefined();
    expect(redirectOf(`/account/orders/${id}`)).toBeUndefined();
  });

  it("sends the old design decision link /designs/{uuid} to the design page (SF-UX-13)", () => {
    const id = "418eb759-eb5d-9cac-e62d-4bd9b766c254";
    expect(redirectOf(`/designs/${id}`)).toBe(`/design/${id}`);
    expect(redirectOf(`/designs/${id.toUpperCase()}`)).toBe(`/design/${id.toUpperCase()}`);
    expect(redirectOf("/designs/not-a-uuid")).toBeUndefined();
    expect(redirectOf(`/designs/${id}/extra`)).toBeUndefined();
    expect(redirectOf(`/design/${id}`)).toBeUndefined();
  });

  it("leaves the BE links that are storefront pages already alone (/einvoices, /chat)", () => {
    const id = "0e380000-0000-4000-8000-000000000201";
    expect(redirectOf(`/einvoices/${id}`)).toBeUndefined();
    expect(redirectOf(`/chat/${id}`)).toBeUndefined();
  });
});
