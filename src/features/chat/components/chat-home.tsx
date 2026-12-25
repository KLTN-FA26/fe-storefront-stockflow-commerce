"use client";

import { useRouter } from "next/navigation";
import { useQueryState } from "nuqs";
import { useEffect } from "react";

import { STORE_ROUTES } from "@/constants";

import { useMediaQuery } from "@/hooks/use-media-query";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { newestTalkOf } from "../list-rows";
import { conversationForProject } from "../project-conversations";
import { CHAT_PAGE_SIZE, useMyConversations } from "../queries";

import { ChatNewScreen } from "./chat-new-screen";
import { ThreadSkeleton } from "./chat-skeletons";
import { ChatThreadScreen } from "./chat-thread-screen";
import { TalkError } from "./load-error";

import type { ChatThreadProps } from "../thread-types";
import type { ChatProjectEntry } from "./project-entry-row";

interface ChatHomeProps extends Omit<ChatThreadProps, "conversationId"> {
  projects?: readonly ChatProjectEntry[];
}

/** From here up the list and a conversation lie side by side (ChatShell). */
const SIDE_BY_SIDE = "(min-width: 64rem)";

/** `/chat?projectId=`: the project's current conversation, or its first message while nobody wrote about it. */
function ProjectTalk({ projectId, projects, ...render }: ChatHomeProps & { projectId: string }) {
  const list = useMyConversations({ page: 1, size: 20, projectId }, true);
  if (list.isPending || list.isPlaceholderData) return <ThreadSkeleton />;
  if (list.error) {
    return (
      <TalkError
        title="Chưa mở được cuộc trò chuyện của dự án"
        error={list.error}
        onRetry={() => void list.refetch()}
      />
    );
  }
  const conversation = conversationForProject(list.data.items, projectId);
  return conversation ? (
    <ChatThreadScreen key={conversation.id} conversationId={conversation.id} {...render} />
  ) : (
    <ChatNewScreen kind="DESIGN_PROJECT" id={projectId} projects={projects ?? []} />
  );
}

/**
 * `/chat` itself: beside the list the conversation spoken in last is opened at once, its address taking this one's place
 * so that Back leads out of the chat. Nobody wrote yet: the opening screen. On a phone the list alone is shown.
 */
function LatestTalk({ projects = [] }: Pick<ChatHomeProps, "projects">) {
  const router = useRouter();
  const wide = useMediaQuery(SIDE_BY_SIDE);
  const [page] = useQueryState("page");
  const list = useMyConversations({ page: 1, size: CHAT_PAGE_SIZE }, true);
  const newest = list.data ? newestTalkOf(list.data.items) : undefined;
  const address = newest
    ? `${STORE_ROUTES.chat.detail(newest.id)}${page ? `?page=${encodeURIComponent(page)}` : ""}`
    : null;
  useEffect(() => {
    if (wide && address) router.replace(address);
  }, [wide, address, router]);
  if (list.isPending || newest) return <ThreadSkeleton />;
  return <ChatNewScreen projects={projects} alone={!list.error} />;
}

export function ChatHome({ projects = [], ...render }: ChatHomeProps) {
  const [projectId] = useQueryState("projectId");
  const canRead = useHasPermission(PERM.chatRead);
  if (!canRead) return <ChatNewScreen projects={projects} />;
  return projectId ? (
    <ProjectTalk key={projectId} projectId={projectId} projects={projects} {...render} />
  ) : (
    <LatestTalk projects={projects} />
  );
}
