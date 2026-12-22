import { cn } from "@/lib/cn";

import "@/components/storefront/content/motion.css";

import { GroundPassage } from "@/components/storefront/content/ground-passage";
import { PageStops } from "@/components/storefront/content/page-stops";
import { publicFace } from "@/components/storefront/content/public-face";
import { StorefrontShell } from "@/components/storefront/storefront-shell";

import type { ReactNode } from "react";

/**
 * The public content pages (about, products, print methods, policies, FAQ, contact). No session guard: a visitor reads
 * them without signing in and is never sent to the login page from here, and the pages render on the server, so a
 * search engine reads them too. The list of public paths is `constants/site-pages.ts`.
 *
 * `--page-w` and `--page-x` are the home page's column: the header, the footer and every page here line up on it.
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(publicFace.variable, "flex flex-1 flex-col [--page-w:85rem] [--page-x:2.5rem]")}
    >
      <StorefrontShell>
        <div className="bg-bg-surface">{children}</div>
        <GroundPassage />
        <PageStops />
      </StorefrontShell>
    </div>
  );
}
