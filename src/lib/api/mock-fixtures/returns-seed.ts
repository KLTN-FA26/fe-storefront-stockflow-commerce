import { vnDayOf } from "@/lib/format/date";

import { endOfVnDays, seededMockOrderId, type MockOrder } from "./orders";

import type { MockReturn } from "./returns";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const DEADLINE_DAYS = 14;

/** What the customer photographed; the files are our own pictures of the same goods. */
const PHOTO = {
  dented: { originalName: "ly-mop.jpg", photo: "/print/product-cup-kraft-dented.webp" },
  slipped: { originalName: "hinh-lech.jpg", photo: "/print/product-cup-kraft-slipped.webp" },
  faultless: { originalName: "ly-kraft.jpg", photo: "/print/product-cup-kraft.webp" },
  bareWhite: { originalName: "ly-trang-tron.jpg", photo: "/landing/A1-1.webp" },
  bareClear: { originalName: "ly-nhua-tron.jpg", photo: "/landing/A1-3.webp" },
  bareKraft: { originalName: "ly-kraft-tron.jpg", photo: "/landing/A1-2.webp" },
} as const;

type Status = MockReturn["status"];

interface Seed {
  n: number;
  orderId: string;
  /** Cartons claimed of the order's kraft cup; the whole order where left out. */
  kraftCups?: number;
  reasonCode: string;
  description: string;
  photos: readonly (typeof PHOTO)[keyof typeof PHOTO][];
  /** Still open: asked for this long ago, so its deadline is ahead whatever the day. Closed: a day after the delivery. */
  askedAgo?: number;
  /** Each step with the days since the request. */
  steps: readonly (readonly [Status, number])[];
  over?: Partial<
    Pick<MockReturn, "rejectionReason" | "refusalReason" | "refusalNote" | "custodyChoice">
  >;
}

const seeds = (orderIds: { awaiting: string; resolved: string }): readonly Seed[] => [
  {
    n: 1,
    orderId: orderIds.awaiting,
    kraftCups: 2,
    reasonCode: "DAMAGED_IN_TRANSIT",
    description: "Hai thùng bị móp khi dỡ hàng, ly bên trong bẹp thân.",
    photos: [PHOTO.dented],
    askedAgo: 5 * DAY,
    steps: [
      ["REQUESTED", 0],
      ["AWAITING_RETURN", 1],
    ],
  },
  {
    n: 2,
    orderId: orderIds.resolved,
    reasonCode: "WRONG_ITEM",
    description: "Cả ba mặt hàng nhận được đều là hàng trơn, chưa in thiết kế của quán.",
    photos: [PHOTO.bareWhite, PHOTO.bareClear, PHOTO.bareKraft],
    steps: [
      ["REQUESTED", 0],
      ["AWAITING_RETURN", 1],
      ["RECEIVED", 5],
      ["SETTLEMENT_PENDING", 6],
      ["RESOLVED", 7],
    ],
  },
  {
    n: 3,
    orderId: seededMockOrderId(17),
    kraftCups: 3,
    reasonCode: "PRINT_DEFECT",
    description: "Hình in tụt xuống dưới, chữ ở đáy ly mất một nửa.",
    photos: [PHOTO.slipped],
    askedAgo: 20 * HOUR,
    steps: [["REQUESTED", 0]],
  },
  {
    n: 4,
    orderId: seededMockOrderId(20),
    reasonCode: "DAMAGED_IN_TRANSIT",
    description: "Thùng bị ướt khi dỡ hàng, ly bên trong mềm và bẹp.",
    photos: [PHOTO.dented],
    askedAgo: 11 * DAY,
    steps: [
      ["REQUESTED", 0],
      ["AWAITING_RETURN", 1],
      ["RECEIVED", 6],
      ["SETTLEMENT_PENDING", 9],
    ],
  },
  {
    n: 5,
    orderId: seededMockOrderId(6),
    kraftCups: 2,
    reasonCode: "PRINT_DEFECT",
    description: "Màu xanh in không đều.",
    photos: [PHOTO.faultless],
    steps: [
      ["REQUESTED", 0],
      ["REJECTED", 1],
    ],
    over: {
      rejectionReason:
        "Ảnh không cho thấy lỗi in. Quý khách chụp gần chỗ lỗi dưới ánh sáng ban ngày rồi gửi lại.",
    },
  },
  {
    n: 6,
    orderId: seededMockOrderId(18),
    kraftCups: 1,
    reasonCode: "DAMAGED_IN_TRANSIT",
    description: "Một thùng ly bị bẹp thân.",
    photos: [PHOTO.dented],
    steps: [
      ["REQUESTED", 0],
      ["AWAITING_RETURN", 2],
      ["RECEIVED", 6],
      ["SETTLEMENT_PENDING", 7],
      ["RESOLVED", 8],
    ],
    over: {
      refusalReason: "CUSTOMER_DAMAGE",
      refusalNote: "Thùng còn nguyên khi giao, ly bẹp do xếp chồng hàng khác lên trên.",
      custodyChoice: "SEND_BACK",
    },
  },
];

