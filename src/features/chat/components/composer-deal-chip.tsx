"use client";

import { CornerUpLeft, X } from "lucide-react";

import { CHAT_DEAL_TEXT as T } from "@/constants/chat-deal-text";

import { quotedLineOfMessage } from "../deal-selectors";

import { DealTag } from "./deal-tag";

import type { ChatMessage, ChatMessageDeal } from "../types";

/** What the next message is sent with, shown above the box (chat by deal). */
export interface ComposerDealContext {
  /** "Trả lời": the message quoted; the reply joins its deal. */
  replyTo: ChatMessage | null;
  onCancelReply: () => void;
  /** The deal filter's tag, while it is on and its chip was not removed: a new message joins it. */
  tag: ChatMessageDeal | null;
  onRemoveTag: () => void;
  /** `replyToId` / `deal` for the send (`sendTagOf`). */
  send: { replyToId?: string; deal?: string };
  /** The send went through: the reply is done. */
  onSent: () => void;
  /**
   * The BE refused the send because of its tag (the deal is no longer theirs to see, the quoted message is gone): the
   * reply and the chip are dropped so the same text goes out untagged, never lost or stuck on its tag.
   */
  onRefused: () => void;
}

const X_BUTTON =
  "text-ink-tertiary hover:text-ink-primary hover:bg-bg-muted focus-visible:ring-accent inline-flex size-8 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none";

/** "↩ Trả lời <deal> <who: what> ×", else "Gắn: <deal> ×", else nothing. */
export function ComposerDealChip({ context }: { context: ComposerDealContext }) {
  const { replyTo, tag } = context;
  if (replyTo) {
    const line = quotedLineOfMessage(replyTo);
    return (
      <div className="text-ink-secondary flex min-w-0 items-center gap-2 px-1 text-xs">
        <CornerUpLeft aria-hidden className="size-3.5 shrink-0" />
        <span className="shrink-0">{T.reply}</span>
        {replyTo.deal ? <DealTag deal={replyTo.deal} /> : null}
        <span className="min-w-0 truncate">
          <span className="text-ink-primary font-medium">{line.who}</span>
          {line.what ? `: ${line.what}` : null}
        </span>
        <button
          type="button"
          onClick={context.onCancelReply}
          aria-label={T.cancelReply}
          title={T.cancelReply}
          className={X_BUTTON}
        >
          <X aria-hidden className="size-3.5" />
        </button>
      </div>
    );
  }
  if (!tag) return null;
  return (
    <div className="text-ink-secondary flex items-center gap-2 px-1 text-xs">
      <span>{T.tagged}</span>
      <DealTag deal={tag} />
      <button
        type="button"
        onClick={context.onRemoveTag}
        aria-label={T.removeTag}
        title={T.removeTag}
        className={X_BUTTON}
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </div>
  );
}
