import { NOTIFICATION_CATEGORIES, NOTIFICATION_LABELS } from "@/constants/notifications";

import { cn } from "@/lib/cn";
import {
  daysUntil,
  formatDate,
  formatDateTime,
  formatDayMonth,
  formatTime,
  vnDayOf,
} from "@/lib/format/date";

import type { NotificationItem } from "../types";

/** "08:14" today, "Hôm qua", then the day, with its year once that is not the present one. */
function timeOf(iso: string, now: Date = new Date()): string {
  const days = daysUntil(iso, now);
  if (days === 0) return formatTime(iso);
  if (days === -1) return "Hôm qua";
  const at = new Date(iso);
  return vnDayOf(at).slice(0, 4) === vnDayOf(now).slice(0, 4)
    ? formatDayMonth(at)
    : formatDate(iso);
}

const CODE = /([A-Z]{2,}(?:-[A-Z0-9]+)+)/;

/** A title whose numbers of papers stay whole: "SO-20260910-900001" is never cut at one of its hyphens. */
const Title = ({ children }: { children: string }) =>
  children.split(CODE).map((part, index) =>
    index % 2 === 1 ? (
      <span key={index} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );

/**
 * A quote or a contract sent to be answered is all in its title; the body says it once more. One that warns (a quote
 * about to end) has the day in its body, so it keeps it.
 */
const TITLE_SAYS_ALL: ReadonlySet<string> = new Set([
  NOTIFICATION_CATEGORIES.quote,
  NOTIFICATION_CATEGORIES.salesContract,
]);
const bodyOf = ({ body, category, severity }: NotificationItem) =>
  severity === "INFO" && TITLE_SAYS_ALL.has(category) ? null : body;

export function NotificationItems({
  items,
  onSelect,
}: {
  items: NotificationItem[];
  onSelect: (item: NotificationItem) => void;
}) {
  return (
    <ul aria-label={NOTIFICATION_LABELS.title} className="divide-border-default divide-y">
      {items.map((item) => {
        const body = bodyOf(item);
        return (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="hover:bg-bg-muted text-note relative w-full cursor-pointer py-3.5 pr-5 pl-9 text-left transition-colors focus-visible:-outline-offset-2"
            >
              {item.read ? null : (
                <span
                  aria-hidden="true"
                  className="bg-print-brick absolute top-[1.375rem] left-4 size-2 rounded-full"
                />
              )}
              <span
                className={cn("block text-pretty", item.read ? "font-medium" : "font-semibold")}
              >
                {item.read ? null : <span className="sr-only">Chưa đọc. </span>}
                <Title>{item.title}</Title>
              </span>
              {body ? (
                <span className="text-ink-secondary mt-0.5 block text-pretty">
                  <Title>{body}</Title>
                </span>
              ) : null}
              <span className="text-ink-secondary mt-1 flex flex-wrap gap-x-2 tabular-nums">
                {/* SF-UX-14: how much a notice matters is said only where the title might be read past. */}
                {item.severity === "CRITICAL" ? (
                  <span className="text-danger-ink font-semibold">
                    {NOTIFICATION_LABELS.critical}
                  </span>
                ) : null}
                <time dateTime={item.createdAt} title={formatDateTime(item.createdAt)}>
                  {timeOf(item.createdAt)}
                </time>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
