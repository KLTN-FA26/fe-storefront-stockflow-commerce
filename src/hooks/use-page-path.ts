"use client";

import { usePathname } from "next/navigation";

/**
 * The address of the page being shown. Read it here, never from Next's own `usePathname` (eslint holds to it).
 *
 * A page kept for some minutes is drawn again by Vercel under the name of its file, and the home page's is `/index`.
 * Taken as it comes, the server does not know its own home page: the guard leaves it out of the HTML, the header opens
 * on no colour, and the browser, which stands at `/`, throws all of it away and draws the page anew. `next start` asks
 * for the page as `/`, so none of this shows on a developer's machine.
 */
export function usePagePath(): string {
  const pathname = usePathname();
  return pathname === "/index" ? "/" : pathname;
}
