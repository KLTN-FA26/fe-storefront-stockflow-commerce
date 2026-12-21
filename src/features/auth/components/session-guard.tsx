"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { isPublicPath } from "@/constants/site-pages";
import { loginUrl } from "@/lib/auth/safe-next";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import type { ReactNode } from "react";

/**
 * The gate in front of every customer page: a visitor who is not signed in is sent to `/login?next=<this page>` (the
 * URL changes, and signing in brings them back), instead of each screen drawing its own "sign in to see this" box
 * under the address of the page they wanted. The session lives in the browser (localStorage), so the server cannot
 * tell: nothing is shown until the client knows. Mock mode answers every call, so it counts as signed in.
 */
export function SessionGuard({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const signedIn = useSignedIn();
  // The home page, the account request, the content pages and the contract check (`isPublicPath`, one list); the
  // catalog, prices and stock are for customers.
  const open = isPublicPath(pathname);

  useEffect(() => {
    if (open || signedIn !== false) return;
    router.replace(loginUrl(`${window.location.pathname}${window.location.search}`));
  }, [open, signedIn, router]);

  if (open || signedIn) return children;
  return null;
}
