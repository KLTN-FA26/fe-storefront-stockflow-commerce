"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { STORE_ROUTES } from "@/constants";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { FootNote } from "./foot-note";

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
      toast.info("Cuộc trò chuyện đã được gộp", "Đang chuyển sang cuộc trò chuyện cùng việc.");
      router.replace(STORE_ROUTES.chat.detail(mergedIntoId));
    }
  }, [conversationId, mergedIntoId, router]);
}

/** In place of the composer: this conversation goes on in another one (D7); nothing is written here any more. */
export function MergedBanner({ mergedIntoId }: { mergedIntoId: string }) {
  return (
    <FootNote
      said="Quý khách nhắn tiếp ở cuộc trò chuyện đã gộp"
      more="Tin nhắn ở đây vẫn được giữ."
    >
      <Button asChild>
        <Link href={STORE_ROUTES.chat.detail(mergedIntoId)}>Đi tới cuộc trò chuyện</Link>
      </Button>
    </FootNote>
  );
}
