/**
 * Thẻ "Giao thiếu N thùng" như khách thấy (P7 — hợp đồng API P7 §C; kltn-docs 17 §4.16, §5.8; 16 §4.6 bước 22a). Dùng
 * chung cho trang đơn (`features/order`) và thẻ chat (`features/chat`) — hai feature không import nhau.
 *
 * Khách KHÔNG thấy mã LPN, sự cố vận chuyển, ảnh, ghi chú nội bộ, tên nhân viên (16 BR-07): schema chỉ đọc những ô dưới
 * đây; mọi ô khác BE gửi bị bỏ khi parse. Lý do thiếu chỉ ở mức nhóm: hư / sai hàng / thất lạc (16 §4.6 bước 22a).
 */

import { z } from "zod";

import { isoDate } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

import type { StatusMeta } from "./status-map";

export const SHORTFALL_STATUSES = [
  "SENT",
  "ANSWERED",
  "EXECUTED",
  "SUPERSEDED",
  "EXPIRED",
] as const;
export const SHORTFALL_CHOICES = ["MAKE_UP_WITH_NEXT_BATCH", "MAKE_UP_SEPARATE", "REDUCE"] as const;
export type ShortfallChoice = (typeof SHORTFALL_CHOICES)[number];

const isChoice = (value: string): value is ShortfallChoice =>
  (SHORTFALL_CHOICES as readonly string[]).includes(value);

const day = isoDate.nullish();
const instant = z.string().nullish();

const lineSchema = z.object({
  orderLineId: z.string(),
  sku: z.string(),
  productName: z.string().nullish(),
  shipmentCartons: z.number().int().nonnegative(),
  receivedCartons: z.number().int().nonnegative(),
  missingCartons: z.number().int().nonnegative(),
  reasons: z.array(z.string()).nullish(),
});

const optionSchema = z.object({
  choice: z.string(),
  available: z.boolean(),
  targetBatchSeq: z.number().int().nullish(),
});

export const customerShortfallCardSchema = z
  .object({
    cardId: z.string(),
    code: z.string().nullish(),
    orderId: z.string(),
    orderNumber: z.string().nullish(),
    shipmentCode: z.string().nullish(),
    deliveryBatchSeq: z.number().int().nullish(),
    tripCode: z.string().nullish(),
    deliveredOn: day,
    status: tolerantEnum(SHORTFALL_STATUSES),
    missingCartons: z.number().int().nonnegative(),
    thresholdPercent: z.number().nullish(),
    thresholdCartons: z.number().int().nullish(),
    aboveThreshold: z.boolean(),
    legacyContract: z.boolean().nullish(),
    lines: z.array(lineSchema).nullish(),
    options: z.array(optionSchema).nullish(),
    choice: tolerantEnum(SHORTFALL_CHOICES).nullish(),
    choiceSource: z.string().nullish(),
    chosenAt: instant,
    chooseDueOn: day,
    executedAt: instant,
    makeUpShipmentCode: z.string().nullish(),
    version: z.number().int().nullish(),
  })
  .transform((dto) => ({
    ...dto,
    lines: (dto.lines ?? []).map((line) => ({ ...line, reasons: line.reasons ?? [] })),
    options: (dto.options ?? []).flatMap((option) => {
      const value = option.choice;
      return isChoice(value)
        ? [
            {
              choice: value,
              available: option.available,
              targetBatchSeq: option.targetBatchSeq ?? null,
            },
          ]
        : [];
    }),
    choice: dto.choice && dto.choice !== "UNKNOWN" ? dto.choice : null,
  }));

export type CustomerShortfallCard = z.output<typeof customerShortfallCardSchema>;

/** Trạng thái thẻ như khách đọc (17 §5.8). */
const STATUS: Readonly<Record<string, StatusMeta>> = {
  SENT: { label: "Chờ bạn chọn", tone: "warning" },
  ANSWERED: { label: "Chờ Sale thực hiện", tone: "info" },
  EXECUTED: { label: "Đã thực hiện", tone: "positive" },
  SUPERSEDED: { label: "Đã thay bằng thẻ mới", tone: "muted" },
  EXPIRED: { label: "Hết hiệu lực", tone: "muted" },
};
export const shortfallStatusMeta = (status: string): StatusMeta =>
  STATUS[status] ?? { label: "Đang cập nhật", tone: "neutral" };

