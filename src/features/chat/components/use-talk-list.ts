import { useQueries } from "@tanstack/react-query";
import { parseAsInteger, useQueryState } from "nuqs";
import { useState } from "react";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { goodNameOf } from "../goods";
import { found, listRowsOf } from "../list-rows";
import { useProjectsWithoutConversation } from "../project-start-queries";
import { CHAT_PAGE_SIZE, useMyConversations } from "../queries";
import { lastLineOf } from "../selectors";
import { talkNameOf, talkOrdersOf } from "../talk-name";

import { orderGoodsQuery } from "./use-goods";

import type { ChatConversation } from "../types";
import type { ChatProjectEntry } from "./project-entry-row";

const pageParser = parseAsInteger.withDefault(1).withOptions({ history: "push", scroll: false });

/** A list one still takes in at a glance needs no search over it. */
const SEARCH_FROM = 9;
/** What a search looks through: the longest page the BE gives. */
const SEARCHED = { page: 1, size: 100 } as const;

const orderOf = (row: ChatConversation) => talkOrdersOf(row)[0]?.refId;

/** The goods of the talks looked through, those of each row's picture: a talk is looked up by them. */
function useGoodsOf(rows: readonly ChatConversation[]) {
  const orders = [...new Set(rows.flatMap((row) => orderOf(row) ?? []))];
  const read = useQueries({ queries: orders.map((id) => orderGoodsQuery(id)) });
  return (row: ChatConversation) => read[orders.indexOf(orderOf(row) ?? "")]?.data?.goods;
}

export interface TalkListInput {
  projects?: readonly ChatProjectEntry[];
  /** Set when the projects failed to load: their part of the list offers a retry instead. */
  onRetryProjects?: (() => void) | undefined;
}

/** What the list holds: a page of the conversations, or what a search finds in all of them, and the projects without one. */
export function useTalkList({ projects = [], onRetryProjects }: TalkListInput) {
  const canCreate = useHasPermission(PERM.chatCreate);
  const canRead = useHasPermission(PERM.chatRead);
  const [urlPage, setPage] = useQueryState("page", pageParser);
  const [query, setQuery] = useState("");
  const page = urlPage >= 1 ? urlPage : 1;
  const searching = query.trim().length > 0;

  const list = useMyConversations({ page, size: CHAT_PAGE_SIZE }, canRead);
  const all = useMyConversations(SEARCHED, canRead && searching);
  const items = (searching ? all.data : undefined)?.items ?? list.data?.items ?? [];
  const goodsOf = useGoodsOf(searching ? items : []);
  // What the row says, and its goods by the name the customer gave them: why it was found is plain to see.
  const matching = (row: ChatConversation) => {
    const goods = goodsOf(row);
    return found(query, [
      talkNameOf(row, goods),
      lastLineOf(row.lastMessage)?.text,
      ...(goods ?? []).map(goodNameOf),
    ]);
  };
  const starts = useProjectsWithoutConversation(
    projects,
    list.data?.items ?? [],
    canRead && canCreate && list.isSuccess && page === 1,
  );
  const projectsFailed = Boolean(onRetryProjects || starts.error);
  return {
    canCreate,
    canRead,
    list,
    ...listRowsOf(searching ? items.filter(matching) : items),
    starts: searching ? [] : starts.projects,
    retryProjects:
      page === 1 && projectsFailed
        ? () => {
            onRetryProjects?.();
            if (starts.error) void starts.refetch();
          }
        : undefined,
    searchable: (list.data?.totalElements ?? 0) >= SEARCH_FROM,
    searching,
    query,
    setQuery,
    setPage: (next: number) => void setPage(next),
  };
}

export type TalkList = ReturnType<typeof useTalkList>;
