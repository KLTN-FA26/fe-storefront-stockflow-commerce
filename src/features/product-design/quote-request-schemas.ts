import { z } from "zod";

import { formatNumber } from "@/lib/format";
import { beId } from "@/lib/validation/primitives";

import { MAX_PROJECT_QUOTE_LINES, MAX_QUOTE_CARTONS, vnToday } from "./quote-request-rules";
import { designStatusSchema } from "./schemas";

// A project's quote requests (docs 12 §4.8, §4.11; BE `DesignProjectQuoteRequestResponse`): only a
// project asks a quote (owner decision 2026-12-01; the single design's request is gone, BE PR #560).
// DTO: what the BE sends, parsed once in `api-quote-requests.ts`; the BE omits a null field, so what
// it may leave out is `.nullish()`. Fields no screen reads (customer, requester ids) are not listed.
// INPUT: what a request sends, and the dialogs' FORM schemas that turn typed text into it.

const instant = z.string().min(1);
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Ngày giao không hợp lệ.");

/** BE `QuoteRequestStatus`: OPEN until Sales quote it or close it, or the customer empties it. */
export const quoteRequestStatusSchema = z.enum(["OPEN", "CLOSED"]);

/**
 * How a closed request ended (R5-5): `QUOTED` when Sales answered it with a quote (`quoteId`,
 * `quoteNumber`), `CLOSED_BY_STAFF` when they closed it without one; none when the customer emptied
 * it. A value this build does not know reads as plainly closed.
 */
const closedOutcomeFields = {
  closedOutcome: z.string().nullish(),
  quoteId: beId().nullish(),
  quoteNumber: z.string().nullish(),
};

/**
 * One design of a project request, as the design is NOW (16 BR-11); the BE sorts the lines by design
 * id, not by input order. A line names a design waiting for review, returned or approved (BR-25).
 */
export const projectQuoteRequestLineDtoSchema = z.object({
  designId: beId(),
  designName: z.string(),
  designStatus: designStatusSchema,
  /** The customer's own SKU: only once the design is APPROVED (12 BR-15). */
  customerSku: z.string().nullish(),
  /** While the design is a draft again after a return (B40). */
  returnReason: z.string().nullish(),
  cartons: z.number().int().positive(),
});

/** `DesignProjectQuoteRequestResponse`: the project's one quote request (BR-25). */
export const projectQuoteRequestDtoSchema = z.object({
  id: beId(),
  projectId: beId(),
  projectName: z.string(),
  desiredDeliveryDate: localDate.nullish(),
  status: quoteRequestStatusSchema,
  /** Moves with every change of the request or of its lines; an edit sends it back (BE PR #560). */
  version: z.number().int().nonnegative(),
  /** "Đã duyệt x/y": Sales quote the request once every line is approved. */
  approvedCount: z.number().int().nonnegative(),
  lineCount: z.number().int().nonnegative(),
  requestedAt: instant,
  closedAt: instant.nullish(),
  ...closedOutcomeFields,
  lines: z.array(projectQuoteRequestLineDtoSchema),
});

/* ── Input ─────────────────────────────────────────────────────────────── */

const CARTONS_RANGE = `Số thùng từ 1 đến ${formatNumber(MAX_QUOTE_CARTONS)}.`;
const DATE_PAST = "Ngày giao mong muốn phải từ hôm nay trở đi.";

/** BE `@Min(1) @Max(1000000) int cartons`: a whole number of cartons, a suggestion only (14 BR-22). */
export const cartonsSchema = z
  .number({ error: "Nhập số thùng mong muốn." })
  .int("Số thùng là số nguyên.")
  .min(1, CARTONS_RANGE)
  .max(MAX_QUOTE_CARTONS, CARTONS_RANGE);

/**
 * BE `QuoteRequestRules.requireValid`: `yyyy-MM-dd`, not before today in Vietnam (today allowed).
 * "Today" is read when the value is checked, so a dialog left open past midnight checks the new day.
 */
