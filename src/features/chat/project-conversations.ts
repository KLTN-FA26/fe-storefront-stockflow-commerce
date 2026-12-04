import { isEnded } from "./selectors";

import type { ChatConversation } from "./types";

/**
 * The conversations the inbox shows: one merged into another (a legacy CLOSED row with `mergedIntoId`) is never
 * listed nor chosen, since merging conversations is gone (C1, D129); its own page still says where it went.
 */
export const listedConversations = (rows: readonly ChatConversation[]) =>
  rows.filter((row) => !row.mergedIntoId);

/**
 * A scope's current conversation and the older ones: the newest still open, else the newest of all, rows in the BE's
 * order (newest activity first). `older` keeps that order, without the current one.
 */
export function splitCurrent(conversations: readonly ChatConversation[]): {
  current: ChatConversation | undefined;
  older: ChatConversation[];
} {
  const current = conversations.find((row) => !isEnded(row.status)) ?? conversations[0];
  return { current, older: conversations.filter((row) => row !== current) };
}

/** Backend sorts general first; retain one current conversation for each project scope. */
export function projectConversations(rows: readonly ChatConversation[]) {
  const { general, projects } = groupConversations(rows);
  return [general, ...projects.map((group) => group.conversations)]
    .map((scope) => splitCurrent(scope).current)
    .filter((row): row is ChatConversation => row !== undefined);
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
 * the order its newest conversation comes (the BE sorts by latest activity), each holding all its listed
 * conversations.
 */
export function groupConversations(rows: readonly ChatConversation[]): {
  general: ChatConversation[];
  projects: ProjectConversationGroup[];
} {
  const general: ChatConversation[] = [];
  const groups = new Map<string, ProjectConversationGroup>();
  for (const row of listedConversations(rows)) {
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
