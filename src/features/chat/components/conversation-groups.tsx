"use client";

import { ChevronDown } from "lucide-react";
import { usePathname } from "next/navigation";
import { useId, useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";
import { FLOW_TEXT } from "@/constants/chat-conversation-row-text";
import { CHAT_PROJECT_ENTRY_TEXT as E } from "@/constants/chat-thread-panel-text";

import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { groupConversations, splitCurrent } from "../project-conversations";

import { ConversationRow } from "./conversation-row";
import { ProjectEntryRow } from "./project-entry-row";

import type { ChatConversation } from "../types";
import type { ChatProjectEntry } from "./project-entry-row";

const HEADING = "text-ink-tertiary px-3 pt-3 pb-1 text-xs font-semibold";

/**
 * One scope's conversations: its current one (`splitCurrent`: the newest open, else the newest), then the older ones
 * folded under "Cũ (n)" with how many messages wait unread inside, unfolded from the start when the open page is one
 * of them.
 */
function ConversationFold({
  conversations,
  inProject = false,
  label,
}: {
  conversations: readonly ChatConversation[];
  inProject?: boolean;
  label?: string;
}) {
  const { current, older } = splitCurrent(conversations);
  const pathname = usePathname();
  const [expanded, setExpanded] = useState(() =>
    older.some((row) => pathname === STORE_ROUTES.chat.detail(row.id)),
  );
  const panel = useId();
  const unread = older.reduce((sum, row) => sum + (row.unread ?? 0), 0);
  if (!current) return null;
  return (
    <ul aria-label={label}>
      <li>
        <ConversationRow conversation={current} current inProject={inProject} />
      </li>
      {older.length > 0 ? (
        <li>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={expanded}
            aria-controls={panel}
            onClick={() => setExpanded((open) => !open)}
            className="text-ink-secondary min-h-11 w-full justify-start px-3"
          >
            <ChevronDown aria-hidden className={cn("size-4", expanded && "rotate-180")} />
            {P.older(older.length)}
            {unread > 0 && !expanded ? (
              <span
                aria-label={FLOW_TEXT.conversationRowText2(unread)}
                className="bg-accent text-ink-inverse rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
              >
                {unread > 99 ? "99+" : unread}
              </span>
            ) : null}
          </Button>
          {expanded ? (
            <ul id={panel}>
              {older.map((conversation) => (
                <li key={conversation.id}>
                  <ConversationRow conversation={conversation} inProject={inProject} />
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ) : null}
    </ul>
  );
}

/**
 * The inbox grouped by project: "Trao đổi chung" first, then each project under its own heading, then the projects
 * with no conversation yet (`starts`), each offering to start one. Each scope shows one conversation, the current one
 * (the one `/chat?projectId=` shows), and folds the older ones. A merged conversation is never listed.
 */
export function ConversationGroups({
  rows,
  starts,
}: {
  rows: readonly ChatConversation[];
  starts: readonly ChatProjectEntry[];
}) {
  const { general, projects } = groupConversations(rows);
  return (
    <div className="p-2">
      {general.length > 0 ? <ConversationFold conversations={general} label={P.general} /> : null}
      {projects.map(({ project, conversations }) => {
        const name = E.title(project.name || P.projects);
        return (
          <section key={project.id} aria-label={name}>
            <p aria-hidden className={HEADING}>
              {name}
            </p>
            <ConversationFold conversations={conversations} inProject />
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
