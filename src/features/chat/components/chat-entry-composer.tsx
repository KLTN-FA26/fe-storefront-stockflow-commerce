import { SendHorizontal } from "lucide-react";

import { FLOW_TEXT } from "@/constants/chat-chat-entry-composer-text";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

import { CHAT_TEXT_MAX } from "../schemas";

import type { useChatEntry } from "./use-chat-entry";

export function ChatEntryComposer({ state }: { state: ReturnType<typeof useChatEntry> }) {
  const { open, formState, register, submit } = state;
  const textError = formState.errors.text?.message;
  return (
    <form
      onSubmit={submit}
      noValidate
      className="bg-bg-surface border-border-default border-t px-4 py-3 sm:px-6"
    >
      <Label htmlFor="chat-first-message" className="sr-only">
        {FLOW_TEXT.chatEntryComposerText1}
      </Label>
      <div className="border-border-default focus-within:border-accent flex items-end gap-2 rounded-[var(--r-lg)] border p-1.5 pl-3 transition-colors">
        <Textarea
          id="chat-first-message"
          rows={1}
          maxLength={CHAT_TEXT_MAX}
          placeholder={FLOW_TEXT.chatEntryComposerText2}
          aria-invalid={textError ? true : undefined}
          aria-describedby={textError ? "chat-first-message-error" : undefined}
          className="max-h-40 min-h-11 flex-1 resize-none border-0 bg-transparent px-0 py-2.5 shadow-none focus-visible:ring-0"
          onKeyDown={(event) => {
            // Enter sends, Shift+Enter makes a new line, as in any chat.
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void submit();
            }
          }}
          {...register("text")}
        />
        <Button
          type="submit"
          disabled={open.isPending}
          className="min-h-11 shrink-0 rounded-[var(--r-md)] px-4"
        >
          <SendHorizontal aria-hidden className="size-4" />
          {open.isPending ? FLOW_TEXT.chatEntryComposerText3 : FLOW_TEXT.chatEntryComposerText4}
        </Button>
      </div>
      {textError ? (
        <p id="chat-first-message-error" role="alert" className="text-danger mt-1.5 text-sm">
          {textError}
        </p>
      ) : null}
      <p className="text-ink-tertiary mt-1.5 text-xs">{FLOW_TEXT.chatEntryComposerText5}</p>
    </form>
  );
}
