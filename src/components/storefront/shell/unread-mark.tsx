import { cn } from "@/lib/cn";

/**
 * How many are unread, for the eye only: the entry's own label says the number. White on red whatever colour the header
 * has. It sits on the shoulder of the entry's sign (a `relative` box round the icon).
 */
export function UnreadMark({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-print-brick text-stock-white text-note flex h-5 min-w-5 items-center justify-center rounded-full px-1 leading-none font-semibold tabular-nums",
        "ring-bg-surface absolute -top-2.5 left-[calc(100%-0.875rem)] ring-2",
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
