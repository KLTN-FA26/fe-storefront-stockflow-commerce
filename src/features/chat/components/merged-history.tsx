"use client";

import { useMemo, useState } from "react";
import { ChevronDown, Merge } from "lucide-react";

import { formatDateTime } from "@/lib/format/date";
import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { useConversationMessages } from "../queries";
import { timelineOf } from "../selectors";
import type { ChatMergedSource } from "../types";
import { LoadError, MessagesSkeleton } from "./chat-states";
import { MessageItem } from "./message-item";

/** One merged conversation's messages, read only when the customer opens the block. */
function MergedSourceMessages({ source }: { source: ChatMergedSource }) {
  const messages = useConversationMessages(source.id);
  const timeline = useMemo(() => timelineOf(messages.data), [messages.data]);
  if (messages.isPending) return <MessagesSkeleton />;
  if (messages.error && !messages.data) {
    return (
      <LoadError
        title="Không tải được tin nhắn đã gộp"
        error={messages.error}
        onRetry={() => void messages.refetch()}
      />
    );
  }
  return (
    <div className="space-y-2">
      {messages.hasNextPage ? (
        <div className="flex justify-center">
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            disabled={messages.isFetchingNextPage}
            onClick={() => void messages.fetchNextPage()}
          >
            {messages.isFetchingNextPage ? "Đang tải..." : "Xem tin nhắn cũ hơn"}
          </Button>
        </div>
      ) : null}
      {timeline.map((message) => (
        // A merged conversation's cards moved with it (D7 step 4): here they are history, never acted on.
        <MessageItem key={message.id} conversationId={source.id} message={message} canAct={false} />
      ))}
    </div>
  );
}

/**
 * "Tin nhắn của cuộc trò chuyện đã gộp" (D7): the messages of a merged conversation stay where they were written, so
 * the conversation it went into shows them as a block the customer opens, above its own messages.
 */
export function MergedHistory({ sources }: { sources: readonly ChatMergedSource[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (sources.length === 0) return null;
  return (
    <div className="space-y-2">
      {sources.map((source) => {
        const expanded = open === source.id;
        const panel = `merged-${source.id}`;
        return (
          <section
            key={source.id}
            aria-label={`Tin nhắn của cuộc trò chuyện đã gộp: ${source.subject ?? "không chủ đề"}`}
            className="border-border-default bg-bg-subtle rounded-[var(--r-lg)] border"
          >
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={panel}
              onClick={() => setOpen(expanded ? null : source.id)}
              className="focus-visible:ring-accent flex min-h-11 w-full items-center gap-2 rounded-[var(--r-lg)] px-3 py-2 text-left text-sm focus-visible:ring-2 focus-visible:outline-none"
            >
              <Merge aria-hidden className="text-ink-tertiary size-4 shrink-0" />
              <span className="min-w-0 flex-1">
                <span className="text-ink-primary block font-medium">
                  Tin nhắn của cuộc trò chuyện đã gộp
                </span>
                <span className="text-ink-tertiary block truncate text-xs">
                  {source.subject ?? "Không chủ đề"}
                  {source.mergedAt ? ` · gộp lúc ${formatDateTime(source.mergedAt)}` : ""}
                </span>
              </span>
              <ChevronDown
                aria-hidden
                className={cn("text-ink-tertiary size-4 shrink-0", expanded && "rotate-180")}
              />
            </button>
            {expanded ? (
              <div id={panel} className="border-border-default border-t p-3">
                <MergedSourceMessages source={source} />
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
