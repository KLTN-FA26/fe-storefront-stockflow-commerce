"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { ChevronLeft, SendHorizontal } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";

import { STORE_ROUTES } from "@/constants";
import { describeBeRefusal } from "@/lib/api/describe-error";
import { ApiError } from "@/lib/api/error";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";

import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { useOpenConversation } from "../mutations";
import {
  CHAT_SUBJECT_MAX,
  CHAT_TEXT_MAX,
  newTopicInputSchema,
  tooManyOpenDetailsSchema,
} from "../schemas";
import { newClientMessageId } from "../selectors";
import type { NewTopicInput } from "../types";
import { OpenConversationsNotice } from "./open-conversations-notice";

type Refusal = { kind: "cap"; ids: readonly string[] } | { kind: "text"; text: string };

/** What a refused C1 means here: the cap with the open conversations (D2), or the BE's words. */
function refusalOf(failure: unknown): Refusal {
  if (failure instanceof ApiError && failure.code === "CHAT_TOO_MANY_OPEN_CONVERSATIONS") {
    const details = tooManyOpenDetailsSchema.safeParse(failure.details ?? {});
    return { kind: "cap", ids: details.success ? details.data.openConversationIds : [] };
  }
  return { kind: "text", text: describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE) };
}

const FIELD = "space-y-1.5";

/**
 * "Cuộc trò chuyện mới" (CHAT-HOP-DONG D2): always a NEW general conversation, never the reuse "Chat với Sale" does.
 * The subject is required (3–120 characters) because it is what tells this conversation from the customer's other
 * open ones; the first message is optional. Past the cap the screen lists the open ones to continue instead.
 */
export function ChatNewTopicScreen() {
  const router = useRouter();
  const canCreate = useHasPermission(PERM.chatCreate);
  const open = useOpenConversation();
  const [clientMessageId] = useState(newClientMessageId);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const { register, handleSubmit, formState, setError } = useForm<NewTopicInput>({
    resolver: zodResolver(newTopicInputSchema),
    defaultValues: { subject: "", text: "" },
  });
  const { errors } = formState;

  const submit = handleSubmit(({ subject, text }) => {
    setRefusal(null);
    const first = text.trim();
    open.mutate(
      { fresh: true, subject: subject.trim(), ...(first ? { text: first, clientMessageId } : {}) },
      {
        onSuccess: (conversation) => router.replace(STORE_ROUTES.chat.detail(conversation.id)),
        onError: (failure) => {
          const subjectError =
            failure instanceof ApiError ? failure.fieldErrors?.subject : undefined;
          if (subjectError) setError("subject", { message: subjectError });
          else setRefusal(refusalOf(failure));
        },
      },
    );
  });

  return (
    <section aria-labelledby="chat-topic-title" className="flex min-h-0 flex-1 flex-col">
      <header className="bg-bg-surface border-border-default flex items-center gap-3 border-b px-4 py-3 sm:px-6">
        <Link
          href={STORE_ROUTES.chat.list}
          aria-label="Tất cả cuộc trò chuyện"
          className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex size-11 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none lg:hidden"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1
            id="chat-topic-title"
            className="font-display text-ink-primary text-base font-semibold"
          >
            Cuộc trò chuyện mới
          </h1>
          <p className="text-ink-tertiary text-xs">
            Mở riêng một cuộc trò chuyện cho việc khác với những cuộc đang có.
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
        <form onSubmit={submit} noValidate className="mx-auto w-full max-w-lg space-y-4">
          {refusal?.kind === "cap" ? <OpenConversationsNotice ids={refusal.ids} /> : null}
          {refusal?.kind === "text" ? (
            <div role="alert">
              <Alert tone="danger" title="Không mở được cuộc trò chuyện.">
                {refusal.text}
              </Alert>
            </div>
          ) : null}
          {!canCreate ? (
            <Alert tone="warning" title="Tài khoản chưa được mở cuộc trò chuyện.">
              Vui lòng liên hệ cửa hàng để được cấp quyền chat với Sale.
            </Alert>
          ) : null}
          <div className={FIELD}>
            <Label htmlFor="chat-topic-subject">Chủ đề</Label>
            <Input
              id="chat-topic-subject"
              maxLength={CHAT_SUBJECT_MAX}
              placeholder="Ví dụ: Hỏi giá ly giấy 16oz in 1 màu"
              aria-invalid={errors.subject ? true : undefined}
              aria-describedby={errors.subject ? "chat-topic-subject-error" : undefined}
              className="min-h-11"
              {...register("subject")}
            />
            {errors.subject ? (
              <p id="chat-topic-subject-error" role="alert" className="text-danger text-sm">
                {errors.subject.message}
              </p>
            ) : null}
          </div>
          <div className={FIELD}>
            <Label htmlFor="chat-topic-text">Tin nhắn đầu tiên (không bắt buộc)</Label>
            <Textarea
              id="chat-topic-text"
              rows={4}
              maxLength={CHAT_TEXT_MAX}
              placeholder="Bạn cần Sale hỗ trợ gì?"
              aria-invalid={errors.text ? true : undefined}
              aria-describedby={errors.text ? "chat-topic-text-error" : undefined}
              {...register("text")}
            />
            {errors.text ? (
              <p id="chat-topic-text-error" role="alert" className="text-danger text-sm">
                {errors.text.message}
              </p>
            ) : null}
          </div>
          <Button
            type="submit"
            disabled={!canCreate || open.isPending}
            className="min-h-11 w-full rounded-[var(--r-md)] px-5 sm:w-auto"
          >
            <SendHorizontal aria-hidden className="size-4" />
            {open.isPending ? "Đang mở..." : "Bắt đầu trò chuyện"}
          </Button>
        </form>
      </div>
    </section>
  );
}
