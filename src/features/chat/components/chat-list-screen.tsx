"use client";

import { parseAsString, useQueryStates } from "nuqs";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { usePagePath } from "@/hooks/use-page-path";

import { cn } from "@/lib/cn";

import { ConversationListSkeleton } from "./chat-skeletons";
import css from "./chat-table.module.css";
import { ListSearch } from "./list-search";
import { LoadError } from "./load-error";
import { NewTalkRow } from "./new-talk-row";
import { OUT_OF_HOURS } from "./response-expectation";
import { TalkRows } from "./talk-rows";
import { useSlidingSheet } from "./use-sliding-sheet";
import { useTalkList } from "./use-talk-list";

import type { TalkListInput } from "./use-talk-list";

const about = { projectId: parseAsString, kind: parseAsString, id: parseAsString };

/** The design project whose conversation, or whose first message, the address shows beside the list. */
function useProjectOnScreen() {
  const pathname = usePagePath();
  const [{ projectId, kind, id }] = useQueryStates(about);
  if (pathname === STORE_ROUTES.chat.list) return projectId;
  return pathname === STORE_ROUTES.chat.new && kind === "DESIGN_PROJECT" ? id : null;
}

/**
 * The customer's conversations (C2), the one spoken in last first, with the ended ones and the design `projects` nobody
 * wrote about yet (passed in by the page: they are the design feature's) folded at the end.
 */
export function ChatListScreen(props: TalkListInput) {
  const pathname = usePagePath();
  const project = useProjectOnScreen();
  const talks = useTalkList(props);
  const sheet = useSlidingSheet();
  const { list, canRead } = talks;
  const talkOpen = pathname !== STORE_ROUTES.chat.list || Boolean(project);
  const Title = talkOpen ? "h2" : "h1";

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <Title className="text-section px-6 pt-6 pb-3 font-semibold">{CHAT_WITH_SALES}</Title>
      {talks.searchable ? <ListSearch value={talks.query} onChange={talks.setQuery} /> : null}
      <div
        ref={sheet}
        // Room above the first row: the tab of the open sheet bends into it.
        className={cn(css.rows, "min-h-0 flex-1 overflow-y-auto overscroll-contain pt-3")}
      >
        {talks.canCreate && !talks.searching ? (
          <NewTalkRow current={pathname === STORE_ROUTES.chat.new && !project} />
        ) : null}
        {!canRead ? (
          <p className="text-support text-ink-secondary px-6 py-4">
            Tài khoản này chưa có quyền xem trò chuyện.
          </p>
        ) : list.isPending ? (
          <ConversationListSkeleton />
        ) : list.error && !list.data ? (
          <LoadError
            className="px-6 py-4"
            title="Chưa tải được cuộc trò chuyện"
            error={list.error}
            onRetry={() => void list.refetch()}
          />
        ) : (
          <>
            {!talkOpen && list.data?.items[0]?.withinBusinessHours === false ? (
              <p className="text-note text-ink-secondary px-6 pb-3">{OUT_OF_HOURS}</p>
            ) : null}
            <TalkRows talks={talks} projectOnScreen={project} />
          </>
        )}
      </div>
    </div>
  );
}
