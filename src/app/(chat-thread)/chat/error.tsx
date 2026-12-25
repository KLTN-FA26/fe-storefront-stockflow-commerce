"use client";

import { TalkError } from "@/features/chat/components/load-error";

export default function ChatError({ error, retry }: { error: Error; retry: () => void }) {
  return <TalkError title="Chưa mở được trang chat" error={error} onRetry={() => retry()} />;
}
