"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent } from "react";

import { describeBeRefusal, hasErrorCode } from "@/lib/api/describe-error";

import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { useSendAttachment, useSendText } from "../mutations";
import { outgoingDesk, stillOutgoing, type Draft, type Outgoing, type SendTag } from "../outgoing";
import { newClientMessageId } from "../selectors";

import type { ChatMessage } from "../types";

interface SenderOptions {
  /** The BE said the conversation ended (409 CHAT_CONVERSATION_ENDED): offer to reopen it. */
  onEnded: () => void;
  /** The BE refused a message for what it was tagged with: the tag is dropped here, and the page drops its own. */
  onRefused: () => void;
  /** A file went out: the signed copy of a contract that was asked for. */
  onFileSent: () => void;
}

/** Refused for its tag: the deal is no longer the customer's to see, or the message it answers is gone. */
const refusedTag = (failure: unknown, { tag }: Outgoing) =>
  (hasErrorCode(failure, "CHAT_DEAL_NOT_FOUND") && Boolean(tag.deal ?? tag.replyToId)) ||
  (hasErrorCode(failure, "CHAT_MESSAGE_NOT_FOUND") && Boolean(tag.replyToId));

/**
 * Sends what the customer wrote, one message after another so they arrive in the order they were written. Each is drawn
 * at once; one that failed keeps its place and its `clientMessageId`, so sending it again never makes it two. A message
 * refused for its tag becomes another message without it, with an id of its own.
 */
export function useSender(
  conversationId: string,
  timeline: readonly ChatMessage[],
  options: SenderOptions,
) {
  const client = useQueryClient();
  const sendText = useSendText(conversationId);
  const sendFile = useSendAttachment(conversationId);
  const desk = outgoingDesk(client, conversationId);

  const deliver = ({ text, file, clientMessageId, tag }: Outgoing) =>
    file
      ? sendFile.mutateAsync({ file, caption: text || undefined, clientMessageId, ...tag })
      : sendText.mutateAsync({ text, clientMessageId, ...tag });

  const drain = async (): Promise<void> => {
    const items = desk.all();
    const next = items.find((item) => item.status === "waiting");
    if (!next || items.some((item) => item.status === "sending")) return;
    const { clientMessageId } = next;
    desk.patch(clientMessageId, { status: "sending" });
    try {
      const message = await deliver(next);
      desk.patch(clientMessageId, { status: "sent", messageId: message.id });
      if (next.file) options.onFileSent();
    } catch (failure) {
      const failed = { status: "failed", reason: describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE) };
      if (refusedTag(failure, next)) {
        desk.patch(clientMessageId, {
          ...(failed as Partial<Outgoing>),
          clientMessageId: newClientMessageId(),
          reason: next.tag.replyToId ? "Đã bỏ trả lời" : "Đã bỏ gắn",
          tag: {},
          replyTo: null,
        });
        options.onRefused();
      } else {
        desk.patch(clientMessageId, failed as Partial<Outgoing>);
        if (hasErrorCode(failure, "CHAT_CONVERSATION_ENDED")) options.onEnded();
      }
    }
    return drain();
  };

  // Files chosen on the opening screen were handed over by it, still to be sent.
  const begin = useEffectEvent(() => void drain());
  useEffect(() => begin(), []);

  // What the talk holds by now needs no stand-in any more.
  useEffect(() => {
    const held = desk.all();
    const left = new Set(stillOutgoing(held, timeline).map((item) => item.clientMessageId));
    for (const item of held) {
      if (item.status === "sent" && !left.has(item.clientMessageId)) {
        desk.remove(item.clientMessageId);
      }
    }
  });

  return {
    /** The words, or each file as a message of its own, the words with the first of them. */
    send: (draft: Draft, tag: SendTag, replyTo: ChatMessage | null) => {
      const text = draft.text.trim();
      const parts = draft.files.length > 0 ? draft.files : [null];
      const at = new Date().toISOString();
      desk.add(
        parts.map((file, index) => ({
          clientMessageId: newClientMessageId(),
          text: index === 0 ? text : "",
          file,
          tag,
          replyTo: index === 0 ? replyTo : null,
          at,
          status: "waiting" as const,
        })),
      );
      void drain();
    },
    retry: (clientMessageId: string) => {
      desk.patch(clientMessageId, { status: "waiting" });
      void drain();
    },
    drop: (clientMessageId: string) => desk.remove(clientMessageId),
  };
}

export type Sender = ReturnType<typeof useSender>;
