"use client";

import { cn } from "@/lib/cn";

import { quotedLineOfMessage } from "../deal-selectors";

import { printSheet } from "./attachment-image";
import { Bubble, SpeechLine } from "./bubble";
import { FilePicture } from "./file-picture";
import { FileSheet } from "./file-sheet";
import { TimeUnder } from "./time-under";
import { QuotedWords } from "./reply-quote";

import type { Outgoing } from "../outgoing";

/** A message on its way, where it will stand; one that did not get through says why and may be sent again. */
export function OutgoingItem({
  item,
  last,
  onRetry,
  onDrop,
}: {
  item: Outgoing;
  last: boolean;
  onRetry: () => void;
  onDrop: () => void;
}) {
  const { file, text, replyTo, status } = item;
  const picture = file?.type.startsWith("image/") ?? false;
  const failed = status === "failed";
  return (
    <div>
      <SpeechLine mine>
        {file && picture ? (
          <span data-sheet="" className={cn(printSheet, status !== "sent" && "opacity-65")}>
            <FilePicture file={file} label={file.name} whole className="h-72 w-80 max-w-full" />
          </span>
        ) : null}
        {text || replyTo || (file && !picture) ? (
          <Bubble mine last={last} faded={status !== "sent"}>
            {replyTo ? <QuotedWords {...quotedLineOfMessage(replyTo)} /> : null}
            {text ? <span className="block">{text}</span> : null}
            {file && !picture ? (
              <span className={cn("block", text && "mt-2")}>
                <FileSheet name={file.name} size={file.size} />
              </span>
            ) : null}
          </Bubble>
        ) : null}
      </SpeechLine>
      {failed ? (
        <p role="alert" className="text-note mt-1 flex flex-wrap items-center justify-end gap-x-4">
          <span className="text-danger-ink">{item.reason}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 font-semibold underline underline-offset-4"
          >
            Gửi lại
          </button>
          <button
            type="button"
            onClick={onDrop}
            className="text-ink-secondary min-h-11 underline underline-offset-4"
          >
            Bỏ tin này
          </button>
        </p>
      ) : last ? (
        <TimeUnder at={item.at} mine extra={status === "sent" ? "đã gửi" : "đang gửi"} />
      ) : null}
    </div>
  );
}