const isKraftCup = (line: MockOrder["lines"][number]) =>
  /^ly .*kraft/i.test(line.productName ?? "");
const deliveredAt = (order: Readonly<MockOrder>) =>
  [...order.history].reverse().find((step) => step.status === "DELIVERED")?.occurredAt;

/**
 * The returns a customer starts with, one in most of the states a return can be in: one whose goods the customer has to
 * send back, one just asked for, one refunded, and so on. The orders they are about were delivered on fixed days; an
 * open return is dated back from `now` so its deadline never lies in the past.
 */
export function seedMockReturns(
  customerId: string,
  orderOf: (orderId: string) => Readonly<MockOrder> | undefined,
  orderIds: { awaiting: string; resolved: string },
  now: Date = new Date(),
): MockReturn[] {
  return seeds(orderIds).flatMap((seed): MockReturn[] => {
    const order = orderOf(seed.orderId);
    if (!order) return [];
    const { kraftCups } = seed;
    const claimed = kraftCups ? order.lines.filter(isKraftCup).slice(0, 1) : order.lines;
    const [first] = claimed;
    const shipment = order.shipments?.find((one) =>
      one.lines.some(({ lineId }) => lineId === first?.lineId),
    );
    // Goods are claimed from the delivery they came with, not from the last one of their order.
    const delivered = shipment?.outcomeAt ?? deliveredAt(order);
    if (!first || !delivered) return [];

    const dayAfter = Date.parse(delivered) + DAY;
    const asked =
      seed.askedAgo === undefined ? dayAfter : Math.max(dayAfter, now.getTime() - seed.askedAgo);
    const at = (days: number) => new Date(asked + days * DAY).toISOString();
    const reached = new Map(seed.steps.map(([status, days]) => [status, at(days)]));
    const status = seed.steps.at(-1)?.[0] ?? "REQUESTED";
    const approvedAt = reached.get("AWAITING_RETURN") ?? null;
    const receivedAt = reached.get("RECEIVED") ?? null;
    const refunded = status === "RESOLVED" && !seed.over?.refusalReason;
    const id = (prefix: string, index = 0) =>
      `${prefix}-0000-4000-8000-${(seed.n + index * 0x100).toString(16).padStart(12, "0")}`;

    return [
      {
        id: id("7e7a0000"),
        rmaNumber: `RMA-${vnDayOf(new Date(asked)).replaceAll("-", "")}-${String(seed.n).padStart(4, "0")}`,
        requestId: id("7e7a9999"),
        orderId: order.orderId,
        orderNumber: order.orderNumber,
        shipmentId: shipment?.shipmentId ?? null,
        customerId,
        status,
        reasonCode: seed.reasonCode,
        description: seed.description,
        requestedAt: at(0),
        returnDeadline: approvedAt && endOfVnDays(approvedAt, DEADLINE_DAYS).toISOString(),
        ...(approvedAt
          ? {
              returnWarehouseName: "Kho Bình Dương",
              returnWarehouseAddress: "12 Đại lộ Bình Dương, Bình Dương",
            }
          : {}),
        rejectionReason: null,
        receivedAt,
        closedAt:
          status === "RESOLVED" || status === "REJECTED" ? (reached.get(status) ?? null) : null,
        lines: claimed.map((line, index) => {
          const units = kraftCups ? kraftCups * (line.unitsPerCarton ?? 1) : line.quantity;
          return {
            id: id("7e7a1111", index),
            orderLineId: line.lineId,
            sku: line.sku,
            customPrinted: !!line.designSnapshotId,
            unitPrice: line.unitPrice,
            requestedQuantity: units,
            approvedQuantity: approvedAt ? units : null,
            receivedQuantity: receivedAt ? units : null,
            refundQuantity: refunded ? units : 0,
            productName: line.productName ?? null,
            variantName: line.variantName ?? null,
          };
        }),
        evidence: seed.photos.map((photo, index) => ({
          id: id("e71d0000", index),
          stage: "CLAIM" as const,
          uploadedAt: at(0),
          ...photo,
        })),
        history: seed.steps.map(([step, days]) => ({ status: step, occurredAt: at(days) })),
        version: seed.steps.length - 1,
        ...seed.over,
      },
    ];
  });
}
