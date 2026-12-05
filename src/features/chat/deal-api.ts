import { useInfiniteQuery, useQuery, type QueryClient } from "@tanstack/react-query";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { chatKeys } from "./chat-query-keys";
import { conversationPath, getMessages, withSignal } from "./conversation-api";
import { chatDealsDtoSchema } from "./deal-schemas";
import { replaceMessages, type MessagePages } from "./message-selectors";

import type { ChatDeals, ChatMessage } from "./types";

/** As the whole thread pages (`queries.ts` MESSAGE_PAGE_SIZE). */
const DEAL_PAGE_SIZE = 30;

/** Chat by deal §6: the conversation's deals the customer can see, for the filter row and the panel. */
export async function getConversationDeals(id: string, signal?: AbortSignal): Promise<ChatDeals> {
  const { data } = await api.get<unknown>(conversationPath(id, "/deals"), withSignal(signal));
  return chatDealsDtoSchema.parse(data);
}

/**
 * The deals and their counts. Refreshed whenever a message arrives or is sent (`refreshDeals`), never on a timer: the
 * thread's own catch-up and socket already notice new messages.
 */
export function useConversationDeals(id: string) {
  return useQuery({
    queryKey: chatKeys.deals(id),
    queryFn: ({ signal }) => getConversationDeals(id, signal),
    ...QUERY_TIMES.detail,
  });
}

/**
 * The thread filtered by one deal (§5), paged back by `before` like the whole thread. Fresh on every switch: what
 * arrives while it is on screen comes from the whole thread's cache (`dealTimelineOf`), not from refetching this.
 */
export function useDealMessages(id: string, deal: string | null) {
  return useInfiniteQuery({
    queryKey: chatKeys.dealMessages(id, deal ?? ""),
    queryFn: ({ pageParam, signal }) =>
      getMessages(
        id,
        { before: pageParam ?? undefined, limit: DEAL_PAGE_SIZE, deal: deal ?? undefined },
        signal,
      ),
    initialPageParam: null as number | null,
    getNextPageParam: (last) => last.nextBefore ?? undefined,
    enabled: deal !== null,
    staleTime: 0,
    refetchOnWindowFocus: false,
    gcTime: QUERY_TIMES.detail.gcTime,
  });
}

/** A message sent, arrived or tagged later moves the counts. Joins a fetch already running. */
export const refreshDeals = (client: QueryClient, id: string) =>
  void client.invalidateQueries({ queryKey: chatKeys.deals(id) }, { cancelRefetch: false });

/** A changed message (an edit, a card that moved, a tag added) replaced in every filtered thread that holds it. */
export function replaceInDealPages(
  client: QueryClient,
  id: string,
  messages: readonly ChatMessage[],
) {
  client.setQueriesData<MessagePages>({ queryKey: chatKeys.dealMessagesAll(id) }, (pages) =>
    replaceMessages(pages, messages),
  );
}
