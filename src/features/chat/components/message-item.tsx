"use client";

import { Reply, Undo2 } from "lucide-react";

import { CHAT_DEAL_TEXT as T } from "@/constants/chat-deal-text";

import { formatDateTime, formatTime, isToday } from "@/lib/format/date";

import { ChatBubble } from "@/components/storefront/chat-bubble";

import { canReplyTo } from "../deal-selectors";
import { canTakeBack } from "../selectors";
import type { ChatMessage, ChatReplyTo } from "../types";
import { AttachmentList } from "./attachment-list";
import { CardView } from "./cards/card-view";
import { DealTag } from "./deal-tag";
import { ReplyQuote } from "./reply-quote";

interface MessageItemProps {
  conversationId: string;
  message: ChatMessage;
  /** The customer may act (chat-conversations:UPDATE). */
  canAct: boolean;
  onTakeBack?: ((messageId: string) => void) | undefined;
  /** A CONTRACT card's signed copy, sent later in the thread. */
  signedCopyAt?: string | null | undefined;
  /** First / last of a run of bubbles from the same person (ThreadLog `sameRun`); a lone one is both. */
  first?: boolean;
  last?: boolean;
  /** "Trả lời": the composer quotes this message (chat by deal); absent where the customer cannot write. */
  onReply?: ((message: ChatMessage) => void) | undefined;
  /** A reply's quote was clicked: take the customer to the message it quotes. */
  onJump?: ((replyTo: ChatReplyTo) => void) | undefined;
}

const ACTION =
  "text-ink-tertiary hover:text-ink-primary hover:bg-bg-muted focus-visible:ring-accent inline-flex size-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none";

function ReplyButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={T.reply} title={T.reply} className={ACTION}>
      <Reply aria-hidden className="size-4" />
    </button>
  );
}

const timeOf = (iso: string) => (isToday(iso) ? formatTime(iso) : formatDateTime(iso));

/**
 * One message of the thread. There is deliberately no branch for internal notes: they are dropped
 * before reaching here (schemas `isCustomerVisible`, 16 BR-07) and the storefront has no way to
 * draw one.
 */
export function MessageItem({
  conversationId,
  message,
  canAct,
  onTakeBack,
  signedCopyAt,
  first = true,
  last = true,
  onReply,
  onJump,
}: MessageItemProps) {
  const fromCustomer = message.senderType === "CUSTOMER";
  const side = fromCustomer ? "customer" : "agent";
  const author = message.senderType === "SYSTEM" ? "Hệ thống" : (message.senderName ?? "Sale");
  const time = timeOf(message.sentAt);
  const tag = message.deal ? <DealTag deal={message.deal} /> : null;
  const reply = onReply && canReplyTo(message) ? () => onReply(message) : null;

  if (message.deleted) {
    return (
      <ChatBubble
        side={side}
        author={fromCustomer ? undefined : author}
        timestamp={time}
        muted
        first={first}
        last={last}
      >
        Tin nhắn đã được thu hồi
      </ChatBubble>
    );
  }

  if (message.kind === "CARD" && message.card) {
    return (
      // A card sits where Sale's bubbles do: after the avatar's room, with who sent it and when above it.
      <div className="group/card flex flex-col items-start gap-1 pl-10">
        <div className="flex max-w-md min-w-0 items-center gap-1.5 px-1">
          <p className="text-ink-tertiary shrink-0 text-xs tabular-nums">
            {author} · {time}
          </p>
          {tag}
        </div>
        <div className="flex w-full items-center gap-1">
          <div className="max-w-md min-w-0 flex-1">
            <CardView
              conversationId={conversationId}
              messageId={message.id}
              card={message.card}
              body={message.body}
              canAct={canAct}
              signedCopyAt={signedCopyAt}
            />
          </div>
          {reply ? (
            <div className="flex shrink-0 opacity-0 transition-opacity group-hover/card:opacity-100 focus-within:opacity-100 [@media(hover:none)]:opacity-100">
              <ReplyButton onClick={reply} />
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  if (message.kind === "SYSTEM") {
    return (
      <p className="text-ink-tertiary flex items-center justify-center gap-1.5 text-center text-xs">
        <span>
          {message.body} · <span className="tabular-nums">{time}</span>
        </span>
        {tag}
      </p>
    );
  }

  const takeBack = canAct && onTakeBack && canTakeBack(message);
  return (
    <ChatBubble
      side={side}
      author={fromCustomer ? undefined : author}
      timestamp={message.editedAt ? `${time} · Đã chỉnh sửa` : time}
      first={first}
      last={last}
      meta={tag}
      actions={
        takeBack || reply ? (
          <>
            {reply ? <ReplyButton onClick={reply} /> : null}
            {takeBack ? (
              <button
                type="button"
                onClick={() => onTakeBack(message.id)}
                aria-label="Thu hồi"
                title="Thu hồi tin nhắn"
                className={ACTION}
              >
                <Undo2 aria-hidden className="size-4" />
              </button>
            ) : null}
          </>
        ) : undefined
      }
    >
      {message.replyTo ? (
        <ReplyQuote replyTo={message.replyTo} own={fromCustomer} onJump={onJump} />
      ) : null}
      {message.body ? <span>{message.body}</span> : null}
      <AttachmentList conversationId={conversationId} attachments={message.attachments} />
    </ChatBubble>
  );
}
