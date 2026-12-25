"use client";

import { ChevronDown } from "lucide-react";

import { COMPANY_PLACES } from "@/constants/desk-pages";
import { onTone } from "@/constants/tones";
import { LogoutButton } from "@/features/auth/components/logout-button";
import { useAuthStore } from "@/lib/auth/auth-store";
import { cn } from "@/lib/cn";
import { initialsOf } from "@/lib/text/initials";

import { IntentLink } from "../intent-link";
import { headerColumn } from "./header-style";
import { useMenu } from "./use-menu";

/**
 * The customer's own name, and behind it what belongs to the company and not to an order: its details, its addresses, the
 * password, the way out. One leaf of the header's swatch book, hung at its end.
 */
export function AccountMenu({ className }: { className: string }) {
  const name = useAuthStore((state) => state.user?.fullName ?? "").trim();
  const { open, pathname, close, entry, button, panel } = useMenu();
  return (
    <div className="contents" {...entry}>
      <button
        {...button}
        aria-label={name ? `Tài khoản của ${name}` : "Tài khoản của tôi"}
        className={cn(className, "cursor-pointer")}
      >
        <span
          aria-hidden="true"
          className="bg-ink-primary text-bg-surface flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold"
        >
          {initialsOf(name)}
        </span>
        <span
          aria-hidden="true"
          className="text-ink-primary hidden max-w-[10rem] truncate lg:inline"
        >
          {name || "Tài khoản của tôi"}
        </span>
        <ChevronDown
          aria-hidden="true"
          className={cn("size-4 transition-transform", open && "rotate-180")}
        />
      </button>
      <div {...panel} className="swatches pointer-events-none absolute inset-x-0 top-full">
        <div className={cn(headerColumn, "account-leaf flex justify-end")}>
          <nav
            aria-label="Tài khoản"
            {...onTone("coffee")}
            className="swatch bg-bg-surface text-ink-primary pointer-events-auto grid w-72 gap-0.5 px-2 pt-7 pb-3"
          >
            {COMPANY_PLACES.map(({ href, label }) => (
              <IntentLink
                key={href}
                href={href}
                aria-current={href === pathname ? "page" : undefined}
                onClick={close}
                className="hover:bg-bg-subtle text-support aria-[current=page]:bg-bg-muted flex min-h-11 items-center rounded-[var(--r-sm)] px-3 font-medium focus-visible:-outline-offset-2"
              >
                {label}
              </IntentLink>
            ))}
            <LogoutButton className="text-support hover:bg-bg-subtle mt-1 rounded-[var(--r-sm)] font-medium" />
          </nav>
        </div>
      </div>
    </div>
  );
}
