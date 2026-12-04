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
import { ListPagination } from "@/components/storefront/list-pagination";

import { projectConversations } from "../project-conversations";
import { CHAT_PAGE_SIZE, useMyConversations } from "../queries";

import { ConversationListSkeleton, LoadError } from "./chat-states";
import { ConversationRow } from "./conversation-row";
import { ResponseExpectation } from "./response-expectation";

const pageParser = parseAsInteger.withDefault(1).withOptions({ history: "push", scroll: false });

/**
 * The customer's conversations (C2), the most recently active first, ended ones shown closed: the left column of the
 * chat area, as a messaging app's inbox. The open conversation is highlighted.
 */
export function ChatListScreen() {
  const canCreate = useHasPermission(PERM.chatCreate);
  const canRead = useHasPermission(PERM.chatRead);
  const [urlPage, setPage] = useQueryState("page", pageParser);
  const page = Number.isInteger(urlPage) && urlPage >= 1 ? urlPage : 1;
  const list = useMyConversations({ page, size: CHAT_PAGE_SIZE }, canRead);
  const conversations = projectConversations(list.data?.items ?? []);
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
        {canRead && canCreate && list.isSuccess && !conversations.some((row) => !row.project) ? (
          <Link
            className="text-accent flex min-h-11 items-center px-4"
            href={STORE_ROUTES.chat.new}
          >
            {P.general}
          </Link>
        ) : null}
        {!canRead ? (
          <EmptyState
            title={FLOW_TEXT.chatListScreenText1}
            description={FLOW_TEXT.chatListScreenText2}
          />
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
        ) : !list.data || list.data.items.length === 0 ? (
          <EmptyState title={P.empty} description={P.emptyHint} />
        ) : (
          <>
            <ul className="p-2">
              {conversations.map((conversation) => (
                <li key={conversation.id}>
                  <ConversationRow conversation={conversation} />
                </li>
              ))}
            </ul>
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
