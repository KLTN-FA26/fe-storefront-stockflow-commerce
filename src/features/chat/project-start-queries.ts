import { useQueries } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { listMyConversations } from "./api";
import { chatKeys } from "./chat-query-keys";

import type { ChatConversation, ChatListParams } from "./types";

/** One conversation is enough to know a project has one (C2 filtered by `projectId`). */
const projectProbe = (projectId: string): ChatListParams => ({ page: 1, size: 1, projectId });

/**
 * The customer's projects that have no conversation at all, asked of the BE per project (C2 `projectId`, closed
 * conversations included), not read off the loaded page: a project whose conversations sit on a later page is not
 * offered a second start. Projects already seen on the page are not asked; a project whose answer is pending or
 * failed is left out rather than offered, with the error and a retry returned to the inbox.
 */
export function useProjectsWithoutConversation<T extends { id: string }>(
  projects: readonly T[],
  seen: readonly ChatConversation[],
  enabled: boolean,
) {
  const talked = new Set(seen.flatMap((row) => (row.project ? [row.project.id] : [])));
  const unknown = projects.filter((project) => !talked.has(project.id));
  const answers = useQueries({
    queries: unknown.map((project) => ({
      queryKey: chatKeys.list(projectProbe(project.id)),
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        listMyConversations(projectProbe(project.id), signal),
      enabled,
      ...QUERY_TIMES.list,
    })),
  });
  return {
    projects: unknown.filter((_, index) => answers[index]?.data?.totalElements === 0),
    error: enabled ? answers.find((answer) => answer.isError)?.error : null,
    refetch: () =>
      Promise.all(answers.filter((answer) => answer.isError).map((answer) => answer.refetch())),
  };
}
