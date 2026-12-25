import { cn } from "@/lib/cn";

/** How many wait, beside the word of what they wait in. Nothing for none. */
export function CountMark({
  count,
  label,
  className,
}: {
  count: number;
  /** The count in words, for those who hear it apart from the entry it stands on. */
  label: string;
  className?: string | undefined;
}) {
  if (count === 0) return null;
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        "bg-print-brick text-stock-white text-note flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 font-semibold tabular-nums",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
