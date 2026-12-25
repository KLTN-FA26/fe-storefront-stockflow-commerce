"use client";

import { CornerUpLeft } from "lucide-react";

import { quotedLineOf } from "../deal-selectors";

import type { ChatReplyTo } from "../types";
import type { QuotedLine } from "../deal-selectors";

/** The line of another message over the words that answer it, a rule between the two. */
export function QuotedWords({ who, what }: QuotedLine) {
  return (
    <span className="text-note mb-2 flex items-start gap-2 border-b border-current/30 pb-2 leading-snug">
      <CornerUpLeft aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <span className="min-w-0">
        <span className="block truncate font-semibold">{who}</span>
        {what ? <span className="line-clamp-2 opacity-85">{what}</span> : null}
      </span>
    </span>
  );
}

/** The message a reply quotes; a click takes the customer to it, however far back it is. */
export function ReplyQuote({
  replyTo,
  onJump,
}: {
  replyTo: ChatReplyTo;
  onJump?: ((replyTo: ChatReplyTo) => void) | undefined;
}) {
  const line = quotedLineOf(replyTo);
  return (
    <button
      type="button"
      onClick={() => onJump?.(replyTo)}
      aria-label={`Xem tin gốc: ${line.who}`}
      className="block min-h-11 w-full text-left transition-opacity hover:opacity-80"
    >
      <QuotedWords {...line} />
    </button>
  );
}
