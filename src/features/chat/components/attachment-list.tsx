"use client";

import { getAttachmentLink } from "../api";

import { FileSheet } from "./file-sheet";
import { useOpenLink } from "./use-open-link";

import type { ChatAttachment } from "../types";

export const isPicture = (file: Pick<ChatAttachment, "contentType">) =>
  Boolean(file.contentType?.startsWith("image/"));

/** Files of a message, each as a named sheet that opens through a 10-minute link (C7). */
export function AttachmentList({
  conversationId,
  attachments,
}: {
  conversationId: string;
  attachments: readonly ChatAttachment[];
}) {
  const download = useOpenLink();
  if (attachments.length === 0) return null;
  return (
    <div>
      <ul className="space-y-1.5">
        {attachments.map((file) => {
          const name = file.fileName ?? "Tệp đính kèm";
          return (
            <li key={file.id}>
              <button
                type="button"
                onClick={() =>
                  download.open(file.id, () => getAttachmentLink(conversationId, file.id))
                }
                disabled={download.busy === file.id}
                aria-label={`Mở ${name}`}
                className="flex min-h-11 max-w-full items-center rounded-[var(--r-sm)] py-1 pr-2 text-left transition-opacity hover:opacity-85 disabled:opacity-60"
              >
                <FileSheet name={name} size={file.sizeBytes} />
              </button>
            </li>
          );
        })}
      </ul>
      {download.error ? (
        <p role="alert" className="text-note mt-1">
          {download.error}
        </p>
      ) : null}
      {download.fallback ? (
        <a
          href={download.fallback}
          target="_blank"
          rel="noopener noreferrer"
          className="text-note mt-1 inline-block font-semibold underline underline-offset-4"
        >
          Mở tệp
        </a>
      ) : null}
    </div>
  );
}
