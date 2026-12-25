"use client";

import { Reply, Undo2 } from "lucide-react";

import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format/date";

import { answeredInWords } from "../asks";
import { canReplyTo } from "../deal-selectors";
import { canTakeBack } from "../selectors";
import { settledLineOf } from "../settled";
import { isPaper } from "../talk-lines";

import { AttachmentImage } from "./attachment-image";
import { AttachmentList, isPicture } from "./attachment-list";
import { Bubble, LineAction, SpeechLine } from "./bubble";
import { PaperInTalk } from "./paper-in-talk";
import { ReplyQuote } from "./reply-quote";
import { TimeUnder } from "./time-under";

import type { Place } from "../asks";
import type { ChatMessage } from "../types";

export interface MessageItemProps {
  conversationId: string;
  message: ChatMessage;
  /** The customer may act (chat-conversations:UPDATE). */
  canAct: boolean;
  onTakeBack?: ((messageId: string) => void) | undefined;
  /** A CONTRACT card's signed copy, sent later in the thread. */
  signedCopyAt?: string | null | undefined;
  /** The supplementary quote to be answered before this CONTRACT card can be signed. */
  supplement?: Place | undefined;
  /** The day said over it (`talkLinesOf`). */
  under?: string | undefined;
  /** First / last of what one person said in one go (`talkLinesOf`); a lone message is both. */
  first?: boolean;
  last?: boolean;
  /** The person named at the head of the talk: only somebody else is named over their words. */
  agent?: string | null | undefined;
  /** Said under the customer's newest message. */
  state?: string | undefined;
  /** "Trả lời": the composer quotes this message (chat by deal); absent where the customer cannot write. */
  onReply?: ((message: ChatMessage, answer?: string) => void) | undefined;
  /** A reply's quote was clicked: take the customer to the message it quotes. */
  onJump?: ((place: Place) => void) | undefined;
}

/**
 * One message of the talk. There is deliberately no branch for internal notes: they are dropped before reaching here
 * (schemas `isCustomerVisible`, 16 BR-07) and the storefront has no way to draw one.
 */
export function MessageItem({
  conversationId,
  message,
  canAct,
  onTakeBack,
  signedCopyAt,
  supplement,
  under,
  first = true,
  last = true,
  agent,
  state,
  onReply,
  onJump,
}: MessageItemProps) {
  const mine = message.senderType === "CUSTOMER";
  const reply =
    onReply && canReplyTo(message) ? (answer?: string) => onReply(message, answer) : null;
  const replyAction = reply ? (
    // Which one, for those who hear a page full of them.
    <LineAction label={`Trả lời tin nhắn ${formatTime(message.sentAt)}`} onClick={() => reply()}>
      <Reply aria-hidden="true" className="size-4" />
    </LineAction>
  ) : null;

  if (message.kind === "SYSTEM" && !message.deleted) {
    return (
      <p className="text-note text-ink-secondary text-center text-pretty">
        {message.body} <span className="tabular-nums">({formatTime(message.sentAt)})</span>
      </p>
    );
  }

  if (isPaper(message) && message.card && !message.deleted) {
    const line = settledLineOf(message.card, message.sentAt);
    // The customer's own papers, a request for a price, stand on their side like their words; settled, in the stack.
    const theirs = mine && !line;
    return (
      <div
        className={cn("group/line relative flex items-start gap-1", theirs && "flex-row-reverse")}
      >
        <div className="w-[min(100%,44rem)] min-w-0">
          <PaperInTalk
            conversationId={conversationId}
            message={message}
            card={message.card}
            line={line}
            first={first}
            last={last}
            canAct={canAct}
            signedCopyAt={signedCopyAt}
            supplement={supplement}
            under={under}
            onReply={reply ?? undefined}
            onJump={onJump}
          />
        </div>
        {replyAction && !answeredInWords(message.card) ? (
          <div
            className={cn(
              "shrink-0 opacity-0 transition-opacity group-hover/line:opacity-100 focus-within:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100",
              // On a phone a paper has the whole width: this stands on the line of its hour, once the paper lies open.
              "max-sm:absolute",
              theirs ? "max-sm:left-0" : "max-sm:right-0",
              line
                ? "max-sm:bottom-1 max-sm:group-has-[[aria-expanded=false]]/line:hidden"
                : "max-sm:-bottom-3",
            )}
          >
            {replyAction}
          </div>
        ) : null}
      </div>
    );
  }

  const name = !mine && first && message.senderName !== agent ? message.senderName : null;
  const takeBack = canAct && onTakeBack && canTakeBack(message);
  const attached = message.deleted ? [] : message.attachments;
  const pictures = attached.filter(isPicture);
  const files = attached.filter((file) => !isPicture(file));
  const words = message.deleted || message.replyTo || message.body || files.length > 0;
  return (
    <div>
      {name ? <p className="text-note mb-1 font-semibold">{name}</p> : null}
      <SpeechLine
        mine={mine}
        actions={
          !message.deleted && (replyAction ?? takeBack) ? (
            <>
              {replyAction}
              {takeBack ? (
                <LineAction label="Thu hồi" onClick={() => onTakeBack(message.id)}>
                  <Undo2 aria-hidden="true" className="size-4" />
                </LineAction>
              ) : null}
            </>
          ) : undefined
        }
      >
        {pictures.map((file) => (
          <AttachmentImage
            key={file.id}
            conversationId={conversationId}
            file={file}
            fallback={<AttachmentList conversationId={conversationId} attachments={[file]} />}
          />
        ))}
        {words ? (
          <Bubble mine={mine} last={last} faded={Boolean(message.deleted)}>
            {message.deleted ? (
              "Tin nhắn đã được thu hồi"
            ) : (
              <>
                {message.replyTo ? <ReplyQuote replyTo={message.replyTo} onJump={onJump} /> : null}
                {message.body ? <span className="block">{message.body}</span> : null}
                {files.length > 0 ? (
                  <div className={cn(message.body && "mt-2")}>
                    <AttachmentList conversationId={conversationId} attachments={files} />
                  </div>
                ) : null}
              </>
            )}
          </Bubble>
        ) : null}
      </SpeechLine>
      {last ? (
        <TimeUnder
          at={message.sentAt}
          mine={mine}
          extra={message.editedAt ? "đã sửa" : mine ? state : null}
        />
      ) : null}
    </div>
  );
}
