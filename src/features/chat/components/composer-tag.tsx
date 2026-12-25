"use client";

import { CornerUpLeft, X } from "lucide-react";

import { quotedLineOfMessage } from "../deal-selectors";

import { DealTag } from "./deal-tag";

import type { SendTag } from "../outgoing";
import type { ChatMessage, ChatMessageDeal } from "../types";
import type { ReactNode } from "react";

/** What the next message is sent with, shown over the words (chat by deal). */
export interface ComposerDealContext {
  /** "Trả lời": the message quoted; the reply joins its deal. */
  replyTo: ChatMessage | null;
  onCancelReply: () => void;
  /** The deal the talk is filtered by, while it was not taken off this message: a new message joins it. */
  tag: ChatMessageDeal | null;
  onRemoveTag: () => void;
  /** `replyToId` / `deal` for the send (`sendTagOf`). */
  send: SendTag;
  /** The message left: the reply is done. */
  onSent: () => void;
  /** The BE refused a message because of its tag: the reply and the deal are dropped here too. */
  onRefused: () => void;
}

function Line({
  children,
  off,
  onOff,
}: {
  children: ReactNode;
  /** What taking it off is called. */
  off: string;
  onOff: () => void;
}) {
  return (
    <div className="border-border-default text-note text-ink-secondary flex min-h-11 min-w-0 items-center gap-2 border-b pl-4">
      <span className="flex min-w-0 flex-1 items-center gap-2">{children}</span>
      <button
        type="button"
        onClick={onOff}
        aria-label={off}
        title={off}
        className="hover:text-ink-primary flex size-11 shrink-0 items-center justify-center transition-colors"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

/** The message being answered, else the deal the next message belongs to, else nothing. */
export function ComposerTag({ context }: { context: ComposerDealContext }) {
  const { replyTo, tag } = context;
  if (replyTo) {
    const { who, what } = quotedLineOfMessage(replyTo);
    return (
      <Line off="Bỏ trả lời" onOff={context.onCancelReply}>
        <CornerUpLeft aria-hidden="true" className="size-4 shrink-0" />
        <span className="shrink-0">Trả lời</span>
        <span className="text-ink-primary min-w-0 truncate">
          <span className="font-semibold">{who}</span>
          {what ? `: ${what}` : null}
        </span>
      </Line>
    );
  }
  if (!tag) return null;
  return (
    <Line off="Bỏ gắn" onOff={context.onRemoveTag}>
      <span className="shrink-0">Nói về</span>
      <DealTag deal={tag} className="text-ink-primary" />
    </Line>
  );
}
