import { DESIRED_DATES_LABELS } from "@/constants/desired-delivery-dates";

import { formatDate } from "@/lib/format/date";

/**
 * The delivery date(s) a quote request asked (kế hoạch 2 §C), as the request page and its chat card
 * show them: "Giao 3 đợt: 10/12/2026, 20/12/2026, 05/01/2027" when several were suggested, else the
 * one date, else `none`. The BE leaves `desiredDeliveryDates` out when none were suggested.
 */
export function desiredDeliveryText(
  single: string | null | undefined,
  dates: readonly string[] | null | undefined,
  none: string,
): string {
  if (dates && dates.length > 1) {
    return DESIRED_DATES_LABELS.batches(dates.length, dates.map(formatDate).join(", "));
  }
  const day = dates?.[0] ?? single;
  return day ? formatDate(day) : none;
}
