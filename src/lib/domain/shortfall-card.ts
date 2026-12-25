/**
 * Thẻ "Giao thiếu N thùng" như khách thấy (P7 — hợp đồng API P7 §C; kltn-docs 17 §4.16, §5.8; 16 §4.6 bước 22a). Dùng
 * chung cho trang đơn (`features/order`) và thẻ chat (`features/chat`) — hai feature không import nhau.
 *
 * GT-43 (14/12/2026, hợp đồng API P8 §L1): khách CHỈ XEM thẻ. Sale thống nhất hướng xử lý với khách qua điện thoại / Zalo
 * rồi ghi lại; ghi là thực hiện luôn và là cuối cùng. Thẻ cho khách biết các hướng, mỗi hướng ảnh hưởng tiền thế nào, hạn
 * để thống nhất với Sale và — khi Sale đã ghi — hướng đã chốt cùng tiến độ.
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

/** Trạng thái thẻ như khách đọc (17 §5.8; GT-43: `SENT` = chờ Sale xử lý, khách không chọn). */
const STATUS: Readonly<Record<string, StatusMeta>> = {
  SENT: { label: "Chờ thống nhất cách xử lý", tone: "warning" },
  ANSWERED: { label: "Chờ chúng tôi thực hiện", tone: "info" },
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
    `Giao ${shipped} thùng, nhận ${received}, thiếu ${missing}`,
  under: (percent: number, cartons: number) =>
    `Số thùng thiếu nằm trong dung sai số lượng của hợp đồng (${percent}%, tối đa ${cartons} thùng), nên phần thiếu được bớt theo hợp đồng.`,
  above: (percent: number, cartons: number) =>
    `Số thùng thiếu vượt dung sai số lượng của hợp đồng (${percent}%, tối đa ${cartons} thùng), nên hai bên thống nhất cách xử lý.`,
  noThreshold: "Chúng tôi thống nhất với Quý khách cách xử lý phần thiếu.",
  optionsLabel: "Các cách xử lý",
  contactSales: "Vui lòng nhắn cho chúng tôi để thống nhất cách xử lý.",
  /** `missing`: how many cartons it is about, where the place that shows it knows. */
  due: (date: string, missing?: number) =>
    `Quý khách trả lời chậm nhất ngày ${date}. Quá hạn, chúng tôi bớt ${
      missing ? `${missing} thùng này` : "phần thiếu"
    } khỏi đơn.`,
  dueLegacy: (date: string) => `Quý khách trả lời chậm nhất ngày ${date}.`,
  /** Every installment is paid: said once above the ways, none of which asks for money. */
  paidUp: "Quý khách đã trả đủ, không phải trả thêm.",
  /** The batch it would travel with is the one that was not taken. */
  withRedelivery: "Giao bù cùng lần giao lại",
  withRedeliveryWay: "Số thùng thiếu đi cùng lần giao lại, không thu phí.",
  awaitingSales: "Chúng tôi sẽ thực hiện cách xử lý này, Quý khách không cần làm gì thêm.",
  executed: (date: string) => `Đã thực hiện ngày ${date}.`,
  reducedMoney:
    "Số tiền phải trả của đơn đã giảm tương ứng. Nếu đã trả dư, Quý khách chọn hoàn tiền hoặc giữ làm khoản trừ ở mục Hoàn tiền của đơn.",
  makeUp: (code: string) => `Hàng bù đi trong lô ${code}.`,
  /** Giao bù đã thực hiện mà BE chưa tạo lô giao bù (P7c chưa làm — mã lô giao bù vắng). */
  makeUpPending: "Chuyến giao bù đang được xếp.",
  superseded: "Kết quả giao đã được điều chỉnh, vui lòng xem thẻ mới.",
  expired: "Không còn thùng thiếu cần xử lý.",
} as const;

export const SHORTFALL_CHOICE_LABEL: Readonly<
  Record<ShortfallChoice, (seq: number | null) => string>
> = {
  MAKE_UP_WITH_NEXT_BATCH: (seq) =>
    seq === null ? "Giao bù kèm đợt sau" : `Giao bù kèm đợt ${seq}`,
  MAKE_UP_SEPARATE: () => "Giao bù riêng",
  REDUCE: () => "Bớt khỏi đơn",
};

