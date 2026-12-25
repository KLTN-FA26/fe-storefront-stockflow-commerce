import { describe, expect, it } from "vitest";

import { BRAND } from "@/constants";
import { SITE_PAGES, type SitePageKey } from "@/constants/site-pages";

import { pageMetadata, SITE_DESCRIPTION } from "../metadata";
import { SITE_TEXTS } from "../site-texts";
import { pageStructuredData, siteStructuredData } from "../structured-data";

const keys = Object.keys(SITE_PAGES) as SitePageKey[];
const titleOf = (key: SitePageKey) => SITE_TEXTS[key].seoTitle ?? SITE_TEXTS[key].title;

describe("what a page says of itself to a search engine", () => {
  it.each(keys)("%s: a title and a description no result has to cut", (key) => {
    expect(`${titleOf(key)} | ${BRAND.shortName}`.length).toBeLessThanOrEqual(60);
    expect(SITE_TEXTS[key].description.length).toBeLessThanOrEqual(155);
    expect(SITE_TEXTS[key].description.length).toBeGreaterThan(70);
  });

  it("no two pages share a title or a description", () => {
    expect(new Set(keys.map(titleOf)).size).toBe(keys.length);
    expect(new Set(keys.map((key) => SITE_TEXTS[key].description)).size).toBe(keys.length);
    expect(SITE_DESCRIPTION.length).toBeLessThanOrEqual(155);
  });

  it("a shared link carries the same words and the site's name", () => {
    const { title, openGraph } = pageMetadata("/lien-he", SITE_TEXTS.contact);
    expect(openGraph).toMatchObject({ title, url: "/lien-he", siteName: BRAND.shortName });
  });
});

describe("structured data", () => {
  it("names the company by what the back end holds, and leaves out what it does not", () => {
    const read = (value: object) => JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
    const [bare] = siteStructuredData(null)["@graph"];
    for (const field of ["legalName", "taxID", "telephone", "address"])
      expect(read(bare!)).not.toHaveProperty(field);
  });

  it("places a page under the home page and dates it by its text", () => {
    const { breadcrumb, dateModified } = pageStructuredData("delivery");
    expect(breadcrumb.itemListElement.map(({ name }) => name)).toEqual(["Trang chủ", "Giao hàng"]);
    expect(dateModified).toBe(SITE_TEXTS.delivery.updated);
  });
});
