"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";

import { APP_ROUTES, OPEN_ACCOUNT_LABEL, STORE_ROUTES } from "@/constants";
import { useHydrated } from "@/hooks/use-hydrated";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";
import { initialsOf } from "@/lib/text/initials";

/** The place a link takes, while nobody knows yet whether it is the visitor's. */
function Unknown({ className, children }: { className: string; children: string }) {
  return (
    <span aria-hidden="true" className={cn(className, "invisible")}>
      {children}
    </span>
  );
}

/**
 * The header's account entry. Signed out: "Đăng nhập". Signed in: the person's avatar (initials) and name, so a
 * signed-in customer never reads the header as asking them to sign in (owner, 05/12: a bare "Tài khoản" with a user
 * icon looked like the login link). Until the browser has read the session it is not said either way: the visitor's
 * links keep their places, unseen.
 */
export function HeaderAccountLink({ className }: { className: string }) {
  const signedIn = useSignedIn();
  const hydrated = useHydrated();
  const fullName = useAuthStore((state) => state.user?.fullName ?? "");
  const name = hydrated ? fullName.trim() : "";
  if (signedIn === undefined) return <Unknown className={className}>Đăng nhập</Unknown>;
  if (!signedIn) {
    // Words alone: the quote button beside it is the one thing in the header a visitor should see first.
    return (
      <Link href={APP_ROUTES.login} className={className}>
        Đăng nhập
      </Link>
    );
  }
  const initials = initialsOf(name);
  return (
    <Link
      href={STORE_ROUTES.account.home}
      aria-label={name ? `Tài khoản của ${name}` : "Tài khoản của tôi"}
      className={className}
    >
      <span
        aria-hidden="true"
        className="bg-accent text-accent-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
      >
        {initials || <UserRound className="size-4" />}
      </span>
      <span aria-hidden="true" className="text-ink-primary hidden max-w-[10rem] truncate lg:inline">
        {name || "Tài khoản của tôi"}
      </span>
    </Link>
  );
}

/** The request for a business account, next to the sign-in link: only a visitor has a use for it. */
export function HeaderOpenAccountLink({ className }: { className: string }) {
  const signedIn = useSignedIn();
  if (signedIn === undefined) return <Unknown className={className}>{OPEN_ACCOUNT_LABEL}</Unknown>;
  if (signedIn) return null;
  return (
    <Link href={APP_ROUTES.openAccount} className={className}>
      {OPEN_ACCOUNT_LABEL}
    </Link>
  );
}
