import { z } from "zod";

import {
  CUSTOMER_RETURN_REASONS,
  NAMED_FAULT_REASONS,
  RETURN_DESCRIPTION_MAX,
  RETURN_PHOTO_MAX_COUNT,
  claimsByOrderLine,
  type CustomerReturn,
  type CustomerReturnReason,
  type ReturnEligibility,
  type ReturnShipmentLine,
  type ReturnableShipment,
} from "@/lib/returns";

import { lastReturnDay, returnWindowEnd } from "@/lib/domain/return-window";
import { formatNumber } from "@/lib/format/number";

import { deliveriesOf } from "./deliveries";
import { orderLineName } from "./selectors";

import type { Order, OrderLine } from "./types";

/** Quyền mở yêu cầu trả hàng (CUSTOMER có `sales-rmas:CREATE` scope OWN). */
export const RETURN_CREATE_PERMISSION = "sales-rmas:CREATE";

/**
 * Một dòng đơn trên form trả hàng: còn trả được bao nhiêu và vì sao không. `delivered`, `claimed`,
 * `max` là số cái như BE tính; khách chọn theo `unitsPerCarton` — thùng nguyên khi dòng đặt theo thùng
 * (14 BR-08 4B-2; hàng trả nhận theo thùng, 17 §4.10 bước 39 / BR-18), không thì cái.
 */
export interface ReturnableLine {
  lineId: string;
  sku: string;
  /** The customer's design on it and its picture (R5-3); null for goods without one, or when the BE sends none. */
  designName: string | null;
  previewUrl: string | null;
  /** Tên sản phẩm và biến thể (BE); null khi BE không biết SKU — khi đó chỉ hiện mã SKU. */
  productName: string | null;
  variantName: string | null;
  /** In theo thiết kế của khách: chỉ trả khi có lỗi được gọi tên (BR-RMA-002). */
  printed: boolean;
  /** Số đã giao: của lần giao đã chọn khi BE gửi hàng của nó, không thì của cả đơn. */
  delivered: number;
  unitsPerCarton: number | null;
  /** Đã bị các yêu cầu khác giữ (BE `ReturnLine.claimedUnits`) — của lần giao khi biết hàng của nó. */
  claimed: number;
  /** Số cái còn trả được (BE `returnableQuantity`). */
  max: number;
  /** Số khách chọn được trên form: thùng nguyên (`max` chia `unitsPerCarton`, làm tròn xuống), không thì cái. */
  choosable: number;
  /** Số cái lẻ của `max` không đủ một thùng: cổng không nhận, khách nhắn cho chúng tôi (chốt 2026-12-05). */
  leftover: number;
  /**
   * Dòng đang có yêu cầu trả hàng khác chưa xong (BE `RETURN_LINE_ALREADY_OPEN`) — của cùng lần giao
   * khi đã biết lần giao.
   */
  open: boolean;
}

/** Số cái của một đơn vị khách chọn: một thùng khi dòng đặt theo thùng, không thì một cái. */
export function piecesPerChoice(line: Pick<ReturnableLine, "unitsPerCarton">): number {
  return line.unitsPerCarton && line.unitsPerCarton > 0 ? line.unitsPerCarton : 1;
}

/** Tên đơn vị khách chọn của dòng. */
export function choiceUnit(line: Pick<ReturnableLine, "unitsPerCarton">): "thùng" | "cái" {
  return (line.unitsPerCarton ?? 0) > 0 ? "thùng" : "cái";
}

/** "3 thùng" for goods ordered in cartons, as long as the cartons are whole; else "2.400 cái". */
export function amountOf(line: Pick<ReturnableLine, "unitsPerCarton">, pieces: number): string {
  const per = piecesPerChoice(line);
  return choiceUnit(line) === "thùng" && pieces % per === 0
    ? `${formatNumber(pieces / per)} thùng`
    : `${formatNumber(pieces)} cái`;
}

/** What the customer calls the line: their design, else the product with its variant, else the SKU code. */
export const lineName = (line: ReturnableLine): string => orderLineName(line) ?? line.sku;

