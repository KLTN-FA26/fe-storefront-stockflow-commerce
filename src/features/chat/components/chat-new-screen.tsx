"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { STORE_ROUTES } from "@/constants";
import { onTone } from "@/constants/tones";

import { cn } from "@/lib/cn";

import { Button } from "@/components/ui/button";

import { ThreadSkeleton } from "./chat-skeletons";
import css from "./chat-table.module.css";
import { DropZone } from "./drop-zone";
import { OpeningHead } from "./opening-head";
import { OpeningPrompts } from "./opening-prompts";
import { OpeningShelf } from "./opening-shelf";
import { useChatEntry } from "./use-chat-entry";
import { WritingSheet } from "./writing-sheet";

import type { ChatProjectEntry } from "./project-entry-row";
import type { ChatNewScreenProps } from "./use-chat-entry";

export { chatContextOf } from "./use-chat-entry";

/** Why nothing was opened, or what is missing for it, in the middle of the page where one was about to write. */
function Trouble({ state }: { state: ReturnType<typeof useChatEntry> }) {
  const { refusal, brokenLink, canCreate } = state;
  return (
    <>
      {brokenLink ? (
        <p role="status" className="text-support mt-6">
          Liên kết thiếu thông tin, cuộc trò chuyện này sẽ không gắn với chứng từ nào.
        </p>
      ) : null}
      {refusal ? (
        <div role="alert" className="mt-6">
          <p className="text-support font-semibold">Chưa mở được cuộc trò chuyện</p>
          <p className="text-support text-ink-secondary">{refusal.text}</p>
          {refusal.contextMissing ? (
            <Button asChild variant="outline" className="mt-3">
              <Link href={STORE_ROUTES.chat.new}>Nhắn không kèm chứng từ</Link>
            </Button>
          ) : null}
        </div>
      ) : null}
      {canCreate ? null : (
        <p role="status" className="text-support mt-6">
          Tài khoản này chưa được mở cuộc trò chuyện. Quý khách nhờ người quản lý tài khoản cấp
          quyền chat.
        </p>
      )}
    </>
  );
}

/**
 * A talk not begun yet, on the bare table: what it is about, the sheet to write on, and things to begin with. `alone`:
 * there is no conversation at all, so no list lies beside it.
 */
export function ChatNewScreen({
  projects = [],
  alone = false,
  ...entry
}: ChatNewScreenProps & { projects?: readonly ChatProjectEntry[]; alone?: boolean }) {
  const state = useChatEntry(entry);
  const { canCreate, context, attachIntent, autoOpen, draft, setDraft, files, opening } = state;
  const words = useRef<HTMLTextAreaElement>(null);
  const goOn = state.begun && canCreate;
  useEffect(() => {
    if (goOn) words.current?.focus();
  }, [goOn]);
  const beginWith = (text: string) => {
    setDraft({ text });
    words.current?.focus();
  };

  if (autoOpen) {
    return (
      <>
        <p role="status" className="sr-only">
          {attachIntent
            ? "Đang mở cuộc trò chuyện về hợp đồng để Quý khách gửi bản đã ký"
            : "Đang mở cuộc trò chuyện"}
        </p>
        <ThreadSkeleton />
      </>
    );
  }

  return (
    <DropZone
      onFiles={canCreate ? files.add : undefined}
      {...onTone("moss")}
      data-alone={alone ? "" : undefined}
      aria-labelledby="chat-new-title"
      className={cn(css.inks, "bg-bg-surface text-ink-primary min-h-0 flex-1 overflow-y-auto")}
    >
      <div className="big:max-w-[74rem] mx-auto flex min-h-full w-full max-w-[64rem] flex-col justify-center px-5 py-8 sm:px-8">
        <Link
          href={STORE_ROUTES.chat.list}
          className="text-support mb-4 -ml-1.5 flex min-h-11 items-center gap-1 self-start lg:hidden"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
          Tất cả cuộc trò chuyện
        </Link>
        <OpeningHead context={context} projects={projects} />
        <Trouble state={state} />
        {canCreate ? (
          <div
            data-sheet=""
            className="text-ink-primary mt-8 rounded-[var(--r-md)] shadow-[var(--sh-md)]"
          >
            <WritingSheet
              label="Nội dung tin nhắn"
              placeholder={
                context
                  ? "Nhắn cho chúng tôi"
                  : "Ví dụ: 3.000 ly giấy in logo một màu, cần trước Tết"
              }
              draft={draft}
              onText={(text) => setDraft({ text })}
              files={files}
              onSend={state.send}
              sending={opening}
              emptyLabel="Mở cuộc trò chuyện"
              textRef={words}
            />
          </div>
        ) : null}
        {!canCreate ? null : context ? (
          <OpeningPrompts kind={context.contextKind} onPrompt={beginWith} />
        ) : (
          <OpeningShelf
            projects={projects}
            onGoods={(name) =>
              beginWith(`Tôi muốn in ${name[0]?.toLowerCase()}${name.slice(1)}, số lượng `)
            }
          />
        )}
      </div>
    </DropZone>
  );
}
