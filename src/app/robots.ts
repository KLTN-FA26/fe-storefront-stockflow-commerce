import { PRIVATE_PATH_PREFIXES } from "@/constants/site-pages";
import { SITE_URL } from "@/content/metadata";

import type { MetadataRoute } from "next";

/**
 * Crawlers read the public pages and stay out of the customer's areas, which need a session anyway. Each area is
 * matched as itself (`$`), with a question after it and with what is below it (`/`): a bare `/chat` would be a prefix
 * of /chat-lieu too. The sign-in pages are not named here: they say `noindex` themselves, and a crawler kept out would
 * never read that.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: PRIVATE_PATH_PREFIXES.flatMap((prefix) => [
        `${prefix}$`,
        `${prefix}?`,
        `${prefix}/`,
      ]),
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