export const SHORTFALL_TEXT = {
  title: (missing: number) => `Giao thiếu ${missing} thùng`,
  batch: (seq: number) => `Đợt ${seq}`,
  trip: (code: string) => `Chuyến ${code}`,
  deliveredOn: (date: string) => `Giao ngày ${date}`,
  line: (shipped: number, received: number, missing: number) =>
    `Giao ${shipped} · đã nhận ${received} · thiếu ${missing} thùng`,
  under: (percent: number, cartons: number) =>
    `Số thùng thiếu nằm trong dung sai số lượng của hợp đồng (${percent}%, tối đa ${cartons} thùng): phần thiếu được bớt theo hợp đồng.`,
  above: (percent: number, cartons: number) =>
    `Số thùng thiếu vượt dung sai số lượng của hợp đồng (${percent}%, tối đa ${cartons} thùng): bạn chọn cách xử lý.`,
  noThreshold: "Bạn chọn cách xử lý phần thiếu.",
  due: (date: string) => `Chọn trước hết ngày ${date}; quá hạn phần thiếu sẽ được bớt.`,
  dueLegacy: (date: string) => `Vui lòng chọn trước hết ngày ${date}.`,
  awaitingSales: "Đã ghi nhận lựa chọn của bạn. Chờ Sale thực hiện.",
  executed: (date: string) => `Đã thực hiện ngày ${date}.`,
  makeUp: (code: string) => `Chuyến giao bù ${code}`,
  /** Giao bù đã thực hiện mà BE chưa tạo lô giao bù (P7c chưa làm — mã lô giao bù vắng). */
  makeUpPending: "Đã thực hiện — chờ tạo lô giao bù",
  superseded: "Kết quả giao đã được điều chỉnh — xem thẻ mới.",
  expired: "Không còn thùng thiếu cần xử lý.",
  chosen: "Lựa chọn",
  chooseLabel: "Chọn cách xử lý",
  confirm: "Xác nhận lựa chọn",
  confirmAsk: (choice: string) => `Xác nhận chọn “${choice}”? Lựa chọn này là sự đồng ý của bạn.`,
  back: "Chọn lại",
  sent: "Đã gửi lựa chọn",
} as const;

export const SHORTFALL_CHOICE_LABEL: Readonly<
  Record<ShortfallChoice, (seq: number | null) => string>
> = {
  MAKE_UP_WITH_NEXT_BATCH: (seq) =>
    seq === null ? "Giao bù kèm đợt sau" : `Giao bù kèm đợt ${seq}`,
  MAKE_UP_SEPARATE: () => "Giao bù riêng",
  REDUCE: () => "Bớt",
};

/** Hệ quả của từng hướng (17 §4.16 bước 71) — không phí, không tiền nội bộ. */
export const SHORTFALL_CHOICE_CONSEQUENCE: Readonly<Record<ShortfallChoice, string>> = {
  MAKE_UP_WITH_NEXT_BATCH:
    "Số thùng thiếu đi cùng đợt giao kế tiếp, không thu phí. Phần tiền của số thùng này đến hạn khi giao bù xong.",
  MAKE_UP_SEPARATE:
    "Giao bù bằng chuyến riêng ngay khi đủ hàng, bên bán chịu mọi chi phí. Phần tiền của số thùng này đến hạn khi giao bù xong.",
  REDUCE:
    "Bớt số thùng thiếu khỏi đơn. Số tiền phải trả giảm tương ứng; đã trả dư thì bạn chọn hoàn tiền hoặc giữ làm khoản trừ.",
};

