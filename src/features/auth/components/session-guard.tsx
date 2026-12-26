"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { deskToneAt } from "@/constants/desk-pages";
import { isPublicPath } from "@/constants/site-pages";
import { usePagePath } from "@/hooks/use-page-path";
import { loginUrl } from "@/lib/auth/safe-next";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import type { ReactNode } from "react";

/**
 * The gate in front of every customer page: a visitor who is not signed in is sent to `/login?next=<this page>` (the
 * URL changes, and signing in brings them back), instead of each screen drawing its own "sign in to see this" box
 * under the address of the page they wanted. The session lives in the browser (localStorage), so the server cannot
 * tell: until the client knows, only the ground of the page is shown. It fills the window, so neither the colour nor
 * the footer jumps when the page arrives. Mock mode answers every call, so it counts as signed in.
 */
export function SessionGuard({ children }: { children: ReactNode }) {
  const pathname = usePagePath();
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
  const tone = deskToneAt(pathname);
  return tone ? (
    <div
      aria-hidden="true"
      data-ground={tone}
      className="bg-bg-surface min-h-[calc(100dvh-var(--header-h))]"
    />
  ) : null;
}
