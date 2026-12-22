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
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <div className={cn(publicFace.variable, "flex flex-1 flex-col")}>
      <StorefrontShell>
        <div className="bg-bg-surface">{children}</div>
        <GroundPassage />
        <PageStops />
      </StorefrontShell>
    </div>
  );
}
