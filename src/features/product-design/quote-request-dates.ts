import { z } from "zod";

import {
  DESIRED_DATES_LABELS as D,
  MAX_DESIRED_BATCH_COUNT,
  MAX_DESIRED_DELIVERY_DATES,
  MIN_DESIRED_DELIVERY_DATES,
} from "@/constants/desired-delivery-dates";

import { sortedDates, type DesiredDatesFormValues } from "./quote-request-date-values";
import { DATE_PAST, desiredDeliveryDateSchema } from "./quote-request-response-schemas";

// The delivery dates of a quote request form (kế hoạch 2 §C): one optional date, or — with "Tôi muốn
// giao nhiều đợt" — a list of 2 to 20, none before today in Vietnam, none twice. What is sent is the
// list sorted, its first date as `desiredDeliveryDate` too (the BE keeps that field for batch 1).
// Only a hint to Sales: the BE checks every rule again (400 with `field`).

/** BE `desiredDeliveryDates`: 0..20 dates, each not before today; the BE refuses a duplicate. */
export const desiredDeliveryDatesSchema = z
  .array(desiredDeliveryDateSchema)
  .max(MAX_DESIRED_DELIVERY_DATES, D.tooMany)
  .refine((dates) => new Set(dates).size === dates.length, D.duplicate);

/** The date fields of a form, as typed: blank is no date; the switch starts off. */
export const desiredDatesFormFields = {
  desiredDeliveryDate: z.string(),
  multipleDates: z.boolean().default(false),
  deliveryDates: z.array(z.string()).default([]),
  desiredBatchCount: z.string().default(""),
};

/** HOP-DONG-API 18/12 §10: `desiredBatchCount`, 1..20, optional. */
export const desiredBatchCountSchema = z.number().int().min(1).max(MAX_DESIRED_BATCH_COUNT);

/** "3" → 3; blank → undefined; anything else → null (refused). */
function batchCountOf(text: string): number | undefined | null {
  const value = text.trim();
  if (value === "") return undefined;
  if (!/^\d+$/.test(value)) return null;
  const parsed = desiredBatchCountSchema.safeParse(Number(value));
  return parsed.success ? parsed.data : null;
}

/** The issues of the date fields, each under its own field (`deliveryDates.<i>` for a row). */
export function checkDesiredDates(value: DesiredDatesFormValues, ctx: z.RefinementCtx): void {
  if (!value.multipleDates && batchCountOf(value.desiredBatchCount ?? "") === null) {
    ctx.addIssue({ code: "custom", path: ["desiredBatchCount"], message: D.batchCountRange });
  }
  if (!value.multipleDates) {
    const date = value.desiredDeliveryDate.trim();
    if (date && !desiredDeliveryDateSchema.safeParse(date).success) {
      ctx.addIssue({ code: "custom", path: ["desiredDeliveryDate"], message: DATE_PAST });
    }
    return;
  }
  const dates = value.deliveryDates.map((date) => date.trim());
  if (dates.length < MIN_DESIRED_DELIVERY_DATES) {
    ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: D.tooFew });
  }
  if (dates.length > MAX_DESIRED_DELIVERY_DATES) {
    ctx.addIssue({ code: "custom", path: ["deliveryDates"], message: D.tooMany });
  }
  dates.forEach((date, index) => {
    const message = !date
      ? D.missing
      : !desiredDeliveryDateSchema.safeParse(date).success
        ? DATE_PAST
        : dates.indexOf(date) < index
          ? D.duplicate
          : null;
    if (message) ctx.addIssue({ code: "custom", path: ["deliveryDates", index], message });
  });
}

/**
 * What a request sends for the dates checked above: nothing, one date, or the sorted list; with one date or
 * none, the batch count typed. With several dates the count is left out: the BE takes their count.
 */
export function desiredDatesOf(value: DesiredDatesFormValues): {
  desiredDeliveryDate?: string;
  desiredDeliveryDates?: string[];
  desiredBatchCount?: number;
} {
  if (value.multipleDates) {
    const dates = sortedDates(value.deliveryDates.map((date) => date.trim()));
    const [first] = dates;
    return first ? { desiredDeliveryDate: first, desiredDeliveryDates: dates } : {};
  }
  const date = value.desiredDeliveryDate.trim();
  const count = batchCountOf(value.desiredBatchCount ?? "");
  return {
    ...(date ? { desiredDeliveryDate: date } : {}),
    ...(count != null ? { desiredBatchCount: count } : {}),
  };
}
