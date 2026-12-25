"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";

import { describeBeRefusal } from "@/lib/api/describe-error";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { useRateConversation, useReopenConversation } from "../mutations";

import { CsatForm } from "./csat-form";
import { FootNote } from "./foot-note";

import type { ChatAttachIntent } from "@/constants/routes";

/**
 * An ended conversation (CLOSED, or past its reopen window): C9 continues it, the same one, or a NEW conversation
 * (`continuedFromId`) the page then moves to, still asking for the signed contract when this page was (`attach`).
 */
export function ReopenOffer({
  conversationId,
  unanswered = false,
  onReopened,
  attach,
}: {
  conversationId: string;
  /** Closed by itself: we had asked and heard nothing. */
  unanswered?: boolean;
  onReopened: () => void;
  attach?: ChatAttachIntent | undefined;
}) {
  const router = useRouter();
  const reopen = useReopenConversation(conversationId);
  const [error, setError] = useState<string | null>(null);
  return (
    <FootNote
      said={
        unanswered
          ? "Cuộc trò chuyện đã đóng vì chưa nhận được trả lời"
          : "Cuộc trò chuyện đã kết thúc"
      }
      more="Mở lại để nhắn tiếp, tin nhắn và chứng từ vẫn còn đủ."
      error={error}
    >
      <Button
        type="button"
        disabled={reopen.isPending}
        onClick={() => {
          setError(null);
          reopen.mutate(undefined, {
            onSuccess: (conversation) => {
              onReopened();
              if (conversation.id !== conversationId) {
                router.replace(STORE_ROUTES.chat.detail(conversation.id, attach));
              }
            },
            onError: (failure) => setError(describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE)),
          });
        }}
      >
        {reopen.isPending ? "Đang mở lại" : "Mở lại cuộc trò chuyện"}
      </Button>
    </FootNote>
  );
}

/** C11 for a resolved conversation without a survey card on screen (`canRate`). */
export function CsatPanel({ conversationId }: { conversationId: string }) {
  const rate = useRateConversation(conversationId);
  const [error, setError] = useState<string | null>(null);
  return (
    <section
      data-sheet=""
      aria-labelledby="csat-panel-title"
      className="bg-bg-surface text-ink-primary max-w-[42rem] rounded-[var(--r-md)] p-6 shadow-[var(--sh-md)]"
    >
      <h2 id="csat-panel-title" className="text-sub mb-3 font-semibold text-balance">
        Quý khách có hài lòng với cuộc trò chuyện này?
      </h2>
      <CsatForm
        idPrefix="csat-panel"
        pending={rate.isPending}
        error={error}
        onRate={(values) => {
          setError(null);
          rate.mutate(values, {
            onSuccess: () => toast.success("Cảm ơn Quý khách đã đánh giá."),
            onError: (failure) => setError(describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE)),
          });
        }}
      />
    </section>
  );
}
