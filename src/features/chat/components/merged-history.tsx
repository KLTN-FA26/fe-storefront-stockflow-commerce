"use client";

import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";

import { formatDateTime } from "@/lib/format/date";
import { cn } from "@/lib/cn";

import { useConversationMessages } from "../queries";
import { timelineOf } from "../selectors";
import type { ChatMergedSource } from "../types";
import { MessagesSkeleton } from "./chat-skeletons";
import { LoadError } from "./load-error";
import { MessageItem } from "./message-item";
import { OlderMessages } from "./older-messages";

/** One merged conversation's messages, read only when the customer opens the block. */
function MergedSourceMessages({ source }: { source: ChatMergedSource }) {
  const messages = useConversationMessages(source.id);
  const timeline = useMemo(() => timelineOf(messages.data), [messages.data]);
  if (messages.isPending) return <MessagesSkeleton />;
  if (messages.error && !messages.data) {
    return (
      <LoadError
        title="Chưa tải được tin nhắn đã gộp"
        error={messages.error}
        onRetry={() => void messages.refetch()}
      />
    );
  }
  return (
    <div className="space-y-4">
      {messages.hasNextPage ? (
        <OlderMessages
          busy={messages.isFetchingNextPage}
          onLoad={() => void messages.fetchNextPage()}
        />
      ) : null}
      {timeline.map((message) => (
        // A merged conversation's cards moved with it (D7 step 4): here they are history, never acted on.
        <MessageItem key={message.id} conversationId={source.id} message={message} canAct={false} />
      ))}
    </div>
  );
}

/**
 * The messages of a merged conversation stay where they were written (D7), so the conversation it went into shows them
 * as a fold above its own.
 */
export function MergedHistory({ sources }: { sources: readonly ChatMergedSource[] }) {
  const [open, setOpen] = useState<string | null>(null);
  if (sources.length === 0) return null;
  return (
    <div className="pt-6">
      {sources.map((source) => {
        const expanded = open === source.id;
        const panel = `merged-${source.id}`;
        return (
          <section
            key={source.id}
            aria-label={`Tin nhắn của cuộc trò chuyện đã gộp: ${source.subject ?? "không chủ đề"}`}
          >
            <button
              type="button"
              aria-expanded={expanded}
              aria-controls={panel}
              onClick={() => setOpen(expanded ? null : source.id)}
              className="border-border-default text-note flex min-h-12 w-full items-center gap-3 border-y py-2 text-left"
            >
              <span className="min-w-0 flex-1">
                <span className="font-semibold">Tin nhắn của cuộc trò chuyện đã gộp</span>
                <span className="text-ink-secondary block truncate">
                  {[source.subject, source.mergedAt ? `gộp ${formatDateTime(source.mergedAt)}` : ""]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </span>
              <ChevronDown
                aria-hidden="true"
                className={cn(
                  "size-4 shrink-0 transition-transform motion-reduce:transition-none",
                  expanded && "rotate-180",
                )}
              />
            </button>
            {expanded ? (
              <div id={panel} className="py-5">
                <MergedSourceMessages source={source} />
              </div>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
