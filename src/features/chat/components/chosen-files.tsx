"use client";

import { X } from "lucide-react";

import { FilePicture } from "./file-picture";
import { FileSheet } from "./file-sheet";

/** What goes with the message, to be looked at (and taken out again) before it is sent. */
export function ChosenFiles({
  files,
  onRemove,
}: {
  files: readonly File[];
  onRemove: (file: File) => void;
}) {
  if (files.length === 0) return null;
  return (
    <ul aria-label="Tệp sẽ gửi" className="flex flex-wrap gap-3 px-4 pt-4">
      {files.map((file) => (
        <li key={`${file.name}-${file.size}-${file.lastModified}`} className="relative">
          {file.type.startsWith("image/") ? (
            <FilePicture
              file={file}
              label={file.name}
              className="h-20 w-24 rounded-[var(--r-sm)]"
            />
          ) : (
            <span className="bg-bg-muted flex h-20 max-w-72 items-center rounded-[var(--r-sm)] pr-9 pl-3">
              <FileSheet name={file.name} size={file.size} />
            </span>
          )}
          <button
            type="button"
            onClick={() => onRemove(file)}
            aria-label={`Bỏ tệp ${file.name}`}
            className="group/x absolute -top-3 -right-3 flex size-11 items-center justify-center"
          >
            <span className="bg-ink-primary text-ink-inverse flex size-6 items-center justify-center rounded-full transition-transform group-hover/x:scale-110 motion-reduce:transition-none">
              <X aria-hidden="true" className="size-3.5" />
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
