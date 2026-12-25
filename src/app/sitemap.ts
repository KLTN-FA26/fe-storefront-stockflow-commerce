import { SITE_PAGES, SITEMAP_PATHS, type SitePageKey } from "@/constants/site-pages";
import { SITE_URL } from "@/content/metadata";
import { SITE_TEXTS } from "@/content/site-texts";

import type { MetadataRoute } from "next";

/** The day a page's text last changed, where the page itself says so; never the day of the build. */
const changed = new Map(
  (Object.keys(SITE_PAGES) as SitePageKey[]).map((key) => [
    SITE_PAGES[key].href as string,
    SITE_TEXTS[key].updated,
  ]),
);

/** The static public pages (SO-DO-TRANG.md §6); a contract's verification page is not listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  return SITEMAP_PATHS.map((path) => ({
    url: `${SITE_URL}${path === "/" ? "" : path}`,
    lastModified: changed.get(path),
  }));
}
