"use client";

import { useRef } from "react";

import { useDraft } from "../outgoing";

import { ComposerTag, type ComposerDealContext } from "./composer-tag";
import { SignedCopyPrompt } from "./signed-copy-prompt";
import { WritingSheet } from "./writing-sheet";

import type { ChosenFilesState } from "./use-chosen-files";
import type { Sender } from "./use-sender";
import type { RefObject } from "react";

interface ThreadComposerProps {
  conversationId: string;
  sender: Pick<Sender, "send">;
  files: ChosenFilesState;
  picker: RefObject<HTMLInputElement | null>;
  textRef?: RefObject<HTMLTextAreaElement | null> | undefined;
  /**
   * The page that sent the customer here asked for the signed contract (`?attach=pdf`): a line over the words whose
   * button opens the file picker.
   */
  askSignedCopy?: boolean;
  onSignedCopyDone: () => void;
  dealContext: ComposerDealContext;
}

/** The sheet at the foot of a talk. What is sent leaves it at once: it goes on in the talk (`useSender`). */
export function ThreadComposer({
  conversationId,
  sender,
  files,
  picker,
  textRef,
  askSignedCopy = false,
  onSignedCopyDone,
  dealContext,
}: ThreadComposerProps) {
  const { draft, setDraft } = useDraft(conversationId);
  const own = useRef<HTMLTextAreaElement>(null);
  const words = textRef ?? own;
  return (
    <WritingSheet
      label="Nội dung tin nhắn"
      placeholder={draft.files.length > 0 ? "Thêm lời nhắn" : "Nhắn cho chúng tôi"}
      draft={draft}
      onText={(text) => setDraft({ text })}
      files={files}
      picker={picker}
      textRef={words}
      onSend={() => {
        sender.send(draft, dealContext.send, dealContext.replyTo);
        setDraft({ text: "", files: [] });
        files.clear();
        dealContext.onSent();
        // The button is off again with nothing to send: the next words go on where these were written.
        words.current?.focus();
      }}
      top={
        <>
          {askSignedCopy ? (
            <SignedCopyPrompt
              onChoose={() => picker.current?.click()}
              onDismiss={onSignedCopyDone}
            />
          ) : null}
          <ComposerTag context={dealContext} />
        </>
      }
    />
  );
}
