import { render, screen, within } from "@testing-library/react";
import { lazy } from "react";
import { prerender } from "react-dom/static";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MOCK_PRINT_FACTS, MOCK_SELLER_PROFILE } from "@/lib/api/mock-site-info";

import { printFactsDtoSchema, sellerProfileDtoSchema } from "../schemas";
import { readPrintFacts, readSellerProfile } from "../server";

import type * as Live from "../components/live";
import type { ReactNode } from "react";

const app = vi.hoisted(() => ({ isMock: false }));
vi.mock("@/lib/config", () => ({
  get IS_MOCK() {
    return app.isMock;
  },
}));

// The browser reads another company, method and product than the server does, so a block tells who read for it.
vi.mock("../queries", () => ({
  useSellerProfile: () => ({
    data: sellerProfileDtoSchema.parse({ legalName: "Công ty Trình Duyệt", phone: "028 1111" }),
    isPending: false,
    refetch: vi.fn(),
  }),
  usePrintFacts: () => ({
    data: printFactsDtoSchema.parse({
      productTypes: [{ code: "CUP_PP", name: "Ly trình duyệt" }],
      methods: [
        { code: "UV", name: "In UV", offers: [{ productTypeCode: "CUP_PP", layout: "ONE_SIDE" }] },
      ],
    }),
    isPending: false,
    refetch: vi.fn(),
  }),
}));

const backEnd = vi.fn<typeof fetch>();
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** What the back end says to both reads: a fresh database's answers, or those given. */
function answer(seller: unknown = MOCK_SELLER_PROFILE, facts: unknown = MOCK_PRINT_FACTS) {
  backEnd.mockImplementation(async (url) => json(String(url).endsWith("/seller") ? seller : facts));
}

