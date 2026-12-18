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
/** `batchCount`: HOP-DONG-API 18/12 §10 `desiredBatchCount`, null when not said (with 2+ dates: their count). */
export type AskedDates = { date: string | null; dates: string[]; batchCount: number | null };

/**
 * BE: `desiredBatchCount` 1..20, optional; with two or more dates it must equal their count or be omitted
 * (filled). A wrong one answers 400 VALIDATION_FAILED field `desiredBatchCount`.
 */
export function readBatchCount(
  raw: unknown,
  dates: readonly string[],
): { count: number | null } | { error: { field: string; message: string; code: string } } {
  const several = dates.length >= 2;
  if (raw === undefined || raw === null) return { count: several ? dates.length : null };
  const valid = typeof raw === "number" && Number.isInteger(raw) && raw >= 1 && raw <= 20;
  if (!valid || (several && raw !== dates.length)) {
    return {
      error: {
        field: "desiredBatchCount",
        message: several ? "Số đợt phải bằng số ngày giao." : "Số đợt từ 1 đến 20.",
        code: "Range",
      },
    };
  }
  return { count: raw };
}

export const sameDates = (a: readonly string[] | undefined, b: readonly string[]) =>
  (a ?? []).length === b.length && b.every((date, index) => a?.[index] === date);
