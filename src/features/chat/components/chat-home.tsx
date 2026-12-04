"use client";

import Link from "next/link";
import { useQueryState } from "nuqs";

import { STORE_ROUTES } from "@/constants";

import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";
import { CHAT_PROJECT_ENTRY_TEXT as E } from "@/constants/chat-thread-panel-text";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { Button } from "@/components/ui/button";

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
  // A project nobody wrote in yet: its first message opens the conversation (BE C1 about the project).
  if (!conversation)
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
        <h1 className="font-display text-lg font-semibold">{P.empty}</h1>
        <Button asChild className="min-h-11 rounded-[var(--r-md)] px-4">
          <Link href={STORE_ROUTES.chat.about("DESIGN_PROJECT", projectId)}>{E.start}</Link>
        </Button>
      </div>
    );
  return (
    <ChatThreadScreen
      key={conversation.id}
      conversationId={conversation.id}
      renderProjectActions={renderProjectActions}
    />
  );
}
