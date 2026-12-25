import { StorefrontShell } from "@/components/storefront/storefront-shell";

import type { ReactNode } from "react";

/**
 * The account request stands in the shop's frame like the content pages, without a session guard, but opens on the ink
 * the visitor picked: its address is not one of the content pages', so the header is told here.
 */
export default function OpenAccountLayout({ children }: { children: ReactNode }) {
  return (
    <div data-fluid="" className="flex flex-1 flex-col">
      <StorefrontShell tone="tried">{children}</StorefrontShell>
    </div>
  );
}