/** Everything that tells what kind of goods it is: its picture stands on the ground of that kind (`GoodsPicture`). */
export const lineSaid = (line: ReturnableLine) => [
  line.designName,
  line.productName,
  line.variantName,
  line.sku,
];

/** What a delivery brought, in one line: "Ly trà trái cây 10 thùng, Ly kraft cà phê nóng 8 thùng". */
export const deliveredText = (lines: readonly ReturnableLine[]): string =>
  lines.map((line) => `${lineName(line)} ${amountOf(line, line.delivered)}`).join(", ");

/** `max` (cái) đổi ra số chọn được và phần lẻ còn lại. */
function choiceOf(unitsPerCarton: number | null, max: number) {
  const per = piecesPerChoice({ unitsPerCarton });
  return { choosable: Math.floor(max / per), leftover: max % per };
}

/**
 * Số còn trả được của mỗi dòng. `delivery`: lần giao khách chọn — chỉ yêu cầu của lần giao đó chặn
 * dòng. Khi BE gửi hàng của lần giao (`delivery.lines`, WF-05 TH-1) thì chỉ các dòng lần giao đó mang
 * mới hiện, "đã giao" là số lần giao đó mang và tối đa là `returnableQuantity` BE tính (0: khóa dòng).
 * BE cũ không gửi: tối đa tính theo cả đơn, BE kiểm lại (`RETURN_QUANTITY_EXCEEDED`).
 */
export function returnableLines(
  lines: readonly OrderLine[],
  returns: readonly CustomerReturn[],
  delivery?: {
    shipmentId: string | null;
    lines?: readonly ReturnShipmentLine[] | null | undefined;
  },
): ReturnableLine[] {
  const { claimed, open } = claimsByOrderLine(returns, delivery);
  const carried = delivery?.lines
    ? new Map(delivery.lines.map((line) => [line.orderLineId, line]))
    : null;
  // Per shipment, "đã yêu cầu trả" counts only the returns of that shipment, like its quantity.
  const heldHere = delivery?.lines
    ? claimsByOrderLine(
        returns.filter((request) => (request.shipmentId ?? null) === delivery.shipmentId),
      ).claimed
    : claimed;
  return lines.flatMap((line) => {
    const onShipment = carried?.get(line.lineId);
    const base = {
      lineId: line.lineId,
      sku: line.sku,
      designName: line.designName ?? null,
      previewUrl: line.previewUrl ?? null,
      productName: onShipment?.productName ?? line.productName ?? null,
      variantName: onShipment?.variantName ?? line.variantName ?? null,
      printed: !!line.designSnapshotId,
      unitsPerCarton: line.unitsPerCarton ?? null,
      open: open.has(line.lineId),
    };
    if (!carried) {
      const held = claimed.get(line.lineId) ?? 0;
      const max = Math.max(line.quantity - held, 0);
      return [
        {
          ...base,
          delivered: line.quantity,
          claimed: held,
          max,
          ...choiceOf(base.unitsPerCarton, max),
        },
      ];
    }
    if (!onShipment) return [];
    const max = Math.max(onShipment.returnableQuantity, 0);
    return [
      {
        ...base,
        delivered: onShipment.quantity,
        claimed: heldHere.get(line.lineId) ?? 0,
        max,
        ...choiceOf(base.unitsPerCarton, max),
      },
    ];
  });
}

/**
 * Số lượng trên form (thùng, hay cái với dòng không đặt theo thùng) sau khi đổi lần giao: chỉ các dòng
 * của lần giao mới, mỗi dòng giữ số đã chọn nhưng không quá tối đa của lần giao đó (dòng bị khóa về 0).
 */
export function quantitiesFor(
  lines: readonly ReturnableLine[],
  previous: Readonly<Record<string, number | undefined>> = {},
): Record<string, number> {
  return Object.fromEntries(
    lines.map((line) => [
      line.lineId,
      line.open ? 0 : Math.min(Math.max(previous[line.lineId] ?? 0, 0), line.choosable),
    ]),
  );
}

/**
 * Các dòng gửi BE (`ReturnRequest.open`): số chọn trên form đổi ra số cái — BE và mọi số sau đó
 * (duyệt, nhận, hoàn) tính theo cái.
 */
