"use client";

import Link from "next/link";

import { cn } from "@/lib/cn";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { quoteTarget } from "@/components/storefront/home/stage/quote-target";

export const QUOTE_LABEL = "Yêu cầu báo giá";

/**
 * The one solid button of the public pages, to the same place as the one in the home page's opening: the account
 * request for a visitor, the design projects for a customer. `label` names the product where several stand on a page.
 */
export function QuoteLink({ className, label }: { className?: string; label?: string }) {
  return (
    <Link
      href={quoteTarget(useSignedIn())}
      aria-label={label}
      className={cn(
        "inline-flex items-center justify-center rounded-[var(--r-sm)] font-semibold whitespace-nowrap transition-colors",
        "focus-visible:ring-accent focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
        className,
      )}
    >
      {QUOTE_LABEL}
    </Link>
  );
}
