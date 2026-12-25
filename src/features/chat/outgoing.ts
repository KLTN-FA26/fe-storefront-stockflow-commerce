import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback, useSyncExternalStore } from "react";

import type { ChatMessage } from "./types";

/** What a message is sent with: the one it answers, the deal it belongs to (chat by deal). */
export interface SendTag {
  replyToId?: string;
  deal?: string;
}

/** A message on its way. It is drawn in the talk at once and stays there until the BE's own copy has come. */
export interface Outgoing {
  /** The same for every try of the same message: the BE takes a repeated one for one message (C5, C6). */
  clientMessageId: string;
  text: string;
  file: File | null;
  tag: SendTag;
  /** Drawn over the bubble while the BE's copy of the reply is not there. */
  replyTo: ChatMessage | null;
  at: string;
  status: "waiting" | "sending" | "sent" | "failed";
  /** Why it failed, in words. */
  reason?: string;
  /** The BE's id of it, once sent. */
  messageId?: string;
}

export interface Draft {
  text: string;
  files: readonly File[];
}

interface Desk {
  draft: Draft;
  outgoing: readonly Outgoing[];
}

const EMPTY: Desk = { draft: { text: "", files: [] }, outgoing: [] };

/*
 * What the customer is writing and what is on its way, per conversation. It lives in the query cache, not in the
 * component: reading another conversation meanwhile loses neither, and signing out drops it with everything else.
 */
const DESKS = "chat-desk";
const deskKey = (conversationId: string) => [DESKS, conversationId] as const;

const deskOf = (client: QueryClient, id: string) => client.getQueryData<Desk>(deskKey(id)) ?? EMPTY;

function change(client: QueryClient, id: string, next: (desk: Desk) => Desk) {
  // No query observes it, and what nobody observes is thrown away after some minutes.
  client.setQueryDefaults([DESKS], { gcTime: Infinity, structuralSharing: false });
  client.setQueryData<Desk>(deskKey(id), (desk) => next(desk ?? EMPTY));
}

/**
 * Follows it in the very moment it changes. `useQuery` tells its readers a tick later, and until then the field one
 * writes in would hold the old words again: the caret jumps to the end, and a Vietnamese keyboard, which strikes a
 * letter out and writes another in one breath, loses letters.
 */
function useDesk<T>(conversationId: string, select: (desk: Desk) => T): T {
  const client = useQueryClient();
  const subscribe = useCallback(
    (changed: () => void) =>
      client.getQueryCache().subscribe(({ query: { queryKey } }) => {
        if (queryKey[0] === DESKS && queryKey[1] === conversationId) changed();
      }),
    [client, conversationId],
  );
  return useSyncExternalStore(
    subscribe,
    () => select(deskOf(client, conversationId)),
    () => select(EMPTY),
  );
}

const draftOf = (desk: Desk) => desk.draft;
const outgoingOf = (desk: Desk) => desk.outgoing;

export function useDraft(conversationId: string) {
  const client = useQueryClient();
  const draft = useDesk(conversationId, draftOf);
  const setDraft = (next: Partial<Draft>) =>
    change(client, conversationId, (desk) => ({ ...desk, draft: { ...desk.draft, ...next } }));
  return { draft, setDraft };
}

export const useOutgoing = (conversationId: string) => useDesk(conversationId, outgoingOf);

/** The messages on their way of one conversation, for the sender: read and changed outside of any render. */
export function outgoingDesk(client: QueryClient, conversationId: string) {
  const all = () => deskOf(client, conversationId).outgoing;
  const set = (next: (items: readonly Outgoing[]) => readonly Outgoing[]) =>
    change(client, conversationId, (desk) => ({ ...desk, outgoing: next(desk.outgoing) }));
  return {
    all,
    add: (items: readonly Outgoing[]) => set((held) => [...held, ...items]),
    patch: (clientMessageId: string, patch: Partial<Outgoing>) =>
      set((held) =>
        held.map((item) =>
          item.clientMessageId === clientMessageId ? { ...item, ...patch } : item,
        ),
      ),
    remove: (clientMessageId: string) =>
      set((held) => held.filter((item) => item.clientMessageId !== clientMessageId)),
  };
}

/** Those the talk does not hold yet: once the BE's own copy is there, it takes the place of what was drawn for it. */
export function stillOutgoing(
  outgoing: readonly Outgoing[],
  timeline: readonly ChatMessage[],
): Outgoing[] {
  if (outgoing.length === 0) return [];
  const ids = new Set(timeline.map((message) => message.id));
  const clientIds = new Set(timeline.map((message) => message.clientMessageId));
  return outgoing.filter(
    (item) => !clientIds.has(item.clientMessageId) && !(item.messageId && ids.has(item.messageId)),
  );
}