/** Nhóm lý do thiếu khách thấy (16 §4.6 bước 22a): hư / sai hàng / thất lạc — không chi tiết sự cố. */
const REASON_GROUP: Readonly<Record<string, string>> = {
  WET: "Hư hỏng",
  TORN: "Hư hỏng",
  CRUSHED: "Hư hỏng",
  WRONG_ITEM: "Sai hàng",
  MISSING: "Thất lạc",
};
export const shortfallReasonText = (reasons: readonly string[]): string | null => {
  const groups = [...new Set(reasons.map((reason) => REASON_GROUP[reason]).filter(Boolean))];
  return groups.length > 0 ? groups.join(", ") : null;
};

export const shortfallChoiceLabel = (choice: ShortfallChoice, seq: number | null) =>
  SHORTFALL_CHOICE_LABEL[choice](seq);

/** Câu ngưỡng (17 §4.16 bước 70; GT-27 hợp đồng cũ không áp). */
export function shortfallThresholdText(card: CustomerShortfallCard): string {
  if (card.legacyContract || card.thresholdPercent == null || card.thresholdCartons == null) {
    return SHORTFALL_TEXT.noThreshold;
  }
  return card.aboveThreshold
    ? SHORTFALL_TEXT.above(card.thresholdPercent, card.thresholdCartons)
    : SHORTFALL_TEXT.under(card.thresholdPercent, card.thresholdCartons);
}

/** Giao bù đã thực hiện nhưng chưa có lô giao bù (P7c): hiện "chờ tạo lô giao bù", không hiện link / mã lô. */
export const makeUpPending = (
  card: Pick<CustomerShortfallCard, "status" | "choice" | "makeUpShipmentCode">,
) =>
  card.status === "EXECUTED" &&
  (card.choice === "MAKE_UP_WITH_NEXT_BATCH" || card.choice === "MAKE_UP_SEPARATE") &&
  !card.makeUpShipmentCode;

/** Khách chọn được: thẻ "Chờ bạn chọn" và còn ít nhất một hướng làm được (17 §5.8 Sent → Answered). */
export const canChooseShortfall = (card: Pick<CustomerShortfallCard, "status" | "options">) =>
  card.status === "SENT" && card.options.some((option) => option.available);

/** Nhãn hướng đã chọn (kèm số đợt của lựa chọn tương ứng). */
export function chosenShortfallLabel(
  card: Pick<CustomerShortfallCard, "choice" | "options">,
): string | null {
  if (!card.choice) return null;
  const option = card.options.find((entry) => entry.choice === card.choice);
  return shortfallChoiceLabel(card.choice, option?.targetBatchSeq ?? null);
}

/**
 * Body `POST /orders/me/{orderId}/shortfall-cards/{cardId}/choice` — chỉ hướng còn làm được của thẻ (17 §4.16 bước 72:
 * giao bù kèm đợt sau ẩn khi đợt sau đã release). Form bắt đầu trống ("") — input nhận "", output là một hướng.
 */
export function shortfallChoiceInputSchema(card: Pick<CustomerShortfallCard, "options">) {
  const available: readonly string[] = card.options
    .filter((option) => option.available)
    .map((option) => option.choice);
  return z.object({
    choice: z
      .union([z.enum(SHORTFALL_CHOICES), z.literal("")])
      .refine((value) => value !== "" && available.includes(value), {
        message: "Hướng này không còn chọn được",
      })
      .pipe(z.enum(SHORTFALL_CHOICES)),
  });
}

/** Lỗi khi chọn (hợp đồng API P7 §Lỗi) → câu khách đọc; mã khác dùng câu chung của nơi gọi. */
export const SHORTFALL_ERROR_MESSAGES: Readonly<Record<string, string>> = {
  SHORTFALL_CARD_NOT_ACTIONABLE:
    "Thẻ này không còn chọn được (đã có lựa chọn, đã hết hạn, hoặc hướng vừa chọn không còn làm được). Thông tin mới nhất đã được tải lại.",
  SHORTFALL_CARD_NOT_FOUND: "Không tìm thấy thẻ giao thiếu này.",
};