export function returnClaims(
  lines: readonly ReturnableLine[],
  quantities: Readonly<Record<string, number | undefined>>,
): { orderLineId: string; quantity: number }[] {
  return lines.flatMap((line) => {
    const chosen = quantities[line.lineId] ?? 0;
    return chosen > 0
      ? [{ orderLineId: line.lineId, quantity: chosen * piecesPerChoice(line) }]
      : [];
  });
}

/** Có dòng in theo thiết kế của khách đang được chọn trả (số lượng > 0). */
function printedChosen(
  lines: readonly ReturnableLine[],
  quantities: Readonly<Record<string, number | undefined>> | undefined,
): boolean {
  return lines.some((line) => line.printed && (quantities?.[line.lineId] ?? 0) > 0);
}

/**
 * Lý do khách được chọn cho hàng đang chọn trả. BR-RMA-002 (kltn-docs 17 §4.10, chốt 2026-10-06;
 * BE `ReturnReason.isNamedFault`): hàng in theo thiết kế chỉ trả vì lỗi được gọi tên — "Khác" không
 * phải đường vòng qua luật đó, nên bị ẩn khi có dòng in được chọn. `SHORT_DELIVERY` và
 * `CHANGED_MIND` không bao giờ có ở cổng (`CUSTOMER_RETURN_REASONS`).
 */
export function allowedReturnReasons(
  lines: readonly ReturnableLine[],
  quantities: Readonly<Record<string, number | undefined>> | undefined,
): readonly CustomerReturnReason[] {
  return printedChosen(lines, quantities) ? NAMED_FAULT_REASONS : CUSTOMER_RETURN_REASONS;
}

/**
 * What was delivered and until when each delivery could be claimed, for the page that says the time is over: the reason
 * alone would leave the customer looking for the day.
 */
export function pastDeliveries(
  { shipments }: Pick<Order, "shipments">,
  windowDays: number,
): ReturnableShipment[] {
  return (shipments ?? []).flatMap(({ status, shipmentId, shipmentCode, outcomeAt, lines }) =>
    status === "DELIVERED" && outcomeAt
      ? {
          shipmentId: shipmentId ?? null,
          shipmentCode: shipmentCode ?? null,
          deliveredAt: outcomeAt,
          windowEnd: returnWindowEnd(outcomeAt, windowDays),
          windowOpen: false,
          returnable: false,
          lines: lines ?? null,
        }
      : [],
  );
}

export interface NumberedDelivery {
  shipment: ReturnableShipment;
  number: number;
}

/**
 * Deliveries under the numbers the order's page gives them, where one that failed is counted too, and like there the newest
 * first: it is the one whose goods can most likely still go back.
 */
export function numberedDeliveries(
  order: Parameters<typeof deliveriesOf>[0],
  shipments: readonly ReturnableShipment[],
): NumberedDelivery[] {
  const numbers = new Map(deliveriesOf(order).map(({ code, index }) => [code, index]));
  return shipments
    .map((shipment, at) => ({
      shipment,
      number: (shipment.shipmentCode && numbers.get(shipment.shipmentCode)) || at + 1,
    }))
    .sort((a, b) => b.number - a.number);
}

/**
 * The last day the goods can still be claimed (ISO), for the cover only: our own count (SF-05). Before a delivery is
 * chosen, only a day all of them share. None past that count, where the BE takes the goods back all the same (a contract
 * with more days): a day gone by would only turn the customer away.
 */
export function lastDayOf(
  {
    shipments,
    deliveredAt,
  }: Pick<Extract<ReturnEligibility, { kind: "open" }>, "shipments" | "deliveredAt">,
  shipmentId: string | undefined,
  windowDays: number,
): string | null {
  if (shipments.length === 0) {
    return deliveredAt ? lastReturnDay(deliveredAt, windowDays).toISOString() : null;
  }
  const meant = shipments.filter((shipment) =>
    shipmentId ? shipment.shipmentId === shipmentId : shipment.returnable,
  );
  const ends = new Set(
    meant.map(({ windowOpen, windowEnd }) => windowOpen && windowEnd?.getTime()),
  );
  const [end] = ends;
  return ends.size === 1 && end ? new Date(end - 1).toISOString() : null;
}

