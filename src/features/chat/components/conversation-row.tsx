"use client";

import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQueryState } from "nuqs";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/chat-conversation-row-text";

import { cn } from "@/lib/cn";
import { formatRelative } from "@/lib/format/date";

import { ToneBadge } from "@/components/storefront/tone-badge";

import { contextKindLabel, conversationStatusOf } from "../labels";
import { latestDocumentTitle, latestStatusView } from "../latest-status";
import { conversationTitle, isEnded, messagePreview } from "../selectors";

import type { ChatConversation } from "../types";

/**
 * One conversation of the list: subject, what it is about, last message, unread, status. It opens itself; `current`
 * marks a project's current conversation, the one `/chat?projectId=` shows, so it is highlighted there too. Under its
 * project's heading (`inProject`) it never repeats the project's name: it is named by its newest document, else by
 * its last message (then shown once).
 */
export function ConversationRow({
  conversation,
  current = false,
  inProject = false,
}: {
  conversation: ChatConversation;
  current?: boolean;
  inProject?: boolean;
}) {
  const status = conversationStatusOf(conversation);
  const latest = latestStatusView(conversation.latestStatus);
  const ended = isEnded(conversation.status);
  const unread = conversation.unread ?? 0;
  const href = STORE_ROUTES.chat.detail(conversation.id);
  const [selectedProject] = useQueryState("projectId");
  const active =
    usePathname() === STORE_ROUTES.chat.detail(conversation.id) ||
    Boolean(current && conversation.project && selectedProject === conversation.project.id);
  const preview = messagePreview(conversation.lastMessage);
  const document = inProject ? latestDocumentTitle(conversation.latestStatus) : null;
  const title = inProject ? (document ?? preview) : conversationTitle(conversation);
  const kinds = [
    ...new Set(conversation.contexts.map((context) => contextKindLabel(context.kind))),
  ];
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-accent flex min-h-16 items-start gap-3 rounded-[var(--r-md)] px-3 py-2.5 transition-colors focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
        active ? "bg-accent/10" : "hover:bg-bg-subtle",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full",
          ended ? "bg-bg-muted text-ink-tertiary" : "bg-accent/10 text-accent",
        )}
      >
        <MessageCircle className="size-5" />
      </span>
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-start justify-between gap-2">
          <h2
            className={cn(
              "line-clamp-2 text-sm break-words",
              unread > 0 ? "text-ink-primary font-bold" : "text-ink-primary font-semibold",
            )}
          >
            {title}
          </h2>
          {conversation.lastMessageAt ? (
            <span className="text-ink-tertiary shrink-0 text-xs tabular-nums">
              {formatRelative(conversation.lastMessageAt)}
            </span>
          ) : null}
        </div>
        {kinds.length > 0 ? (
          <p className="text-ink-tertiary truncate text-xs">
            {FLOW_TEXT.conversationRowText1}
            {kinds.join(", ")}
          </p>
        ) : null}
        {inProject && !document ? null : (
          <p
            className={cn(
              "truncate text-sm",
              unread > 0 ? "text-ink-primary" : "text-ink-secondary",
            )}
          >
            {preview}
          </p>
        )}
        {latest ? (
          <p className="text-ink-secondary flex min-w-0 items-center gap-2 text-xs">
            {document ? null : <span className="truncate">{latest.title}</span>}
            <ToneBadge label={latest.badge.label} tone={latest.badge.tone} size="sm" />
          </p>
        ) : null}
        <div className="flex items-center gap-2 pt-1">
          <ToneBadge label={status.label} tone={status.tone} size="sm" />
          {unread > 0 ? (
            <span
              aria-label={FLOW_TEXT.conversationRowText2(unread)}
              className="bg-accent text-ink-inverse rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
