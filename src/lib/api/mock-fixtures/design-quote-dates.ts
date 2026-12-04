import type { FieldError } from "./design-rows";

/**
 * `desiredDeliveryDates` of a quote request body, the BE's way (kế hoạch 2 §C, mock only): 0 to 20
 * `LocalDate`s, none before today in Vietnam, none twice; the BE sorts them. A list that is not
 * dates is a 400 `MALFORMED_REQUEST`; a rule broken is a field error on the list or on a date.
 */
export const MAX_DESIRED_DATES = 20;
const PAST = "Ngày giao mong muốn phải từ hôm nay trở đi.";
const TWICE = "Ngày giao mong muốn không được trùng nhau.";
const TOO_MANY = "Tối đa 20 ngày giao mong muốn.";

export function readDesiredDates(
  value: unknown,
  today: string,
  isLocalDate: (value: string) => boolean,
): { dates: string[] } | { errors: FieldError[] } | "malformed" {
  if (value === undefined || value === null) return { dates: [] };
  if (!Array.isArray(value)) return "malformed";
  const dates: string[] = [];
  for (const date of value) {
    if (typeof date !== "string" || !isLocalDate(date)) return "malformed";
    dates.push(date);
  }
  if (dates.length > MAX_DESIRED_DATES)
    return { errors: [{ field: "desiredDeliveryDates", message: TOO_MANY, code: "Size" }] };
  const errors: FieldError[] = dates.flatMap((date, index) => {
    const field = `desiredDeliveryDates[${index}]`;
    if (date < today) return [{ field, message: PAST, code: "FutureOrPresent" }];
    if (dates.indexOf(date) < index) return [{ field, message: TWICE, code: "Duplicate" }];
    return [];
  });
  return errors.length ? { errors } : { dates: [...dates].sort() };
}

/** The dates a request holds: one, or the list (left out of a response when none was suggested). */
export type AskedDates = { date: string | null; dates: string[] };

export const sameDates = (a: readonly string[] | undefined, b: readonly string[]) =>
  (a ?? []).length === b.length && b.every((date, index) => a?.[index] === date);
