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

export interface ProjectConversationGroup {
  project: NonNullable<ChatConversation["project"]>;
  /** Every conversation of the project on the page, closed ones included, in the BE's order (newest activity first). */
  conversations: ChatConversation[];
}

/**
 * The inbox's sections: the conversations about no project ("Trao đổi chung") first, then one group per project in
 * the order its newest conversation comes (the BE sorts by latest activity), each holding all its conversations.
 */
export function groupConversations(rows: readonly ChatConversation[]): {
  general: ChatConversation[];
  projects: ProjectConversationGroup[];
} {
  const general: ChatConversation[] = [];
  const groups = new Map<string, ProjectConversationGroup>();
  for (const row of rows) {
    if (!row.project) {
      general.push(row);
      continue;
    }
    const group = groups.get(row.project.id) ?? { project: row.project, conversations: [] };
    group.conversations.push(row);
    groups.set(row.project.id, group);
  }
  return { general, projects: [...groups.values()] };
}
