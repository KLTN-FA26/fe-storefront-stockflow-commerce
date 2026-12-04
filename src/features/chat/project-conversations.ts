import { isEnded } from "./selectors";

import type { ChatConversation } from "./types";

/** Backend sorts general first; retain one current conversation for each project scope. */
export function projectConversations(rows: readonly ChatConversation[]) {
  const scopes = new Map<string, ChatConversation>();
  for (const row of rows) {
    const key = row.project?.id ?? "general";
    const current = scopes.get(key);
    if (!current || (isEnded(current.status) && !isEnded(row.status))) scopes.set(key, row);
  }
  return [...scopes.values()].sort(
    (a, b) => Number(Boolean(a.project)) - Number(Boolean(b.project)),
  );
}

export const conversationForProject = (rows: readonly ChatConversation[], projectId: string) =>
  projectConversations(rows).find((row) => row.project?.id === projectId);
