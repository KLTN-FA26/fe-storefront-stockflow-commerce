"use client";

import { TalkError } from "@/features/chat/components/load-error";

export default function ChatThreadError({ error, retry }: { error: Error; retry: () => void }) {
  return <TalkError title="Chưa mở được cuộc trò chuyện" error={error} onRetry={() => retry()} />;
}
