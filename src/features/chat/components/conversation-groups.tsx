"use client";

import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";
import { CHAT_PROJECT_ENTRY_TEXT as E } from "@/constants/chat-thread-panel-text";

import { groupConversations, projectConversations } from "../project-conversations";

import { ConversationRow } from "./conversation-row";
import { ProjectEntryRow } from "./project-entry-row";

import type { ChatConversation } from "../types";
import type { ChatProjectEntry } from "./project-entry-row";

const HEADING = "text-ink-tertiary px-3 pt-3 pb-1 text-xs font-semibold";

/**
 * The inbox grouped by project: "Trao đổi chung" first, then each project under its own heading with all its
 * conversations (closed ones too), then the projects with no conversation yet (`starts`), each offering to start one.
 * A project's current conversation (open first, `projectConversations`) is the one `/chat?projectId=` shows.
 */
export function ConversationGroups({
  rows,
  starts,
}: {
  rows: readonly ChatConversation[];
  starts: readonly ChatProjectEntry[];
}) {
  const { general, projects } = groupConversations(rows);
  const current = new Set(projectConversations(rows).map((row) => row.id));
  return (
    <div className="p-2">
      {general.length > 0 ? (
        <ul aria-label={P.general}>
          {general.map((conversation) => (
            <li key={conversation.id}>
              <ConversationRow conversation={conversation} current />
            </li>
          ))}
        </ul>
      ) : null}
      {projects.map(({ project, conversations }) => {
        const name = E.title(project.name || P.projects);
        return (
          <section key={project.id} aria-label={name}>
            <p aria-hidden className={HEADING}>
              {name}
            </p>
            <ul>
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <ConversationRow
                    conversation={conversation}
                    current={current.has(conversation.id)}
                  />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {starts.length > 0 ? (
        <ul aria-label={P.projects}>
          {starts.map((project) => (
            <li key={project.id}>
              <ProjectEntryRow project={project} />
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
