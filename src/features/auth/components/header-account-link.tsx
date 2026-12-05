"use client";

import Link from "next/link";
import { Building2, LogIn, UserRound } from "lucide-react";

import { APP_ROUTES, OPEN_ACCOUNT_LABEL, STORE_ROUTES } from "@/constants";
import { useHydrated } from "@/hooks/use-hydrated";
import { useAuthStore } from "@/lib/auth/auth-store";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { initialsOf } from "@/lib/text/initials";

/**
 * The header's account entry. Signed out: "Đăng nhập". Signed in: the person's avatar (initials) and name, so a
 * signed-in customer never reads the header as asking them to sign in (owner, 05/12: a bare "Tài khoản" with a user
 * icon looked like the login link).
 */
export function HeaderAccountLink({ className }: { className: string }) {
  const signedIn = useSignedIn();
  const hydrated = useHydrated();
  const fullName = useAuthStore((state) => state.user?.fullName ?? "");
  const name = hydrated ? fullName.trim() : "";
  if (signedIn === false) {
    // The name is on the link itself (WCAG 2.4.4, 4.1.2): below `lg` only the icon shows.
    return (
      <Link href={APP_ROUTES.login} aria-label="Đăng nhập" className={className}>
        <LogIn className="size-5" aria-hidden="true" />
        <span aria-hidden="true" className="hidden lg:inline">
          Đăng nhập
        </span>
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
  if (signedIn !== false) return null;
  return (
    <Link href={APP_ROUTES.openAccount} aria-label={OPEN_ACCOUNT_LABEL} className={className}>
      <Building2 className="size-5" aria-hidden="true" />
      <span aria-hidden="true" className="hidden lg:inline">
        {OPEN_ACCOUNT_LABEL}
      </span>
    </Link>
  );
}
