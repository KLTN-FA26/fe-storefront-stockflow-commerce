"use client";

import { FLOW_TEXT } from "@/constants/chat-chat-thread-screen-text";

import { describeBeRefusal } from "@/lib/api/describe-error";

import { toast } from "@/components/shared/Toast";
import { Button } from "@/components/ui/button";

import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { acceptsMessages, conversationTitle } from "../selectors";

import { LoadError, MessagesSkeleton, ThreadSkeleton } from "./chat-states";
import { ContinuedNotice } from "./continued-notice";
import { MergedHistory } from "./merged-history";
import { ThreadComposeArea } from "./thread-compose-area";
import { ThreadSidePanel } from "./thread-context-panel";
import { CsatPanel } from "./thread-footer";
import { ThreadLog } from "./thread-log";
import { ThreadTop } from "./thread-top";
import { useChatThreadState } from "./use-chat-thread-state";

import type { ChatThreadProps } from "../thread-types";

export function ChatThreadScreen({
  conversationId,
  renderProjectActions,
  renderGeneralQuote,
}: ChatThreadProps) {
  const {
    canUpdate,
    detail,
    messages,
    timeline,
    signedCopies,
    contractOrders,
    takeBack,
    endedByServer,
    setEndedByServer,
    attach,
    setAttach,
    continued,
    setContinued,
  } = useChatThreadState(conversationId);
  if (detail.isPending) return <ThreadSkeleton />;
  if (detail.error || !detail.data) {
    return (
      <div className="w-full px-4 py-5 sm:px-6">
        <LoadError
          title={FLOW_TEXT.chatThreadScreenText1}
          error={detail.error}
          onRetry={() => void detail.refetch()}
          backToList
        />
      </div>
    );
  }

  const conversation = detail.data;
  const merged = conversation.mergedIntoId ?? null;
  const writable = !merged && acceptsMessages(conversation) && !endedByServer;
  const surveyOnScreen = timeline.some(
    (message) => message.card?.kind === "CSAT_SURVEY" && message.card.state === "OPEN",
  );
  const onTakeBack = (messageId: string) =>
    takeBack.mutate(messageId, {
      onError: (failure) =>
        toast.error(
          FLOW_TEXT.chatThreadScreenText2,
          describeBeRefusal(failure, CHAT_MESSAGE_BY_CODE),
        ),
    });

  const context = { conversation, contractOrders, renderProjectActions, renderGeneralQuote };

  return (
    // The right pane of the chat area (ChatShell): header bar, messages filling the middle, composer at the foot;
    // from `lg` up the context panel stands to their right.
    <div className="flex min-h-0 flex-1">
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <ThreadTop {...context} />
        {continued && !merged ? (
          <ContinuedNotice
            title={conversationTitle(conversation)}
            onDismiss={() => void setContinued(null)}
          />
        ) : null}
        <ThreadLog
          conversationId={conversationId}
          timeline={timeline}
          canAct={canUpdate}
          onTakeBack={writable ? onTakeBack : undefined}
          signedCopies={signedCopies}
          before={
            <>
              <MergedHistory sources={conversation.mergedFrom} />
              {messages.hasNextPage ? (
                <div className="flex justify-center">
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11 rounded-[var(--r-md)] px-4"
                    disabled={messages.isFetchingNextPage}
                    onClick={() => void messages.fetchNextPage()}
                  >
                    {messages.isFetchingNextPage
                      ? FLOW_TEXT.chatThreadScreenText3
                      : FLOW_TEXT.chatThreadScreenText4}
                  </Button>
                </div>
              ) : null}
            </>
          }
          status={
            messages.isPending ? (
              <MessagesSkeleton />
            ) : messages.error && !messages.data ? (
              <LoadError
                title={FLOW_TEXT.chatThreadScreenText5}
                error={messages.error}
                onRetry={() => void messages.refetch()}
              />
            ) : timeline.length === 0 ? (
              <p className="text-ink-secondary py-8 text-center text-sm">
                {FLOW_TEXT.chatThreadScreenText6}
              </p>
            ) : undefined
          }
          after={
            conversation.canRate && !surveyOnScreen && canUpdate ? (
              <CsatPanel conversationId={conversationId} />
            ) : null
          }
        />
        <ThreadComposeArea
          conversationId={conversationId}
          merged={merged}
          canUpdate={canUpdate}
          writable={writable}
          conversation={conversation}
          attach={attach}
          onEnded={() => setEndedByServer(true)}
          onReopened={() => setEndedByServer(false)}
          onSignedCopyDone={() => void setAttach(null)}
        />
      </section>
      <ThreadSidePanel {...context} />
    </div>
  );
}
