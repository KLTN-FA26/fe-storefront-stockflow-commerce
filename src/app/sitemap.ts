import { SITEMAP_PATHS } from "@/constants/site-pages";
import { SITE_URL } from "@/content/metadata";

import type { MetadataRoute } from "next";

/** The static public pages (SO-DO-TRANG.md §6); a contract's verification page is not listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return SITEMAP_PATHS.map((path) => ({ url: `${SITE_URL}${path === "/" ? "" : path}` }));
}