/**
 * Form trả hàng (BE `ReturnRequest.open` + `ReturnPolicy`): ít nhất một dòng có số lượng, lý do,
 * mô tả khi "Khác", và ít nhất một ảnh — Sales chỉ duyệt khi có ảnh của vấn đề (BE
 * `RETURN_EVIDENCE_REQUIRED`, `ReturnPolicy.evidenceRequired`).
 */
export function returnFormSchema(
  lines: readonly ReturnableLine[],
  delivery: { shipments: readonly ReturnableShipment[]; needsChoice: boolean } = {
    shipments: [],
    needsChoice: false,
  },
) {
  const byId = new Map(lines.map((line) => [line.lineId, line]));
  return z
    .object({
      /** Lần giao có hàng muốn trả — bắt buộc khi đơn đã giao nhiều lần (WF-05 TH-1). */
      shipmentId: z.string().optional(),
      quantities: z.record(z.string(), z.number().int().min(0)),
      reasonCode: z.enum(CUSTOMER_RETURN_REASONS, { message: "Quý khách chọn lỗi của hàng." }),
      description: z
        .string()
        .trim()
        .max(
          RETURN_DESCRIPTION_MAX,
          `Mô tả dài tối đa ${formatNumber(RETURN_DESCRIPTION_MAX)} ký tự.`,
        ),
      photos: z
        .array(z.instanceof(File))
        .min(1, "Quý khách thêm ít nhất 1 ảnh chụp lỗi.")
        .max(RETURN_PHOTO_MAX_COUNT, `Tối đa ${RETURN_PHOTO_MAX_COUNT} ảnh.`),
    })
    .superRefine(
      (values, ctx) => {
        if (delivery.needsChoice) {
          const shipment = delivery.shipments.find((s) => s.shipmentId === values.shipmentId);
          // The BE's returnableQuantity decides (SF-05); the FE's window only words why not.
          if (!shipment || !shipment.returnable) {
            ctx.addIssue({
              code: "custom",
              path: ["shipmentId"],
              message: !shipment
                ? "Quý khách chọn lần giao có hàng muốn trả."
                : shipment.windowOpen
                  ? "Đợt giao này không còn mặt hàng nào trả được."
                  : "Đợt giao này đã quá hạn trả hàng.",
            });
          }
        }
        const chosen = Object.entries(values.quantities).filter(([, qty]) => qty > 0);
        if (chosen.length === 0) {
          ctx.addIssue({
            code: "custom",
            path: ["quantities"],
            message: "Quý khách chọn ít nhất một mặt hàng và số lượng muốn trả.",
          });
        }
        for (const [lineId, qty] of chosen) {
          const line = byId.get(lineId);
          if (!line || line.open || qty > line.choosable) {
            ctx.addIssue({
              code: "custom",
              path: ["quantities", lineId],
              message: line?.open
                ? "Mặt hàng này đang có yêu cầu trả hàng khác."
                : `Tối đa ${line?.choosable ?? 0} ${line ? choiceUnit(line) : "cái"}.`,
            });
          }
          // BR-RMA-002 (17 BR-08): hàng in theo thiết kế chỉ trả vì lỗi được gọi tên.
          const { reasonCode } = values;
          if (line?.printed && reasonCode && !NAMED_FAULT_REASONS.includes(reasonCode)) {
            ctx.addIssue({
              code: "custom",
              path: ["reasonCode"],
              message: "Hàng in theo thiết kế riêng chỉ trả được khi có lỗi cụ thể.",
            });
          }
        }
        if (values.reasonCode === "OTHER" && !values.description) {
          ctx.addIssue({
            code: "custom",
            path: ["description"],
            message: "Quý khách mô tả lỗi khi chọn Khác.",
          });
        }
      },
      // All that is missing is said at once: a reason not given yet must not keep back what is wrong with the goods.
      { when: () => true },
    );
}

export type ReturnFormInput = z.input<ReturnType<typeof returnFormSchema>>;
export type ReturnFormValues = z.output<ReturnType<typeof returnFormSchema>>;
