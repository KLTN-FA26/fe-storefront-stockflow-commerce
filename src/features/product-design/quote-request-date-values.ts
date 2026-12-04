// The values of a quote request form's dates (kế hoạch 2 §C), apart from their zod checks in
// `quote-request-dates.ts` so `quote-request-rules.ts` can read them without an import cycle.

export type DesiredDatesFormValues = {
  desiredDeliveryDate: string;
  multipleDates: boolean;
  deliveryDates: string[];
};

/** Ascending, blanks last: the order the dates are shown and sent in. */
export const sortedDates = (dates: readonly string[]): string[] =>
  [...dates].sort((a, b) => (a === "" ? 1 : b === "" ? -1 : a.localeCompare(b)));

/** The date fields of a form opened on a request: its list when it suggested several dates. */
export function desiredDatesFormOf(
  date: string | null | undefined,
  dates: readonly string[] | null | undefined,
): DesiredDatesFormValues {
  const several = !!dates && dates.length > 1;
  return {
    desiredDeliveryDate: date ?? dates?.[0] ?? "",
    multipleDates: several,
    deliveryDates: several ? [...dates] : [],
  };
}
