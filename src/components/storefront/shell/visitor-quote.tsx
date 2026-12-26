"use client";

import { usePagePath } from "@/hooks/use-page-path";
import { cn } from "@/lib/cn";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { quoteTarget } from "@/components/storefront/home/stage/quote-target";
import { QuoteLink } from "@/components/storefront/quote-link";

/**
 * The header's one solid button, for a visitor: a customer asks from a design project, which the second row leads to
 * (the style sheet keeps the button away before the browser has read the session). On the page it leads to it would do
 * nothing, so it is not there.
 */
export function VisitorQuote({ className }: { className: string }) {
  const signedIn = useSignedIn();
  const here = usePagePath() === quoteTarget(signedIn);
  if (signedIn || here) return null;
  return <QuoteLink className={cn("[[data-session=customer]_&]:hidden", className)} />;
}
