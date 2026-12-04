import { FLOW_TEXT } from "@/constants/chat-chat-thread-screen-text";

import { isEnded } from "../selectors";

import { MergedBanner } from "./merged-banner";
import { ThreadComposer } from "./thread-composer";
import { ReopenOffer } from "./thread-footer";

export function ThreadComposeArea({
  conversationId,
  merged,
  canUpdate,
  writable,
  conversation,
  attach,
  onEnded,
  onReopened,
  onSignedCopyDone,
}: {
  conversationId: string;
  merged: string | null;
  canUpdate: boolean;
  writable: boolean;
  conversation: { status: string };
  attach: "pdf" | null;
  onEnded: () => void;
  onReopened: () => void;
  onSignedCopyDone: () => void;
}) {
  return (
    <div className="bg-bg-surface border-border-default space-y-2 border-t px-4 py-2 sm:px-6">
      {merged ? (
        <MergedBanner mergedIntoId={merged} />
      ) : !canUpdate ? (
        <p className="text-ink-secondary text-sm">{FLOW_TEXT.chatThreadScreenText7}</p>
      ) : writable ? (
        <>
          {isEnded(conversation.status) ? (
            <p className="text-ink-secondary text-sm">{FLOW_TEXT.chatThreadScreenText8}</p>
          ) : null}
          <ThreadComposer
            conversationId={conversationId}
            onEnded={onEnded}
            askSignedCopy={attach === "pdf"}
            onSignedCopyDone={onSignedCopyDone}
          />
        </>
      ) : (
        <ReopenOffer
          conversationId={conversationId}
          onReopened={onReopened}
          attach={attach ?? undefined}
        />
      )}
    </div>
  );
}
