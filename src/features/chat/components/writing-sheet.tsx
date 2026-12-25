"use client";

import { Paperclip } from "lucide-react";
import { useId, useRef } from "react";

import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { CHAT_FILE_ACCEPT, CHAT_TEXT_MAX } from "../schemas";

import css from "./chat-table.module.css";
import { ChosenFiles } from "./chosen-files";

import type { Draft } from "../outgoing";
import type { ChosenFilesState } from "./use-chosen-files";
import type { ReactNode, RefObject } from "react";

interface WritingSheetProps {
  label: string;
  placeholder: string;
  draft: Draft;
  onText: (text: string) => void;
  files: ChosenFilesState;
  onSend: () => void;
  sending?: boolean;
  /** Where a conversation may be opened without a word: what the button does while nothing is written. */
  emptyLabel?: string;
  /** What the message is sent with, over the words. */
  top?: ReactNode;
  /** The file picker, for a prompt elsewhere on the page that asks for a file. */
  picker?: RefObject<HTMLInputElement | null>;
  textRef?: RefObject<HTMLTextAreaElement | null>;
  className?: string;
}

const KEYS = "Enter để gửi, Shift + Enter để xuống dòng";

/**
 * The sheet one writes on, one row that grows with the words up to six lines; files picked, dropped or pasted, seen before they go.
 * Enter sends, Shift and Enter begins a line.
 */
export function WritingSheet({
  label,
  placeholder,
  draft,
  onText,
  files,
  onSend,
  sending = false,
  emptyLabel,
  top,
  picker,
  textRef,
  className,
}: WritingSheetProps) {
  const own = useRef<HTMLInputElement>(null);
  const input = picker ?? own;
  const id = useId();
  const something = draft.text.trim().length > 0 || draft.files.length > 0;
  const send = () => {
    if (!sending && (something || emptyLabel)) onSend();
  };
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
      onPaste={(event) => {
        if (event.clipboardData.files.length === 0) return;
        event.preventDefault();
        files.add(event.clipboardData.files);
      }}
      className={cn(css.writing, "rounded-[var(--r-md)] border", className)}
    >
      {top}
      <ChosenFiles files={draft.files} onRemove={files.remove} />
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="flex items-end gap-1 p-2">
        <input
          ref={input}
          type="file"
          multiple
          accept={CHAT_FILE_ACCEPT}
          className="sr-only"
          tabIndex={-1}
          aria-label="Chọn ảnh hoặc tệp PDF"
          onChange={(event) => {
            files.add(event.target.files ?? []);
            event.target.value = "";
          }}
        />
        <button
          type="button"
          aria-label="Đính kèm ảnh hoặc tệp PDF"
          title="Đính kèm ảnh hoặc tệp PDF"
          onClick={() => input.current?.click()}
          className="text-ink-secondary hover:text-ink-primary hover:bg-bg-muted flex size-11 shrink-0 items-center justify-center rounded-[var(--r-sm)] transition-colors"
        >
          <Paperclip aria-hidden="true" className="size-5" />
        </button>
        <textarea
          id={id}
          ref={textRef}
          rows={1}
          value={draft.text}
          maxLength={CHAT_TEXT_MAX}
          placeholder={placeholder}
          title={KEYS}
          aria-describedby={files.problem ? `${id}-problem` : `${id}-keys`}
          onChange={(event) => onText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
            event.preventDefault();
            send();
          }}
          className={cn(
            css.words,
            "text-support text-ink-primary placeholder:text-ink-secondary block min-w-0 flex-1 resize-none bg-transparent px-2 outline-none",
          )}
        />
        <p id={`${id}-keys`} className="sr-only">
          {KEYS}
        </p>
        <Button
          type="submit"
          aria-label={something || !emptyLabel ? "Gửi tin nhắn" : undefined}
          variant={something ? "default" : emptyLabel ? "outline" : "ghost"}
          disabled={sending || !(something || emptyLabel)}
          className="shrink-0"
        >
          {sending ? "Đang gửi" : something || !emptyLabel ? "Gửi" : emptyLabel}
        </Button>
      </div>
      {files.problem ? (
        <p id={`${id}-problem`} role="alert" className="text-note text-danger-ink px-4 pb-3">
          {files.problem}
        </p>
      ) : null}
    </form>
  );
}
