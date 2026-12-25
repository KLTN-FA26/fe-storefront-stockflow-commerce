import { FileText } from "lucide-react";

import { formatFileSize } from "@/lib/format/number";

/** A file that is no picture, as a small sheet with its name on it. */
export function FileSheet({ name, size }: { name: string; size?: number | null | undefined }) {
  return (
    <span className="flex min-w-0 items-center gap-3">
      <span
        data-sheet=""
        className="bg-bg-surface text-ink-secondary flex h-12 w-10 shrink-0 items-center justify-center rounded-[var(--r-sm)] shadow-[var(--sh-md)]"
      >
        <FileText aria-hidden="true" className="size-5" />
      </span>
      <span className="min-w-0">
        <span className="text-note block truncate font-semibold">{name}</span>
        {size ? (
          <span className="text-note block tabular-nums opacity-75">{formatFileSize(size)}</span>
        ) : null}
      </span>
    </span>
  );
}
