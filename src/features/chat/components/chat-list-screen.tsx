"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { parseAsInteger, useQueryState } from "nuqs";

import { STORE_ROUTES } from "@/constants";
import { CHAT_WITH_SALES } from "@/constants";
import { FLOW_TEXT } from "@/constants/chat-chat-list-screen-text";
import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { ListPagination } from "@/components/storefront/list-pagination";

import { useProjectsWithoutConversation } from "../project-start-queries";
import { CHAT_PAGE_SIZE, useMyConversations } from "../queries";

import { ConversationListSkeleton, LoadError } from "./chat-states";
import { ConversationGroups } from "./conversation-groups";
import { ResponseExpectation } from "./response-expectation";

import type { ChatProjectEntry } from "./project-entry-row";

const pageParser = parseAsInteger.withDefault(1).withOptions({ history: "push", scroll: false });

/**
 * The customer's conversations (C2), the most recently active first, ended ones shown closed: the left column of the
 * chat area, as a messaging app's inbox, grouped by project (`ConversationGroups`). The open conversation is
 * highlighted. After the conversations, on the first page, each of the customer's design `projects` (passed in by the
 * page: they are the design feature's) that has no conversation at all, so the customer can start one.
 */
export function ChatListScreen({
  projects = [],
  onRetryProjects,
}: {
  projects?: readonly ChatProjectEntry[];
  /** Set when the projects failed to load: their part of the list offers a retry instead. */
  onRetryProjects?: (() => void) | undefined;
}) {
  const canCreate = useHasPermission(PERM.chatCreate);
  const canRead = useHasPermission(PERM.chatRead);
  const [urlPage, setPage] = useQueryState("page", pageParser);
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const list = useMyConversations({ page, size: CHAT_PAGE_SIZE }, canRead);
  const rows = list.data?.items ?? [];
  const starts = useProjectsWithoutConversation(
    projects,
    rows,
    canRead && canCreate && list.isSuccess && page === 1,
  );
  const withinBusinessHours = list.data?.items[0]?.withinBusinessHours;
  // UX round 3 K11: an open conversation says the hours in its own header; the inbox says them only while none is.
  const [projectId] = useQueryState("projectId");
  const threadOpen = usePathname() !== STORE_ROUTES.chat.list || Boolean(projectId);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="border-border-default flex items-center justify-between gap-2 border-b px-4 py-2.5">
        <h1 className="font-display text-ink-primary text-lg font-semibold">{CHAT_WITH_SALES}</h1>
      </div>
      {threadOpen ? null : (
        <ResponseExpectation
          className="border-border-default border-b px-4 py-2"
          withinBusinessHours={withinBusinessHours}
        />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {canRead && canCreate && list.isSuccess && !rows.some((row) => !row.project) ? (
          <Link
            className="text-accent flex min-h-11 items-center px-4"
            href={STORE_ROUTES.chat.new}
          >
            {P.general}
          </Link>
        ) : null}
        {!canRead ? (
          <EmptyState title={FLOW_TEXT.chatListScreenText1} />
        ) : list.isPending ? (
          <div className="p-4">
            <ConversationListSkeleton />
          </div>
        ) : list.error && !list.data ? (
          <div className="p-4">
            <LoadError
              title={FLOW_TEXT.chatListScreenText3}
              error={list.error}
              onRetry={() => void list.refetch()}
            />
          </div>
        ) : !list.data || (list.data.items.length === 0 && starts.length === 0) ? (
          <EmptyState title={P.empty} />
        ) : (
          <>
            <ConversationGroups rows={rows} starts={starts} />
            {onRetryProjects && page === 1 ? (
              <div className="text-ink-secondary flex items-center gap-2 px-4 pb-2 text-xs">
                {P.projectsError}
                <Button variant="ghost" size="sm" className="min-h-11" onClick={onRetryProjects}>
                  {P.retry}
                </Button>
              </div>
            ) : null}
            {list.data.totalPages > 1 ? (
              <div className="px-3 pb-3">
                <ListPagination
                  label={FLOW_TEXT.chatListScreenText4}
                  page={list.data.page}
                  totalPages={list.data.totalPages}
                  hasPrevious={list.data.hasPrevious}
                  hasNext={list.data.hasNext}
                  busy={list.isPlaceholderData}
                  onPageChange={(next) => void setPage(next)}
                />
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
