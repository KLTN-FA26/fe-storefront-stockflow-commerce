"use client";

import { useRef, useState } from "react";

import { describeBeRefusal } from "@/lib/api/describe-error";
import { cn } from "@/lib/cn";

import { toast } from "@/components/shared/Toast";

import { asksOf, supplementsBeforeSigning } from "../asks";
import { DEAL_DESIGN_KEY, messageDealOf, sendTagOf } from "../deal-selectors";
import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { stillOutgoing, useDraft, useOutgoing } from "../outgoing";
import { acceptsMessages } from "../selectors";
import { talkNameOf } from "../talk-name";

import css from "./chat-table.module.css";
import { MessagesSkeleton, ThreadSkeleton } from "./chat-skeletons";
import { NextAsk } from "./cards/next-ask";
import { OrderFactsProvider, orderFactsOf } from "./cards/order-facts";
import { ContinuedNotice } from "./continued-notice";
import { Docket } from "./docket";
import { DropZone } from "./drop-zone";
import { FilterLine } from "./filter-line";
import { LoadError, TalkError } from "./load-error";
import { MergedHistory } from "./merged-history";
import { OlderMessages } from "./older-messages";
import { TalkHead } from "./talk-head";
import { useTalkGoods } from "./talk-picture";
import { ThreadComposeArea } from "./thread-compose-area";
import { CsatPanel } from "./thread-footer";
import { ThreadLog } from "./thread-log";
import { useChatThreadState } from "./use-chat-thread-state";
import { useChosenFiles } from "./use-chosen-files";
import { useDocketShown } from "./use-docket-shown";
import { usePaperAnswer } from "./use-paper-answer";
import { useSender } from "./use-sender";

import type { ChatThreadProps } from "../thread-types";
import type { ChatMessage, ChatMessageDeal } from "../types";
import type { ComposerDealContext } from "./composer-tag";
import type { useDealThread } from "./use-deal-thread";

/** The deal the next message belongs to: the one the talk is filtered by, while it was not taken off. */
function filterTagOf(deal: ReturnType<typeof useDealThread>): ChatMessageDeal | null {
  if (!deal.filter || deal.detached) return null;
  if (deal.filter === DEAL_DESIGN_KEY) return { key: DEAL_DESIGN_KEY, design: true };
  const found = deal.deals.data?.deals.find((candidate) => candidate.key === deal.filter);
  return found ? messageDealOf(found) : { key: deal.filter, design: false };
}

