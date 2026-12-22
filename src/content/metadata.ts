import type { Metadata } from "next";

/**
 * The storefront's public origin, for the sitemap, robots and canonical links. Server-only (`SITE_URL`, see
 * .env.example); without it the address Vercel serves the project at, else the local one, so a missing value never
 * produces another site's links.
 */
const deployedAt = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (
  process.env.SITE_URL || (deployedAt ? `https://${deployedAt}` : "http://localhost:3000")
).replace(/\/+$/, "");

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
