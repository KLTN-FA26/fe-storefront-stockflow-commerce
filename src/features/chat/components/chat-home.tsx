"use client";

import { useQueryState } from "nuqs";

import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { conversationForProject } from "../project-conversations";
import { useMyConversations } from "../queries";

import { LoadError, ThreadSkeleton } from "./chat-states";
import { ChatThreadScreen } from "./chat-thread-screen";

import type { ReactNode } from "react";

export function ChatHome({
  renderProjectActions,
}: {
  renderProjectActions?: ((projectId: string, conversationId: string) => ReactNode) | undefined;
}) {
  const [projectId] = useQueryState("projectId");
  const canRead = useHasPermission(PERM.chatRead);
  const list = useMyConversations(
    { page: 1, size: 20, projectId: projectId ?? undefined },
    canRead && !!projectId,
  );
  if (!projectId || !canRead)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
        <h1 className="font-display text-lg font-semibold">{P.choose}</h1>
        <p className="text-ink-secondary text-sm">{P.hint}</p>
      </div>
    );
  if (list.isPending || list.isPlaceholderData) return <ThreadSkeleton />;
  if (list.error)
    return (
      <LoadError
        title={P.error}
        error={list.error}
        onRetry={() => void list.refetch()}
        backToList
      />
    );
  const conversation = conversationForProject(list.data?.items ?? [], projectId);
  if (!conversation) return <p className="p-6 text-sm">{P.empty}</p>;
  return (
    <ChatThreadScreen
      key={conversation.id}
      conversationId={conversation.id}
      renderProjectActions={renderProjectActions}
    />
  );
}
