import { cn } from "@/lib/cn";
import { PLATE_KEEP_TEXT as T } from "@/constants/plate-keep-text";
import { daysUntil, formatDate } from "@/lib/format/date";

/**
 * "Khuôn lưu đến 20/06/2027" beside a line's SKU; once the day has passed "Hết hạn lưu khuôn ..." (a
 * remake is then charged). Nothing without a day. Presentational: the caller reads the day.
 */
export function PlateKeepNote({
  keepUntil,
  now,
  className,
}: {
  /** `yyyy-MM-dd`; null or absent when there is no day to show. */
  keepUntil: string | null | undefined;
  now?: Date;
  className?: string;
}) {
  if (!keepUntil) return null;
  const expired = daysUntil(keepUntil, now) < 0;
  const day = formatDate(keepUntil);
  return (
    <p
      className={cn(
        "text-note tabular-nums",
        expired ? "text-warning-ink font-medium" : "text-ink-secondary",
        className,
      )}
    >
      {expired ? T.expired(day) : T.keptUntil(day)}
    </p>
  );
}
