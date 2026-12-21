import type { Metadata } from "next";

/**
 * The storefront's public origin, for the sitemap, robots and canonical links. Server-only (`SITE_URL`, see
 * .env.example); without it the local address, so a missing value never produces another site's links.
 */
export const SITE_URL = (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/+$/, "");

/** A content page's own title, description and canonical address (SO-DO-TRANG.md §6). */
export function pageMetadata(path: string, page: { title: string; description: string }): Metadata {
  return {
    title: page.title,
    description: page.description,
    alternates: { canonical: path },
    openGraph: {
      title: page.title,
      description: page.description,
      url: path,
      locale: "vi_VN",
      type: "website",
    },
  };
}
