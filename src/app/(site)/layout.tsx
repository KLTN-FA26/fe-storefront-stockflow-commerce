import { StorefrontShell } from "@/components/storefront/storefront-shell";

import type { ReactNode } from "react";

/**
 * The public content pages (about, products, print methods, policies, FAQ, contact). No session guard: a visitor reads
 * them without signing in and is never sent to the login page from here, and the pages render on the server, so a
 * search engine reads them too. The list of public paths is `constants/site-pages.ts`.
 */
export default function SiteLayout({ children }: { children: ReactNode }) {
  return (
    <StorefrontShell>
      <div className="bg-bg-surface">{children}</div>
    </StorefrontShell>
  );
}
