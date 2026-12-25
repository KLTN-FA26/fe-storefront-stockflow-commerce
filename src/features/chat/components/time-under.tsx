import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/format/date";

/** The hour under what somebody said, once for all they said in one go, and what became of the customer's last word. */
export function TimeUnder({
  at,
  mine,
  extra,
}: {
  at: string;
  mine: boolean;
  extra?: string | null | undefined;
}) {
  return (
    <p
      className={cn(
        "text-note text-ink-secondary mt-1 tabular-nums",
        mine ? "text-right" : "text-left",
      )}
    >
      <time dateTime={at}>{formatTime(at)}</time>
      {extra ? `, ${extra}` : null}
    </p>
  );
}
