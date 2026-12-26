import { cn } from "@/lib/cn";

import { DeskCover, deskColumn } from "./desk-page";

/**
 * Where a quote or an order will stand, while it is read: its cover, the pocket of its papers, the open sheet, the slip.
 * What has no papers yet, a request for a quote, has no pocket.
 */
export function DealSkeleton({ label, papers = true }: { label: string; papers?: boolean }) {
  return (
    <div data-full="" role="status" aria-label={label}>
      <DeskCover tone="moss">
        <div aria-hidden="true" className="flex min-h-[20rem] flex-col lg:min-h-[23rem]">
          <span className="bg-bg-subtle mt-12 h-14 w-full max-w-[32rem] rounded-[var(--r-sm)]" />
          <span className="bg-bg-subtle mt-4 h-5 w-64 rounded-[var(--r-sm)]" />
          <span className="bg-bg-subtle mt-auto h-13 w-52 rounded-[var(--r-sm)]" />
        </div>
      </DeskCover>
      {papers ? <div aria-hidden="true" className="bg-stock-kraft h-[8.5rem]" /> : null}
      <div
        aria-hidden="true"
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem]",
        )}
      >
        <span className="bg-bg-subtle h-72 rounded-[var(--r-sm)]" />
        <span className="bg-bg-subtle h-72 rounded-[var(--r-sm)]" />
      </div>
    </div>
  );
}
