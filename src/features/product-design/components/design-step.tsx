import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { DESIGN_QUOTE_ENTRY_LABELS as Q } from "@/constants/design-quote-entry";
import { cta } from "@/components/storefront/cta";
import { cn } from "@/lib/cn";

import { isReturned } from "../lifecycle";

import type { Design } from "../types";
import type { TileQuote } from "./design-state";

interface Step {
  label: string;
  /** It waits for the customer; else it only leads to where one can look. */
  theirs: boolean;
  /** Where it is done; without one, here: the ask for a quote. */
  href?: string;
}

/** What is asked and quoted has its place among the orders: from here one only gets there. */
const { request: requestPage, detail: quotePage } = STORE_ROUTES.account.quotes;

function stepOf(design: Design, { quote, states }: TileQuote): Step | null {
  const href = STORE_ROUTES.design.detail(design.id);
  if (isReturned(design)) return { label: "Sửa bản này", theirs: true, href };
  if (design.status === "DRAFT") return { label: "Thiết kế tiếp", theirs: true, href };
  if (design.status !== "APPROVED" || !quote) return null;
  switch (quote.kind) {
    case "free":
      return { label: quote.before ? "Xin báo giá lại" : Q.cta, theirs: !quote.before };
    case "quoted":
      // Held back until it is known whether the quote waits for an answer: the button would change under the hand.
      return states === "reading"
        ? null
        : {
            label: "Xem báo giá",
            theirs: states?.get(quote.quote.id)?.waits === true,
            href: quotePage(quote.quote.id),
          };
    default:
      return (
        quote.request && {
          label: "Xem yêu cầu",
          theirs: false,
          href: requestPage(quote.request.projectId, quote.request.id),
        }
      );
  }
}

/** The one thing to do with a design from where it stands. Nothing while it is under review. */
export function DesignStep({
  design,
  onAsk,
  ...quoted
}: {
  design: Design;
  /** Asks a quote for this design; null for an account that may not. */
  onAsk: (() => void) | null;
} & TileQuote) {
  const step = stepOf(design, quoted);
  if (!step) return null;
  const shape = cn(
    cta({ look: step.theirs ? "solid" : "outline" }),
    "relative z-10 shrink-0 cursor-pointer",
  );
  const name = `${step.label}: ${design.name}`;
  if (step.href)
    return (
      <Link href={step.href} aria-label={name} className={shape}>
        {step.label}
      </Link>
    );
  return onAsk ? (
    <button type="button" aria-label={name} className={shape} onClick={onAsk}>
      {step.label}
    </button>
  ) : null;
}
