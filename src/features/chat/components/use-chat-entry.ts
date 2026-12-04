import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/chat-use-chat-entry-text";

import { describeBeRefusal, hasErrorCode } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { useOpenConversation } from "../mutations";
import { CHAT_TEXT_MAX, chatContextKindSchema } from "../schemas";
import { newClientMessageId, signedCopyIntentOf } from "../selectors";

import type { OpenConversationInput } from "../types";

const formSchema = z.object({
  text: z.string().trim().max(CHAT_TEXT_MAX, FLOW_TEXT.chatEntryText1(CHAT_TEXT_MAX)),
});
type NewChatForm = z.input<typeof formSchema>;

/** The document named by `?kind=&id=`, both or neither (16 BR-02); a broken link names none. */
export function chatContextOf(kind: string | undefined, id: string | undefined) {
  const parsed = chatContextKindSchema.safeParse(kind);
  const refId = id?.trim();
  return parsed.success && refId ? { contextKind: parsed.data, contextId: refId } : null;
}

export interface ChatNewScreenProps {
  kind?: string | undefined;
  id?: string | undefined;
  /** `?attach=`: what the linking page wants sent in the conversation (the signed contract). */
  attach?: string | undefined;
  /** `?open=now`: open the document's conversation at once, as a quote request does (STORE_ROUTES.chat.aboutNow). */
  open?: string | undefined;
}

/**
 * "Chat với Sale" (C1): opens — or reuses — a conversation, about one of the customer's documents
 * when the page linked here with one. This is the only way a customer attaches a document. A new
 * conversation on a topic of its own is `ChatNewTopicScreen` (`?fresh=1`, D2).
 */

export function useChatEntry({ kind, id, attach, open: openIntent }: ChatNewScreenProps) {
  const router = useRouter();
  const canCreate = useHasPermission(PERM.chatCreate);
  const open = useOpenConversation();
  const [clientMessageId] = useState(newClientMessageId);
  const [refusal, setRefusal] = useState<{ text: string; contextMissing: boolean } | null>(null);
  const context = chatContextOf(kind, id);
  const brokenLink = (kind !== undefined || id !== undefined) && context === null;
  // The signed copy belongs to a contract's conversation; the thread asks for it once it is open.
  const attachIntent = signedCopyIntentOf(context?.contextKind, attach);
  const { register, handleSubmit, formState } = useForm<NewChatForm>({
    resolver: zodResolver(formSchema),
    defaultValues: { text: "" },
  });

  const openConversation = (first: string) => {
    setRefusal(null);
    const input: OpenConversationInput = {
      ...(context ?? {}),
      ...(first ? { text: first, clientMessageId } : {}),
    };
    open.mutate(input, {
      // D2: "Chat với Sale" about nothing continued an open general conversation; the thread says which, once.
      onSuccess: (conversation) =>
        router.replace(
          conversation.reused === true && context === null
            ? STORE_ROUTES.chat.continued(conversation.id)
            : STORE_ROUTES.chat.detail(conversation.id, attachIntent),
        ),
      onError: (failure) =>
        setRefusal({
          text: describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE),
          contextMissing: hasErrorCode(failure, "CHAT_CONTEXT_NOT_FOUND"),
        }),
    });
  };
  const submit = handleSubmit(({ text }) => openConversation(text.trim()));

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
    open,
    refusal,
    context,
    brokenLink,
    attachIntent,
    register,
    formState,
    submit,
    autoOpen,
  };
}