export const desiredDeliveryDateSchema = localDate.refine((date) => date >= vnToday(), DATE_PAST);

/** One design's line, as "Thêm vào yêu cầu báo giá của dự án" on that design types it. */
export const quoteRequestInputSchema = z.object({
  cartons: cartonsSchema,
  desiredDeliveryDate: desiredDeliveryDateSchema.optional(),
});

const PICK_ONE = "Chọn ít nhất một bản.";

/**
 * The lines of a project request, each design named once, one shared date: what
 * `POST /design-projects/{id}/quote-request-lines` adds and what `.../quote-requests` keeps.
 */
export const projectQuoteRequestInputSchema = z.object({
  lines: z
    .array(z.object({ designId: beId(), cartons: cartonsSchema }))
    .min(1, PICK_ONE)
    .max(MAX_PROJECT_QUOTE_LINES, `Mỗi yêu cầu có tối đa ${MAX_PROJECT_QUOTE_LINES} bản.`)
    .refine(
      (lines) => new Set(lines.map((line) => line.designId)).size === lines.length,
      "Mỗi thiết kế chỉ chọn một lần trong yêu cầu.",
    ),
  desiredDeliveryDate: desiredDeliveryDateSchema.optional(),
});

/* ── Forms: the text a customer types, turned into the input above ─────── */

/** "120" → 120; blank, a fraction or a sign is refused in words. */
const cartonsText = z
  .string()
  .trim()
  .min(1, { error: "Nhập số thùng mong muốn.", abort: true })
  .regex(/^\d+$/, "Số thùng là số nguyên dương.")
  .transform(Number)
  .pipe(cartonsSchema);

/** A date input's value: blank is no date. */
const dateText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .pipe(desiredDeliveryDateSchema.optional());

/** "Thêm vào yêu cầu báo giá của dự án" on one design (its card, the studio). */
export const quoteRequestFormSchema = z.object({
  cartons: cartonsText,
  desiredDeliveryDate: dateText,
});

/**
 * The project dialog: one row per design offered (`chosen`, its cartons) and one date. Only the
 * chosen rows are checked and sent, in the order shown; the issue of a row is on that row.
 */
export const projectQuoteFormSchema = z
  .object({
    lines: z.array(z.object({ designId: beId(), chosen: z.boolean(), cartons: z.string() })),
    desiredDeliveryDate: z.string(),
  })
  .superRefine((value, ctx) => {
    const chosen = value.lines.filter((line) => line.chosen).length;
    if (chosen === 0) {
      ctx.addIssue({ code: "custom", path: ["lines"], message: PICK_ONE });
    } else if (chosen > MAX_PROJECT_QUOTE_LINES) {
      ctx.addIssue({
        code: "custom",
        path: ["lines"],
        message: `Mỗi yêu cầu có tối đa ${MAX_PROJECT_QUOTE_LINES} bản.`,
      });
    }
    value.lines.forEach((line, index) => {
      if (!line.chosen) return;
      const cartons = cartonsText.safeParse(line.cartons);
      if (!cartons.success) {
        ctx.addIssue({
          code: "custom",
          path: ["lines", index, "cartons"],
          message: cartons.error.issues[0]?.message ?? CARTONS_RANGE,
        });
      }
    });
    const date = dateText.safeParse(value.desiredDeliveryDate);
    if (!date.success) {
      ctx.addIssue({
        code: "custom",
        path: ["desiredDeliveryDate"],
        message: date.error.issues[0]?.message ?? DATE_PAST,
      });
    }
  })
  .transform((value) => {
    const date = value.desiredDeliveryDate.trim();
    return {
      lines: value.lines
        .filter((line) => line.chosen)
        .map((line) => ({ designId: line.designId, cartons: Number(line.cartons.trim()) })),
      ...(date ? { desiredDeliveryDate: date } : {}),
    };
  });
