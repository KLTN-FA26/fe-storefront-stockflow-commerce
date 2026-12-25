"use client";

import { cn } from "@/lib/cn";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { quoteTarget } from "@/components/storefront/home/stage/quote-target";

import { IntentLink } from "./intent-link";
import { QUOTE_LABEL } from "./quote-label";

/**
 * The one solid button of the public pages, to the same place as the one in the home page's opening: the account
 * request for a visitor, the design projects for a customer. Where several stand on a page, `product` is the one asked
 * for by its anchor, and `label` names it.
 */
export function QuoteLink({
  className,
  label,
  product,
}: {
  className?: string;
  label?: string;
  product?: string;
}) {
  return (
    <IntentLink
      href={quoteTarget(useSignedIn(), product)}
      aria-label={label}
      className={cn(
        "m-press inline-flex items-center justify-center rounded-[var(--r-sm)] font-semibold whitespace-nowrap",
        className,
      )}
    >
      {QUOTE_LABEL}
    </IntentLink>
  );
}
