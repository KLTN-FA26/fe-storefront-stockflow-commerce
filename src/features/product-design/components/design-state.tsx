import { Check, Clock, PencilLine } from "lucide-react";

import { QUOTE_MERGE_LABELS as M } from "@/constants/quote-merge";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format";

import { isReturned, isUnderReview } from "../lifecycle";
import { designSmallPrint, designStateName } from "./design-words";
import { DRAFTING_META, STATUS_META } from "./quote-request-status";

import type { Design } from "../types";
import type { DesignQuote, QuoteStates } from "./design-quote";

/** What a tile knows of the quotes of its design. */
export interface TileQuote {
  /** Undefined while the project's requests are read, null where they cannot be. */
  quote: DesignQuote | null | undefined;
  /** Where the project's quotes stand; undefined where that cannot be read. */
  states: QuoteStates | "reading" | undefined;
}

/**
 * How far a design is on its own way, from a draft to approved. Of its quotes it says nothing: a design is quoted as
 * often as it is ordered, and stays approved.
 */
export function DesignState({ design }: { design: Design }) {
  const returned = isReturned(design);
  const approved = design.status === "APPROVED";
  const Icon = returned
    ? PencilLine
    : approved
      ? Check
      : isUnderReview(design.status)
        ? Clock
        : null;
  return (
    <p
      className={cn(
        "text-support flex min-w-0 items-center gap-1.5 font-semibold",
        approved && "text-positive-ink",
        returned && "text-warning-ink",
      )}
    >
      {Icon ? <Icon aria-hidden className="size-4.5 shrink-0" /> : null}
      {designStateName(design)}
    </p>
  );
}

const joined = (...parts: readonly (string | null | undefined)[]) =>
  parts.filter(Boolean).join(", ");

/** The quote an approved design is on now, in small: what was asked and when, or which quote and how that one stands. */
function quotePrint(quote: DesignQuote, states: QuoteStates | undefined): string | null {
  switch (quote.kind) {
    case "free":
      return null;
    case "quoted": {
      const state = states?.get(quote.quote.id);
      const name = ["Báo giá", quote.quote.number].filter(Boolean).join(" ");
      if (!state?.waits) return joined(name, state?.label.toLowerCase());
      return joined(`${name} chờ Quý khách trả lời`, state.until && `hiệu lực đến ${state.until}`);
    }
    default:
      return joined(
        quote.kind === "merging"
          ? M.statusWaiting
          : quote.kind === "drafting"
            ? DRAFTING_META.label
            : STATUS_META.OPEN.label,
        quote.request && `gửi yêu cầu ngày ${formatDate(quote.request.requestedAt)}`,
      );
  }
}

/** The small print under a design: its quote while it is on one, else its code or the time it was saved or sent. */
export function designPrint(design: Design, { quote, states }: TileQuote): string | null {
  const quoted =
    design.status === "APPROVED" && quote
      ? quotePrint(quote, states === "reading" ? undefined : states)
      : null;
  return quoted ?? designSmallPrint(design);
}
