import { lastReturnDay } from "@/lib/domain/return-window";
import { formatDayMonth, vnDayOf } from "@/lib/format/date";

/** A calendar day, `YYYY-MM-DD`. */
export type Day = string;

const DAY = 86_400_000;
const WEEKDAYS = ["Chủ nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"];
const instant = (day: Day) => Date.parse(`${day}T00:00:00Z`);

/** The day it is in Vietnam, wherever the visitor sits. */
export const today = (): Day => vnDayOf(new Date());

export const shift = (day: Day, by: number): Day =>
  new Date(instant(day) + by * DAY).toISOString().slice(0, 10);

/** "31/12", the `count`-th day after goods came: counted by the rule the account counts returns by. */
export const dayAfter = (came: Day, count: number): string =>
  formatDayMonth(lastReturnDay(`${came}T00:00:00+07:00`, count));

/** The same day with its name: "thứ Năm, 31/12". */
export const namedDayAfter = (came: Day, count: number): string =>
  `${WEEKDAYS[new Date(instant(shift(came, count))).getUTCDay()]}, ${dayAfter(came, count)}`;

/** "24/12/2026" as somebody types it, with whatever stands between the numbers; null when there is no such day. */
export function readDay(text: string): Day | null {
  const [, day, month, year] = /^\s*(\d{1,2})\D?(\d{1,2})\D?(\d{4})\s*$/.exec(text) ?? [];
  if (!day || !month || !year) return null;
  const read = `${year}-${month.padStart(2, "0")}-${day.padStart(2, "0")}`;
  return Number.isNaN(instant(read)) || shift(read, 0) !== read ? null : read;
}

/** Nobody asks about a delivery further than a year off, before or after. */
export const isNear = (day: Day, now: Day): boolean =>
  Math.abs(instant(day) - instant(now)) <= 366 * DAY;
