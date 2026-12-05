"use client";

import { CHAT_DEAL_TEXT as T } from "@/constants/chat-deal-text";

import { cn } from "@/lib/cn";

import { quotedLineOf } from "../deal-selectors";

import type { ChatReplyTo } from "../types";

/**
 * The message a reply quotes, at the top of its bubble: who and the start of what they wrote (or the card's kind and
 * number). A click takes the customer to it, loading older messages when it is further back.
 */
export function ReplyQuote({
  replyTo,
  own,
  onJump,
}: {
  replyTo: ChatReplyTo;
  /** In the customer's own blue bubble. */
  own: boolean;
  onJump?: ((replyTo: ChatReplyTo) => void) | undefined;
}) {
  const line = quotedLineOf(replyTo);
  return (
    <button
      type="button"
      onClick={() => onJump?.(replyTo)}
      aria-label={`${T.jump}: ${line.who}`}
      className={cn(
        "mb-1 block w-full max-w-full rounded-[var(--r-sm)] border-l-2 px-2 py-1 text-left text-xs leading-snug focus-visible:ring-2 focus-visible:outline-none",
        own
          ? "border-ink-inverse bg-ink-inverse/15 text-ink-inverse/85 focus-visible:ring-ink-inverse"
          : "border-accent bg-bg-surface/70 text-ink-secondary focus-visible:ring-accent",
      )}
    >
      <span className={cn("font-semibold", own ? "text-ink-inverse" : "text-ink-primary")}>
        {line.who}
      </span>
      {line.what ? <span className="line-clamp-2 break-words">{line.what}</span> : null}
    </button>
  );
}