beforeEach(() => {
  vi.stubEnv("API_URL", "http://back-end.test/api/v1");
  vi.stubGlobal("fetch", backEnd);
  answer();
});
afterEach(() => {
  app.isMock = false;
  backEnd.mockReset();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

/** The HTML a page carries for a block. Not RTL's to draw: a component that awaits runs on the server only. */
async function htmlOf(block: ReactNode): Promise<string> {
  const { prelude } = await prerender(block);
  return new Response(prelude).text();
}

const COMPANY = { server: MOCK_SELLER_PROFILE.legalName, browser: "Công ty Trình Duyệt" };
const PHONE = { server: MOCK_SELLER_PROFILE.phone, browser: "028 1111" };
const METHOD = { server: "In offset khô", browser: "In UV" };
const GOODS = { server: "Ly giấy, ly nhựa:", browser: "Ly trình duyệt:" };

/** Every block, each from its own file as the pages import them. */
const blocks = async () => ({
  ...(await import("../components/seller-blocks")),
  ...(await import("../components/print-sections")),
  ...(await import("../components/product-facts")),
});
const siteInfo = await blocks();
type SiteInfo = typeof siteInfo;

/**
 * The blocks as the browser meets them on a first visit: nothing of theirs has been asked for yet, and the page's data
 * names what a client file exports by a lazy reference (React takes no lazy inside a lazy).
 */
async function firstVisit(): Promise<SiteInfo> {
  vi.resetModules();
  vi.doMock("../components/live", async (importOriginal) =>
    Object.fromEntries(
      Object.entries(await importOriginal<typeof Live>()).map(([name, component]) => [
        name,
        lazy(async () => ({ default: component })),
      ]),
    ),
  );
  return blocks();
}

describe.each([
  { name: "FooterLegalBlock", blockOf: (from: SiteInfo) => <from.FooterLegalBlock />, ...COMPANY },
  { name: "SellerDetails", blockOf: (from: SiteInfo) => <from.SellerDetails />, ...COMPANY },
  { name: "SellerImprint", blockOf: (from: SiteInfo) => <from.SellerImprint />, ...COMPANY },
  { name: "SellerContacts", blockOf: (from: SiteInfo) => <from.SellerContacts />, ...PHONE },
  { name: "PrintComparison", blockOf: (from: SiteInfo) => <from.PrintComparison />, ...METHOD },
  { name: "PrintMatrix", blockOf: (from: SiteInfo) => <from.PrintMatrix />, ...GOODS },
  {
    name: "ProductTypeFacts",
    blockOf: (from: SiteInfo) => <from.ProductTypeFacts codes={["CUP_PP"]} />,
    ...METHOD,
  },
])("$name", ({ blockOf, server, browser }) => {
  it("is in the page's HTML when the server has read, with nothing left to wait for", async () => {
    const html = await htmlOf(blockOf(siteInfo));
    const page = document.createElement("div");
    page.innerHTML = html;
    expect(within(page).getByText(server)).toHaveTextContent(server);
    expect(html).not.toContain(browser);
    // `<!--$` marks a Suspense boundary, whose content may come hidden at the end of the document.
    expect(html).not.toMatch(/Đang tải|<!--\$/);
  });

  it("is read by the browser when the server could not", async () => {
    backEnd.mockRejectedValue(new TypeError("fetch failed"));
    const html = await htmlOf(blockOf(siteInfo));
    expect(html).toContain(browser);
    expect(html).not.toContain(server);
  });

  it("holds its place, then shows what the browser read, when the server has no back end", async () => {
    vi.stubEnv("API_URL", "");
    const { container } = render(blockOf(await firstVisit()));
    // Said in a line, or by the name of the bars that stand for the lines to come.
    expect(container.innerHTML).toContain("Đang tải");
    expect(await screen.findByText(browser)).toBeInTheDocument();
    expect(backEnd).not.toHaveBeenCalled();
  });
});

describe("an answer that does not fill a block", () => {
  it("leaves a company without a legal name to the browser", async () => {
    answer({ taxCode: "0312345678" });
    for (const Block of [
      siteInfo.FooterLegalBlock,
      siteInfo.SellerDetails,
      siteInfo.SellerImprint,
    ]) {
      const html = await htmlOf(<Block />);
      expect(html).toContain(COMPANY.browser);
      expect(html).not.toContain("0312345678");
    }
  });

  it("leaves an empty print configuration to the browser", async () => {
    answer(undefined, { productTypes: [], methods: [] });
    expect(await htmlOf(<siteInfo.PrintComparison />)).toContain(METHOD.browser);
    expect(await htmlOf(<siteInfo.PrintMatrix />)).toContain(GOODS.browser);
  });

  it("says itself that the company has set no phone, and leaves out an address it has not", async () => {
    answer({ legalName: "Công ty A" });
    const html = await htmlOf(<siteInfo.SellerContacts />);
    expect(html).toContain("Hiện chưa có số điện thoại chung");
    expect(html).not.toContain(PHONE.browser);
    expect(await htmlOf(<siteInfo.SellerAddress />)).toBe("");
    answer();
    // Each part of it is held together in a piece of its own; read on, it is the address as it was given.
    const said = (await htmlOf(<siteInfo.SellerAddress />)).replace(/<[^>]+>/g, "");
    expect(said).toContain(MOCK_SELLER_PROFILE.address);
  });
});

describe("the server's reads", () => {
  it("ask the back end once in five minutes and do not wait for it without end", async () => {
    vi.stubEnv("API_URL", "http://back-end.test/api/v1/");
    await expect(readSellerProfile()).resolves.toMatchObject({ taxCode: "0312345678" });
    await expect(readPrintFacts()).resolves.toMatchObject({ methods: expect.any(Array) });
    const options = {
      headers: { Accept: "application/json" },
      next: { revalidate: 300 },
      signal: expect.any(AbortSignal),
    };
    expect(backEnd.mock.calls).toEqual([
      ["http://back-end.test/api/v1/public/seller", options],
      ["http://back-end.test/api/v1/public/print-facts", options],
    ]);
  });

  it("take the answer out of the API's envelope", async () => {
    answer({ success: true, data: { legalName: "Công ty A" } });
    await expect(readSellerProfile()).resolves.toMatchObject({ legalName: "Công ty A" });
  });

  it.each([
    ["refuses", async () => json({ success: false, code: "SELLER_PROFILE_UNAVAILABLE" }, 503)],
    ["answers with an empty envelope", async () => json({ success: true })],
    ["answers with something else than the contract's", async () => json({ methods: "none" })],
    ["answers with a page", async () => new Response("<html></html>")],
    ["does not answer in time", async () => Promise.reject(new DOMException("", "TimeoutError"))],
  ])("give nothing when the back end %s", async (_, respond) => {
    backEnd.mockImplementation(respond);
    await expect(readPrintFacts()).resolves.toBeNull();
  });

  it("stay out of the mock's way: its answers are the browser's", async () => {
    app.isMock = true;
    await expect(readPrintFacts()).resolves.toBeNull();
    await expect(readSellerProfile()).resolves.toBeNull();
    expect(backEnd).not.toHaveBeenCalled();
  });
});
