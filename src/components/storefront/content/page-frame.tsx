import { cn } from "@/lib/cn";

/** The column of every public page; its edges are the header's (`--page-w`, `--page-x`, set in `globals.css`). */
export const contentContainer = cn(
  "mx-auto w-full max-w-[var(--page-w)] px-4 sm:px-6 lg:px-[var(--page-x)]",
  // What is drawn on the column is measured in this: an 80th of what lies between its edges, 1rem in the narrowest.
  "[--u:calc((var(--page-w)-2*var(--page-x))/80)]",
);

/** "22/12/2026" from "2026-12-22": the day the text changed, written the Vietnamese way. */
function formatUpdated(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export function UpdatedLine({ date, className }: { date: string; className?: string }) {
  return (
    <p className={cn("text-ink-tertiary text-note", className)}>
      Cập nhật ngày <time dateTime={date}>{formatUpdated(date)}</time>
    </p>
  );
}
