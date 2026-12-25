import { daysUntil, formatDate, formatDayMonth, formatTime, vnDayOf } from "@/lib/format/date";

/*
 * Days and hours as one says them of a talk. Every other list of the site writes the whole date; beside a conversation
 * "Hôm qua" is read faster, and the full date still stands on the line that opens its day.
 */

const WEEKDAY = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  timeZone: "Asia/Ho_Chi_Minh",
});

const nameOfDay = (iso: string, now: Date): string | null => {
  const days = daysUntil(iso, now);
  if (days === 0) return "Hôm nay";
  return days === -1 ? "Hôm qua" : null;
};

/** Beside a conversation in the list: the hour today, then the day, then the date. */
export function rowTime(iso: string, now: Date = new Date()): string {
  const days = daysUntil(iso, now);
  if (days === 0) return formatTime(iso);
  return nameOfDay(iso, now) ?? (days > -7 ? WEEKDAY.format(new Date(iso)) : dayMonth(iso, now));
}

/** "12/10", with its year once that is not the present one. */
export function dayMonth(iso: string, now: Date = new Date()): string {
  const sameYear = vnDayOf(new Date(iso)).slice(0, 4) === vnDayOf(now).slice(0, 4);
  return sameYear ? formatDayMonth(new Date(iso)) : formatDate(iso);
}

/** The line that opens a day of the talk: "Hôm nay", "Thứ Hai, 21/12". */
export function dayLine(iso: string, now: Date = new Date()): string {
  return nameOfDay(iso, now) ?? `${WEEKDAY.format(new Date(iso))}, ${dayMonth(iso, now)}`;
}

/** Whether two moments fall on the same day in Vietnam. */
export const sameDay = (a: string, b: string) => vnDayOf(new Date(a)) === vnDayOf(new Date(b));

/** When something is to be expected: the hour with its day, "08:00 hôm nay", "08:00 Thứ Hai, 28/12". */
export function expectedAt(iso: string, now: Date = new Date()): string {
  const days = daysUntil(iso, now);
  const day = days === 0 ? "hôm nay" : days === 1 ? "ngày mai" : dayLine(iso, now);
  return `${formatTime(iso)} ${day}`;
}