/** One conversation: the sheet it is read and written on, and the order's docket lying beside it. */
export function ChatThreadScreen({
  conversationId,
  renderProjectActions,
  renderGeneralQuote,
}: ChatThreadProps) {
  const state = useChatThreadState(conversationId);
  const { canUpdate, detail, whole, timeline, deal, signedCopies } = state;
  const { draft, setDraft } = useDraft(conversationId);
  const files = useChosenFiles(draft, setDraft);
  const writeAnswer = usePaperAnswer(draft, setDraft);
  const picker = useRef<HTMLInputElement>(null);
  const words = useRef<HTMLTextAreaElement>(null);
  const written = useOutgoing(conversationId);
  const goods = useTalkGoods(detail.data);
  const [docketShown, setDocketShown] = useDocketShown();
  const [docketOver, setDocketOver] = useState(false);
  const sender = useSender(conversationId, whole, {
    onEnded: () => state.setEndedByServer(true),
    onRefused: deal.dropTag,
    onFileSent: () => {
      if (state.attach) void state.setAttach(null);
    },
  });

  if (detail.isPending) return <ThreadSkeleton />;
  if (detail.error || !detail.data) {
    return (
      <TalkError
        title="Chưa mở được cuộc trò chuyện"
        error={detail.error}
        onRetry={() => void detail.refetch()}
      />
    );
  }

  const conversation = detail.data;
  const name = talkNameOf(conversation, goods);
  const merged = conversation.mergedIntoId ?? null;
  const writable = !merged && acceptsMessages(conversation) && !state.endedByServer;
  const composing = writable && canUpdate;
  const surveyOnScreen = timeline.some(
    (message) => message.card?.kind === "CSAT_SURVEY" && message.card.state === "OPEN",
  );
  // Under a deal filter the pages and their states are the filter's (`useDealThread`).
  const messages = deal.pages;
  // What is on its way under another deal than the one shown waits in "Tất cả" with the rest.
  const outgoing = stillOutgoing(written, whole).filter(
    (item) => !deal.filter || item.tag.deal === deal.filter,
  );
  const dealContext: ComposerDealContext = {
    replyTo: deal.replyTo,
    onCancelReply: () => deal.setReplyTo(null),
    tag: filterTagOf(deal),
    onRemoveTag: deal.detach,
    send: sendTagOf(deal),
    onSent: deal.sent,
    onRefused: deal.dropTag,
  };
  const deals = deal.deals.data;
  const asks = asksOf(whole, signedCopies);
  const jump = (target: { id: string; seq: number }) => {
    setDocketOver(false);
    void deal.jumpTo(target);
  };
  // Under a filter the most pressing of what is shown leads, as in the docket beside it.
  const next = asks.find((ask) => !deal.filter || ask.deal === deal.filter);
  const reply = (message: ChatMessage, answer?: string) => {
    deal.setReplyTo(message);
    if (answer) writeAnswer(answer);
    words.current?.focus();
  };

  return (
    <div className={css.talk} data-docket={docketShown ? "open" : "shut"}>
      <DropZone
        onFiles={composing ? files.add : undefined}
        className="bg-bg-surface flex min-h-0 min-w-0 flex-col lg:rounded-t-[var(--r-md)]"
      >
        <TalkHead
          conversation={conversation}
          name={name}
          docketShown={docketShown}
          onDocket={() => setDocketShown(!docketShown)}
          onDocketOver={() => setDocketOver(true)}
        />
        {state.continued && !merged ? (
          <ContinuedNotice title={name} onDismiss={() => void state.setContinued(null)} />
        ) : null}
        {deal.filter ? (
          <FilterLine
            tag={filterTagOf(deal)}
            filter={deal.filter}
            onClear={() => deal.setFilter(null)}
          />
        ) : null}
        <OrderFactsProvider value={orderFactsOf(deals?.deals ?? [])}>
          <NextAsk value={next?.messageId ?? null}>
            <ThreadLog
              // A new filter is a new list: it opens at its newest message.
              key={deal.filter ?? ""}
              conversationId={conversationId}
              timeline={timeline}
              outgoing={outgoing}
              onRetry={sender.retry}
              onDrop={sender.drop}
              agent={conversation.assignedAgentName}
              namesDeals={!deal.filter && (deals?.deals.length ?? 0) > 1}
              canAct={canUpdate}
              onTakeBack={
                writable
                  ? (messageId) =>
                      state.takeBack.mutate(messageId, {
                        onError: (failure) =>
                          toast.error(
                            "Không thu hồi được tin nhắn",
                            describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE),
                          ),
                      })
                  : undefined
              }
              signedCopies={signedCopies}
              supplements={supplementsBeforeSigning(whole)}
              onReply={composing ? reply : undefined}
              onJump={jump}
              flashId={deal.flashId}
              before={
                <>
                  <MergedHistory sources={conversation.mergedFrom} />
                  {messages.hasNextPage ? (
                    <OlderMessages
                      busy={messages.isFetchingNextPage}
                      onLoad={() => void messages.fetchNextPage()}
                    />
                  ) : null}
                </>
              }
              status={
                messages.isPending ? (
                  <MessagesSkeleton />
                ) : messages.error && !messages.data ? (
                  <LoadError
                    title="Chưa tải được tin nhắn"
                    error={messages.error}
                    onRetry={() => void messages.refetch()}
                  />
                ) : timeline.length + outgoing.length === 0 ? (
                  <p className="text-support text-ink-secondary pb-2">
                    {deal.filter
                      ? "Chưa có tin nhắn về nội dung này."
                      : "Quý khách nhắn tin đầu tiên."}
                  </p>
                ) : undefined
              }
              after={
                conversation.canRate && !surveyOnScreen && canUpdate ? (
                  <CsatPanel conversationId={conversationId} />
                ) : null
              }
            />
          </NextAsk>
        </OrderFactsProvider>
        <ThreadComposeArea
          conversationId={conversationId}
          merged={merged}
          canUpdate={canUpdate}
          writable={writable}
          conversation={conversation}
          attach={state.attach}
          onReopened={() => state.setEndedByServer(false)}
          onSignedCopyDone={() => void state.setAttach(null)}
          sender={sender}
          files={files}
          picker={picker}
          textRef={words}
          dealContext={dealContext}
        />
      </DropZone>
      {docketOver ? (
        // The talk stays in sight behind it: a click there goes back to it, as Escape does.
        <div
          aria-hidden="true"
          onClick={() => setDocketOver(false)}
          className="bg-stock-ink/40 absolute inset-0 z-10 xl:hidden"
        />
      ) : null}
      <Docket
        conversation={conversation}
        talkName={name}
        deals={deals}
        reading={deal.deals.isPending}
        filter={deal.filter}
        onFilter={deal.setFilter}
        timeline={whole}
        asks={asks}
        contractOrders={state.contractOrders}
        onJump={jump}
        onFile={composing ? () => picker.current?.click() : undefined}
        over={docketOver}
        onClose={() => setDocketOver(false)}
        renderProjectActions={renderProjectActions}
        renderGeneralQuote={renderGeneralQuote}
        className={cn(
          "max-xl:absolute max-xl:inset-y-0 max-xl:right-0 max-xl:z-10 max-xl:w-full max-xl:sm:w-96",
          docketOver ? "flex" : "max-xl:hidden",
          docketShown ? "xl:flex" : "xl:hidden",
        )}
      />
    </div>
  );
}
