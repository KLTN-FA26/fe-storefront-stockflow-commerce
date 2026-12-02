"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Merge } from "lucide-react";

import { STORE_ROUTES } from "@/constants";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

/**
 * CHAT-HOP-DONG D7: a conversation merged while the customer has it open moves them to the one it went into, with a
 * toast. One opened already merged (an old link) stays, with the banner, so the customer sees where they are.
 * `mergedIntoId` is undefined until the conversation is loaded.
 */
export function useFollowMerge(conversationId: string, mergedIntoId: string | null | undefined) {
  const router = useRouter();
  const seen = useRef<{ id: string; open: boolean } | null>(null);
  useEffect(() => {
    if (mergedIntoId === undefined) return;
    if (seen.current?.id !== conversationId) {
      seen.current = { id: conversationId, open: mergedIntoId === null };
      return;
    }
    if (mergedIntoId && seen.current.open) {
      seen.current = { id: conversationId, open: false };
      toast.info(
        "Cuộc trò chuyện đã được gộp",
        "Đang chuyển sang cuộc trò chuyện tiếp tục việc này.",
      );
      router.replace(STORE_ROUTES.chat.detail(mergedIntoId));
    }
  }, [conversationId, mergedIntoId, router]);
}

/** In place of the composer: this conversation goes on in another one (D7); nothing is written here any more. */
export function MergedBanner({ mergedIntoId }: { mergedIntoId: string }) {
  return (
    <div
      role="status"
      className="border-border-default bg-bg-surface space-y-2 rounded-[var(--r-lg)] border p-[var(--card-pad)]"
    >
      <p className="text-ink-primary flex items-center gap-2 text-sm font-medium">
        <Merge aria-hidden className="text-ink-tertiary size-4" />
        Cuộc trò chuyện này đã được gộp
      </p>
      <p className="text-ink-secondary text-sm">
        Sale đã gộp cuộc trò chuyện này vào một cuộc khác cùng việc. Lịch sử ở đây vẫn được giữ; hãy
        nhắn tiếp ở cuộc trò chuyện kia.
      </p>
      <Button asChild className="min-h-11 rounded-[var(--r-md)] px-4">
        <Link href={STORE_ROUTES.chat.detail(mergedIntoId)}>
          Đi tới cuộc trò chuyện
          <ArrowRight aria-hidden className="size-4" />
        </Link>
      </Button>
    </div>
  );
}
