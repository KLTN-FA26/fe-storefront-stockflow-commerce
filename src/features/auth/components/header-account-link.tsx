"use client";

import { IntentLink as Link } from "@/components/storefront/intent-link";
import { APP_ROUTES, OPEN_ACCOUNT_LABEL } from "@/constants";
import { usePagePath } from "@/hooks/use-page-path";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

/** The place a link takes, while nobody knows yet whether it is the visitor's. */
function Unknown({ className, children }: { className: string; children: string }) {
  return (
    <span aria-hidden="true" className={cn(className, "invisible")}>
      {children}
    </span>
  );
}

/**
 * The header's way in for a visitor. A customer's own name stands in its place (shell/account-menu.tsx). Until the browser
 * has read the session it is not said either way: the link keeps its place, unseen.
 */
export function HeaderAccountLink({ className }: { className: string }) {
  const signedIn = useSignedIn();
  if (signedIn === undefined) return <Unknown className={className}>Đăng nhập</Unknown>;
  if (signedIn) return null;
  // Words alone: the quote button beside it is the one thing in the header a visitor should see first.
  return (
    <Link href={APP_ROUTES.login} className={className}>
      Đăng nhập
    </Link>
  );
}

/** The request for a business account, next to the sign-in link: only a visitor has a use for it. */
export function HeaderOpenAccountLink({ className }: { className: string }) {
  const signedIn = useSignedIn();
  const here = usePagePath() === APP_ROUTES.openAccount;
  if (signedIn === undefined) return <Unknown className={className}>{OPEN_ACCOUNT_LABEL}</Unknown>;
  if (signedIn) return null;
  return (
    <Link
      href={APP_ROUTES.openAccount}
      aria-current={here ? "page" : undefined}
      className={className}
    >
      {OPEN_ACCOUNT_LABEL}
    </Link>
  );
}
