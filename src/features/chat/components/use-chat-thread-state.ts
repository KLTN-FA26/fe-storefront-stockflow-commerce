"use client";

import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useEffect, useMemo, useRef, useState } from "react";

import { CHAT_ATTACH_INTENTS } from "@/constants/routes";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { useRealtimeConnected } from "@/lib/realtime";

import { useMarkRead, useTakeBackMessage } from "../mutations";
import { useConversation, useConversationMessages, useMessageCatchUp } from "../queries";
import { useConversationLive } from "../realtime";
import { timelineOf } from "../selectors";
import { contractOrdersOf, signedCopiesOf } from "../thread-facts";

import { useFollowMerge } from "./merged-banner";
import { useDealThread } from "./use-deal-thread";

const attachParser = parseAsStringLiteral(CHAT_ATTACH_INTENTS);
const continuedParser = parseAsStringLiteral(["1"] as const);
export function useChatThreadState(conversationId: string) {
  const canUpdate = useHasPermission(PERM.chatUpdate);
  const live = useRealtimeConnected();
  const detail = useConversation(conversationId, live);
  useConversationLive(conversationId, detail.data?.assignedAgentId);
  const messages = useConversationMessages(conversationId);
  useMessageCatchUp(conversationId, messages.isSuccess, live);
  const whole = useMemo(() => timelineOf(messages.data), [messages.data]);
  // Facts about the thread's documents read the whole thread, whatever the deal filter shows.
  const signedCopies = useMemo(() => signedCopiesOf(whole), [whole]);
  const contexts = detail.data?.contexts;
  const contractOrders = useMemo(() => contractOrdersOf(whole, contexts ?? []), [whole, contexts]);
  // Chat by deal: what is shown is the whole thread, or one deal's messages.
  const deal = useDealThread(conversationId, whole, messages);
  const timeline = deal.timeline;
  const { mutate: markRead } = useMarkRead(conversationId);
  const takeBack = useTakeBackMessage(conversationId);
  const [endedByServer, setEndedByServer] = useState(false);
  // `?attach=pdf` from the order page's "Gửi bản đã ký": cleared from the URL once dismissed or sent, so a reload
  // does not ask again.
  const [attach, setAttach] = useQueryState("attach", attachParser);
  // `?continued=1`: "Chat tư vấn" continued this conversation instead of opening one (D2).
  const [continued, setContinued] = useQueryState("continued", continuedParser);
  useFollowMerge(conversationId, detail.data ? (detail.data.mergedIntoId ?? null) : undefined);
  const marked = useRef(0);
  // Under a deal filter the newest message on screen is not the thread's newest: read is marked in "Tất cả" only.
  const newest = deal.filter ? 0 : (whole.at(-1)?.seq ?? 0);

  // C8 once the newest message on screen is read; the marker never moves back.
  useEffect(() => {
    if (!canUpdate || newest <= marked.current) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    marked.current = newest;
    markRead(newest);
  }, [canUpdate, newest, markRead]);

  return {
    canUpdate,
    detail,
    /** Every message read so far, whatever deal is shown. */
    whole,
    timeline,
    deal,
    signedCopies,
    contractOrders,
    takeBack,
    endedByServer,
    setEndedByServer,
    attach,
    setAttach,
    continued,
    setContinued,
  };
}
