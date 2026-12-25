import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import css from "./chat-table.module.css";
import { talkColumn } from "./talk-column";

const Bar = ({ className }: { className: string }) => (
  <span
    className={cn(
      "bg-bg-muted block animate-pulse rounded-[var(--r-sm)] motion-reduce:animate-none",
      className,
    )}
  />
);

/** The list while it is read: rows where rows will stand. */
export function ConversationListSkeleton() {
  return (
    <div role="status" aria-label="Đang tải cuộc trò chuyện">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} aria-hidden="true" className="flex min-h-[5.5rem] items-center gap-3.5 px-6">
          <Bar className="size-14 shrink-0" />
          <span className="flex-1 space-y-2.5">
            <Bar className="h-4 w-3/5" />
            <Bar className="h-3.5 w-4/5" />
          </span>
        </div>
      ))}
    </div>
  );
}

/** The talk while it is read: its head, what was said on both sides, the sheet one writes on, the docket beside it. */
export function ThreadSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải cuộc trò chuyện"
      className={css.talk}
      data-docket="open"
    >
      <div
        aria-hidden="true"
        className="bg-bg-surface flex min-h-0 min-w-0 flex-col lg:rounded-t-[var(--r-md)]"
      >
        <div className="border-border-default border-b">
          <div className={cn(talkColumn, "space-y-2.5 py-5")}>
            <Bar className="h-6 w-2/5" />
            <Bar className="h-4 w-1/4" />
          </div>
        </div>
        <div
          className={cn(
            talkColumn,
            "flex min-h-0 flex-1 flex-col justify-end gap-5 overflow-hidden pb-6",
          )}
        >
          <Bar className="h-14 w-1/2 self-end" />
          <Bar className="h-52 w-[min(100%,40rem)] shrink-0" />
          <Bar className="h-20 w-3/5 shrink-0" />
        </div>
        <div className={cn(talkColumn, "pb-5")}>
          <Bar className="h-15 w-full" />
        </div>
      </div>
      <div
        {...onTone("moss")}
        aria-hidden="true"
        className={cn(css.inks, "bg-bg-surface text-ink-primary max-xl:hidden")}
      >
        <DocketBars />
      </div>
    </div>
  );
}

export function MessagesSkeleton() {
  return (
    <div role="status" aria-label="Đang tải tin nhắn" className="flex flex-col gap-5">
      <Bar className="h-14 w-3/5" />
      <Bar className="h-12 w-2/5 self-end" />
      <Bar className="h-52 w-[min(100%,40rem)]" />
    </div>
  );
}

/** Goods, where the order stands, its papers. */
function DocketBars() {
  return (
    <span className="big:gap-5 big:pt-5 flex flex-col gap-4 px-6 pt-4">
      <Bar className="big:h-48 h-36" />
      <span className="space-y-3">
        <Bar className="h-4 w-1/2" />
        <Bar className="h-6 w-2/3" />
      </span>
      <span className="space-y-7 pt-3">
        {[0, 1, 2, 3].map((row) => (
          <Bar key={row} className="h-4 w-3/5" />
        ))}
      </span>
    </span>
  );
}

/** The docket while the deals of the talk are read. */
export function DocketSkeleton() {
  return (
    <div role="status" aria-label="Đang tải hồ sơ đơn">
      <DocketBars />
    </div>
  );
}

/** Where a name will stand, while the goods it comes from are read. */
export function NameSkeleton() {
  return (
    <span
      aria-hidden="true"
      className="bg-bg-muted inline-block h-[0.8em] w-36 max-w-full animate-pulse rounded-[var(--r-sm)] motion-reduce:animate-none"
    />
  );
}
