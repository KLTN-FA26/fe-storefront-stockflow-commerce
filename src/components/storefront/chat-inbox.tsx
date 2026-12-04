"use client";

import { CHAT_INBOX_PROJECTS_PAGE } from "@/constants/chat-project";

import { ChatListScreen } from "@/features/chat";
import { useProjects } from "@/features/product-design";

/**
 * The chat's left column: the customer's conversations, and their ACTIVE design projects so a project can be chosen
 * before it has a conversation. The projects are the design feature's, so the page brings them to the chat's list.
 * Projects that fail to load leave the conversations alone: the list offers a retry for that part only.
 */
export function ChatInbox() {
  const projects = useProjects(CHAT_INBOX_PROJECTS_PAGE);
  const failed = Boolean(projects.error) && !projects.data;
  return (
    <ChatListScreen
      projects={projects.data?.items ?? []}
      onRetryProjects={failed ? () => void projects.refetch() : undefined}
    />
  );
}
