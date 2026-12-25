import { BRAND } from "@/constants";

import type { Metadata } from "next";

import type { PageText } from "./types";

/**
 * The storefront's public origin, for the sitemap, robots, canonical links and the pictures of a shared link. Read while
 * building (`SITE_URL`, see .env.example), since the public pages are made then; without it the address Vercel serves
 * the project at, else the local one, so a missing value never produces another site's links.
 */
const deployedAt = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (
  process.env.SITE_URL || (deployedAt ? `https://${deployedAt}` : "http://localhost:3000")
).replace(/\/+$/, "");

/** What the site is, where a page has no words of its own for it. */
export const SITE_DESCRIPTION =
  "Ly giấy, ly nhựa và túi kraft in theo thiết kế riêng cho khách hàng doanh nghiệp. Đặt hàng theo thùng, có hợp đồng và hóa đơn GTGT.";

/** A page's own title, description and canonical address (SO-DO-TRANG.md §6). Its picture is the route's own file. */
export function pageMetadata(path: string, page: PageText): Metadata {
  const title = page.seoTitle ?? page.title;
  return {
    title,
    description: page.description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description: page.description,
      url: path,
      siteName: BRAND.shortName,
      locale: "vi_VN",
      type: "website",
    },
  };
}
