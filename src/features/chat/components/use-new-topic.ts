"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { STORE_ROUTES } from "@/constants";
import { describeBeRefusal } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";

import { tooManyOpenDetailsSchema } from "../conversation-overhaul-schemas";
import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { useOpenConversation } from "../mutations";
import { newTopicInputSchema } from "../open-conversation-input";
import { newClientMessageId } from "../selectors";
import type { NewTopicInput } from "../types";

export type NewTopicRefusal =
  { kind: "cap"; ids: readonly string[] } | { kind: "text"; text: string };

/** What a refused C1 means here: the cap with the open conversations (D2), or the BE's words. */
function refusalOf(failure: unknown): NewTopicRefusal {
  if (failure instanceof ApiError && failure.code === "CHAT_TOO_MANY_OPEN_CONVERSATIONS") {
    const details = tooManyOpenDetailsSchema.safeParse(failure.details ?? {});
    return { kind: "cap", ids: details.success ? details.data.openConversationIds : [] };
  }
  return { kind: "text", text: describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE) };
}

/**
 * The "Cuộc trò chuyện mới" form (D2): C1 with `fresh: true`, the subject and the optional first message, then the
 * thread. A subject the BE refuses goes back to its field; the cap and anything else become `refusal`.
 */
export function useNewTopic() {
  const router = useRouter();
  const open = useOpenConversation();
  const [clientMessageId] = useState(newClientMessageId);
  const [refusal, setRefusal] = useState<NewTopicRefusal | null>(null);
  const form = useForm<NewTopicInput>({
    resolver: zodResolver(newTopicInputSchema),
    defaultValues: { subject: "", text: "" },
  });

  const submit = form.handleSubmit(({ subject, text }) => {
    setRefusal(null);
    const first = text.trim();
    open.mutate(
      { fresh: true, subject: subject.trim(), ...(first ? { text: first, clientMessageId } : {}) },
      {
        onSuccess: (conversation) => router.replace(STORE_ROUTES.chat.detail(conversation.id)),
        onError: (failure) => {
          const subjectError =
            failure instanceof ApiError ? failure.fieldErrors?.subject : undefined;
          if (subjectError) form.setError("subject", { message: subjectError });
          else setRefusal(refusalOf(failure));
        },
      },
    );
  });

  return { form, submit, refusal, pending: open.isPending };
}
