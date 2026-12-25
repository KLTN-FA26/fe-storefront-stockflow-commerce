import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { STORE_ROUTES } from "@/constants";

import { describeBeRefusal, hasErrorCode } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { formatDate } from "@/lib/format/date";

import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { useOpenConversation } from "../mutations";
import { outgoingDesk, useDraft } from "../outgoing";
import { chatContextKindSchema } from "../schemas";
import { newClientMessageId, signedCopyIntentOf } from "../selectors";

import { useChosenFiles } from "./use-chosen-files";

import type { ChatConversation, OpenConversationInput } from "../types";

/** The document named by `?kind=&id=`, both or neither (16 BR-02); a broken link names none. */
export function chatContextOf(kind: string | undefined, id: string | undefined) {
  const parsed = chatContextKindSchema.safeParse(kind);
  const refId = id?.trim();
  return parsed.success && refId ? { contextKind: parsed.data, contextId: refId } : null;
}

export type ChatEntryContext = ReturnType<typeof chatContextOf>;

export interface ChatNewScreenProps {
  kind?: string | undefined;
  id?: string | undefined;
  /** `?attach=`: what the linking page wants sent in the conversation (the signed contract). */
  attach?: string | undefined;
  /** `?open=now`: open the document's conversation at once, as a quote request does (STORE_ROUTES.chat.aboutNow). */
  open?: string | undefined;
  /** `?delivery=&day=`: the delivery of the order the words are about (STORE_ROUTES.chat.aboutDelivery). */
  delivery?: string | undefined;
  day?: string | undefined;
}

const ABOUT_DELIVERY = /^Về lần giao \d+( ngày [\d/]+)?: $/;

/** "Về lần giao 2 ngày 24/12/2026: ", for the customer to go on from; null where the link names no delivery. */
export function deliveryLeadOf(delivery: string | undefined, day: string | undefined) {
  if (!delivery || !/^[1-9]\d{0,3}$/.test(delivery)) return null;
  const known = day && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day));
  return `Về lần giao ${delivery}${known ? ` ngày ${formatDate(day)}` : ""}: `;
}

/**
 * "Chat tư vấn" (C1): opens, or reuses, a conversation, about one of the customer's documents when the page linked here
 * with one. This is the only way a customer attaches a document. The words go with the opening itself; files follow as
 * messages of their own, sent by the conversation once it is on screen (`useSender`).
 */
export function useChatEntry({
  kind,
  id,
  attach,
  open: openIntent,
  delivery,
  day,
}: ChatNewScreenProps) {
  const router = useRouter();
  const client = useQueryClient();
  const canCreate = useHasPermission(PERM.chatCreate);
  const open = useOpenConversation();
  const [clientMessageId] = useState(newClientMessageId);
  const [refusal, setRefusal] = useState<{ text: string; contextMissing: boolean } | null>(null);
  const context = chatContextOf(kind, id);
  const brokenLink = (kind !== undefined || id !== undefined) && context === null;
  // The signed copy belongs to a contract's conversation; the thread asks for it once it is open.
  const attachIntent = signedCopyIntentOf(context?.contextKind, attach);
  const { draft, setDraft } = useDraft(`new:${context?.contextId ?? ""}`);
  const files = useChosenFiles(draft, setDraft);
  const lead = context?.contextKind === "ORDER" ? deliveryLeadOf(delivery, day) : null;
  const begin = useEffectEvent((words: string) => {
    // What the customer wrote stays; the untouched beginning about another delivery does not.
    if (!draft.text.trim() || ABOUT_DELIVERY.test(draft.text)) setDraft({ text: words });
  });
  useEffect(() => {
    if (lead) begin(lead);
  }, [lead]);

  const handOver = (conversation: ChatConversation) => {
    const at = new Date().toISOString();
    outgoingDesk(client, conversation.id).add(
      draft.files.map((file) => ({
        clientMessageId: newClientMessageId(),
        text: "",
        file,
        tag: {},
        replyTo: null,
        at,
        status: "waiting" as const,
      })),
    );
    setDraft({ text: "", files: [] });
  };

  const openConversation = (first: string) => {
    setRefusal(null);
    const input: OpenConversationInput = {
      ...(context ?? {}),
      ...(first ? { text: first, clientMessageId } : {}),
    };
    open.mutate(input, {
      onSuccess: (conversation) => {
        handOver(conversation);
        // D2: "Chat tư vấn" about nothing continued an open general conversation; the thread says which, once.
        router.replace(
          conversation.reused === true && context === null
            ? STORE_ROUTES.chat.continued(conversation.id)
            : STORE_ROUTES.chat.detail(conversation.id, attachIntent),
        );
      },
      onError: (failure) =>
        setRefusal({
          text: describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE),
          contextMissing: hasErrorCode(failure, "CHAT_CONTEXT_NOT_FOUND"),
        }),
    });
  };

  // "Gửi bản đã ký" has one thing to say: the file. The contract's conversation is opened (or the open one reused, C1)
  // straight away and the thread asks for the file, so the customer neither meets an empty page nor sends a greeting
  // before the file. A quote request does the same (`open=now`, docs 12 §4.11.34): its card is already in the
  // conversation, so the customer lands there. If opening fails the page below stays, with the reason and the usual
  // way to try again.
  const autoOpened = useRef(false);
  const openNow = context !== null && openIntent === "now";
  const autoOpen = (attachIntent !== undefined || openNow) && canCreate && refusal === null;
  const openForFile = useEffectEvent(() => openConversation(""));
  useEffect(() => {
    // Once per visit of this page.
    if (!autoOpen || autoOpened.current) return;
    autoOpened.current = true;
    openForFile();
  }, [autoOpen]);
  return {
    canCreate,
    /** Also while the conversation it opened is on its way to the screen. */
    opening: open.isPending || open.isSuccess,
    refusal,
    context,
    brokenLink,
    attachIntent,
    autoOpen,
    draft,
    setDraft,
    files,
    /** The words begin with something already: the customer goes on from there. */
    begun: lead !== null,
    send: () => openConversation(draft.text.trim()),
  };
}
