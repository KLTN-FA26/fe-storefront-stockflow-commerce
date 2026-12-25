import { conversationStatusOf } from "../labels";
import { isEnded } from "../selectors";

import { FootNote } from "./foot-note";
import { MergedBanner } from "./merged-banner";
import { ThreadComposer } from "./thread-composer";
import { ReopenOffer } from "./thread-footer";
import { talkColumn } from "./talk-column";

import type { ComponentProps } from "react";

interface ThreadComposeAreaProps extends Omit<
  ComponentProps<typeof ThreadComposer>,
  "askSignedCopy"
> {
  merged: string | null;
  canUpdate: boolean;
  writable: boolean;
  conversation: { status: string };
  attach: "pdf" | null;
  onReopened: () => void;
}

/** The foot of a talk: the sheet to write on, or why nothing can be written here and where to go on. */
export function ThreadComposeArea({
  merged,
  canUpdate,
  writable,
  conversation,
  attach,
  onReopened,
  ...composer
}: ThreadComposeAreaProps) {
  return (
    <div className={`${talkColumn} pb-5`}>
      {merged ? (
        <MergedBanner mergedIntoId={merged} />
      ) : !canUpdate ? (
        <FootNote
          said="Tài khoản này chỉ xem được cuộc trò chuyện, không gửi được tin nhắn."
          more={isEnded(conversation.status) ? conversationStatusOf(conversation).label : undefined}
        />
      ) : writable ? (
        <>
          {isEnded(conversation.status) ? (
            <p className="text-note text-ink-secondary pb-2">
              Cuộc trò chuyện đã giải quyết. Nhắn thêm một tin là mở lại.
            </p>
          ) : null}
          <ThreadComposer {...composer} askSignedCopy={attach === "pdf"} />
        </>
      ) : (
        <ReopenOffer
          conversationId={composer.conversationId}
          unanswered={conversation.status === "AUTO_CLOSED"}
          onReopened={onReopened}
          attach={attach ?? undefined}
        />
      )}
    </div>
  );
}