/** What each way does with an order that is paid in full: no word of money still to come. */
export const SHORTFALL_CHOICE_PAID_UP: Readonly<Record<ShortfallChoice, string>> = {
  MAKE_UP_WITH_NEXT_BATCH: "Số thùng thiếu đi cùng đợt giao kế tiếp, không thu phí.",
  MAKE_UP_SEPARATE: "Giao bù bằng chuyến riêng ngay khi đủ hàng, chúng tôi chịu mọi chi phí.",
  REDUCE:
    "Bớt số thùng thiếu khỏi đơn. Quý khách nhận lại tiền của số thùng này, hoặc giữ làm khoản trừ cho đơn khác.",
};

/** True whether or not the missing cartons have been paid for. */
export const SHORTFALL_DUE_LATER =
  "Nếu chưa trả tiền cho số thùng này, khoản đó đến hạn khi giao bù xong.";

/** Hệ quả của từng hướng (17 §4.16 bước 71) — không phí, không tiền nội bộ. */
export const SHORTFALL_CHOICE_CONSEQUENCE: Readonly<Record<ShortfallChoice, string>> = {
  MAKE_UP_WITH_NEXT_BATCH: `${SHORTFALL_CHOICE_PAID_UP.MAKE_UP_WITH_NEXT_BATCH} ${SHORTFALL_DUE_LATER}`,
  MAKE_UP_SEPARATE: `${SHORTFALL_CHOICE_PAID_UP.MAKE_UP_SEPARATE} ${SHORTFALL_DUE_LATER}`,
  REDUCE:
    "Bớt số thùng thiếu khỏi đơn. Số tiền phải trả giảm tương ứng; nếu đã trả dư, Quý khách chọn hoàn tiền hoặc giữ làm khoản trừ ở mục Hoàn tiền của đơn.",
};

/** Nhóm lý do thiếu khách thấy (16 §4.6 bước 22a), viết thường vì luôn đứng trong câu — không chi tiết sự cố. */
const REASON_GROUP: Readonly<Record<string, string>> = {
  WET: "hư hỏng",
  TORN: "hư hỏng",
  CRUSHED: "hư hỏng",
  WRONG_ITEM: "sai hàng",
  MISSING: "thất lạc",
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

/** Các hướng Sale còn chọn được — chỉ có trên thẻ chờ Sale xử lý (`SENT`); khách xem để trao đổi với Sale. */
export const offeredShortfallOptions = (
  card: Pick<CustomerShortfallCard, "status" | "options">,
): CustomerShortfallCard["options"] =>
  card.status === "SENT" ? card.options.filter((option) => option.available) : [];

/** Nhãn hướng đã chốt (kèm số đợt của lựa chọn tương ứng). */
export function chosenShortfallLabel(
  card: Pick<CustomerShortfallCard, "choice" | "options">,
): string | null {
  if (!card.choice) return null;
  const option = card.options.find((entry) => entry.choice === card.choice);
  return shortfallChoiceLabel(card.choice, option?.targetBatchSeq ?? null);
}

/**
 * Câu "ai đã chốt hướng nào" (GT-43): Sale ghi, tự bớt khi trong dung sai, tự bớt khi quá hạn; "Bạn đã chọn" chỉ còn ở thẻ
 * khách chọn trước 14/12/2026. Chưa chốt → null.
 */
export function chosenShortfallText(
  card: Pick<CustomerShortfallCard, "choice" | "choiceSource" | "options">,
): string | null {
  const label = chosenShortfallLabel(card);
  if (!label) return null;
  const text = card.choiceSource ? CHOSEN_TEXT_BY_SOURCE[card.choiceSource] : undefined;
  return text ? text(label) : `Cách xử lý: ${label}`;
}

/**
 * Câu theo nguồn ghi lựa chọn (`choiceSource` của BE: ai/điều gì đã chốt hướng) — chỉ để hiển thị, không quyết định quyền.
 * Bảng tra thay cho `switch` để mã nguồn không so chuỗi trùng tên vai trò (no-role-name-access.test.ts).
 */
const CHOSEN_TEXT_BY_SOURCE: Partial<Record<string, (label: string) => string>> = {
  SALES: (label) => `Chúng tôi đã chọn: ${label}`,
  CUSTOMER: (label) => `Quý khách đã chọn: ${label}`,
  UNDER_THRESHOLD: (label) => `Cách xử lý: ${label} (trong dung sai của hợp đồng)`,
  EXPIRED: (label) => `Cách xử lý: ${label} (đã quá hạn thống nhất)`,
};
