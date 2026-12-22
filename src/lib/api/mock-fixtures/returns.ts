/**
 * Mock of the customer's returns (BE ReturnRequestController: /orders/{id}/returns, /returns/me,
 * /returns/me/{id}, /returns/{id}/evidence, /returns/{id}/cancellation, evidence download-url).
 * Same refusals as BE `ReturnRequest.open` for what the portal can send: order not delivered,
 * no delivery named on an order delivered in several (WF-05 TH-1), window closed (7 days from the
 * delivery), a line with an open return on the same delivery, more units than the delivery brought
 * minus what other returns hold, a printed line for a reason that names no fault, OTHER without a
 * text. A return whose goods are partly back is not withdrawn (RETURN_GOODS_PARTLY_RECEIVED).
 */

import {
  MOCK_RETURN_WINDOW_DAYS,
  endOfVnDays,
  mockShipmentReturnable,
  type MockOrder,
  type MockResult,
  type MockReturnClaim,
} from "./orders";

const ok = (data: unknown, status = 200): MockResult => ({
  status,
  data: { success: true, data, timestamp: new Date().toISOString() },
});
const fail = (status: number, errorCode: string, message: string): MockResult => ({
  status,
  data: { success: false, errorCode, message, timestamp: new Date().toISOString() },
});

type Status =
  | "REQUESTED"
  | "AWAITING_RETURN"
  | "RECEIVED"
  | "SETTLEMENT_PENDING"
  | "RESOLVED"
  | "REJECTED"
  | "CANCELLED"
  | "EXPIRED";

interface MockReturnLine {
  id: string;
  orderLineId: string;
  sku: string;
  customPrinted: boolean;
  unitPrice: number;
  requestedQuantity: number;
  approvedQuantity: number | null;
  receivedQuantity: number | null;
  refundQuantity: number;
  /** BE `CustomerReturnResponse.Line.productName` / `variantName`, from the order line. */
  productName?: string | null;
  variantName?: string | null;
}

export interface MockReturn {
  id: string;
  rmaNumber: string;
  requestId: string;
  orderId: string;
  orderNumber: string;
  /** The delivery the goods came on; null for an order that left as a whole. */
  shipmentId: string | null;
  customerId: string;
  status: Status;
  reasonCode: string;
  description: string | null;
  requestedAt: string;
  returnDeadline: string | null;
  returnWarehouseName?: string;
  returnWarehouseAddress?: string;
  rejectionReason: string | null;
  receivedAt: string | null;
  closedAt: string | null;
  lines: MockReturnLine[];
  evidence: { id: string; stage: "CLAIM"; originalName: string; uploadedAt: string }[];
  history: { status: Status; occurredAt: string }[];
  /** WF-05 BE-23: a parcel of it is being counted on a DRAFT return receipt (`countParcel` hook). */
  receiptDraftOpen?: boolean;
  /** WF-05 Q-4: what the customer chose for goods held for them, as Sales recorded it. */
  custodyChoice?: "SEND_BACK" | "DESTROY_ON_BEHALF" | null;
  /** WF-05 Q-4: why units that came back were not refunded (fixed code), as Sales proposed it. */
  refusalReason?: string | null;
  version: number;
}

const DAY = 86_400_000;
const WINDOW_DAYS = MOCK_RETURN_WINDOW_DAYS;
const DEADLINE_DAYS = 14;
const MAX_EVIDENCE = 10;
/** BE `FileCategory.RETURN_EVIDENCE`. */
const EVIDENCE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const EVIDENCE_MAX_BYTES = 15 * 1024 * 1024;
const OPEN: readonly Status[] = ["REQUESTED", "AWAITING_RETURN", "RECEIVED", "SETTLEMENT_PENDING"];
const NAMED_FAULT = ["PRINT_DEFECT", "DESIGN_MISMATCH", "DAMAGED_IN_TRANSIT", "WRONG_ITEM"];
const PORTAL_REASONS = [...NAMED_FAULT, "OTHER", "SHORT_DELIVERY", "CHANGED_MIND"];

const deliveredAt = (order: MockOrder) =>
  [...order.history].reverse().find((h) => h.status === "DELIVERED")?.occurredAt;

/** BE `ReturnLine.claimedUnits`. */
function claimed(line: MockReturnLine, status: Status): number {
  if (status === "REQUESTED") return line.requestedQuantity;
  if (status === "AWAITING_RETURN" || status === "RECEIVED" || status === "SETTLEMENT_PENDING")
    return line.approvedQuantity ?? 0;
  if (status === "RESOLVED") return line.refundQuantity;
  return 0;
}

const money = (line: MockReturnLine) => line.unitPrice * line.refundQuantity;

function toCustomer(r: MockReturn) {
  const refunded = r.status === "RESOLVED" ? r.lines.reduce((s, l) => s + money(l), 0) : null;
  return {
    id: r.id,
    rmaNumber: r.rmaNumber,
    orderId: r.orderId,
    orderNumber: r.orderNumber,
    ...(r.shipmentId ? { shipmentId: r.shipmentId } : {}),
    status: r.status,
    reasonCode: r.reasonCode,
    description: r.description,
    requestedResolution: "REFUND",
    requestedAt: r.requestedAt,
    returnRequired: r.status === "REQUESTED" ? null : true,
    returnDeadline: r.returnDeadline,
    ...(r.returnWarehouseName ? { returnWarehouseName: r.returnWarehouseName } : {}),
    ...(r.returnWarehouseAddress ? { returnWarehouseAddress: r.returnWarehouseAddress } : {}),
    rejectionReason: r.rejectionReason,
    receivedAt: r.receivedAt,
    closedAt: r.closedAt,
    currency: "VND",
    refundedAmount: refunded,
    offsetAmount: refunded === null ? null : 0,
    lines: r.lines.map((l) => ({
      id: l.id,
      orderLineId: l.orderLineId,
      sku: l.sku,
      requestedQuantity: l.requestedQuantity,
      approvedQuantity: l.approvedQuantity,
      receivedQuantity: l.receivedQuantity,
      refundQuantity: l.refundQuantity,
      refundAmount: l.refundQuantity > 0 ? money(l) : null,
      ...(l.productName ? { productName: l.productName } : {}),
      ...(l.variantName ? { variantName: l.variantName } : {}),
    })),
    discrepancies: [],
    evidence: r.evidence.map((e) => ({ ...e, thumbnailUrl: null })),
    history: r.history,
    receiptDraftOpen: r.receiptDraftOpen ?? false,
    custodyChoice: r.custodyChoice ?? null,
    refusalReason: r.refusalReason ?? null,
    version: r.version,
  };
}

/** BE `decidedAt` (HOP-DONG-API-B §B3): when Sales approved or rejected it, the first step out of REQUESTED. */
const decidedAtOf = (r: MockReturn) =>
  r.history.find((h) => h.status !== "REQUESTED")?.occurredAt ?? null;

function toRow(r: MockReturn) {
  const c = toCustomer(r);
  return {
    id: r.id,
    rmaNumber: r.rmaNumber,
    orderId: r.orderId,
    orderNumber: r.orderNumber,
    ...(r.shipmentId ? { shipmentId: r.shipmentId } : {}),
    customerId: r.customerId,
    status: r.status,
    reasonCode: r.reasonCode,
    requestedResolution: "REFUND",
    channel: "PORTAL",
    requestedAt: r.requestedAt,
    decidedAt: decidedAtOf(r),
    returnDeadline: r.returnDeadline,
    ...(r.returnWarehouseName ? { returnWarehouseName: r.returnWarehouseName } : {}),
    ...(r.returnWarehouseAddress ? { returnWarehouseAddress: r.returnWarehouseAddress } : {}),
    settlementAmount: c.refundedAmount,
    refundedAmount: c.refundedAmount,
    offsetAmount: c.offsetAmount,
    currency: "VND",
    vatAdjustmentRequired: false,
    closedAt: r.closedAt,
    receiptDraftOpen: c.receiptDraftOpen,
    // Audit r2 money L-6 (BE r3c): the code only, and on the customer's list only once the return is RESOLVED
    refusalReason: r.status === "RESOLVED" ? (r.refusalReason ?? null) : null,
    version: r.version,
  };
}

const toInt = (value: unknown, fallback: number) => {
  const n = typeof value === "string" ? Number(value) : typeof value === "number" ? value : NaN;
  return Number.isInteger(n) ? n : fallback;
};

const asList = (value: unknown): string[] =>
  Array.isArray(value) ? value.map(String) : typeof value === "string" ? [value] : [];

export function createMockReturnBook(
  customerId: string,
  orderOf: (orderId: string) => Readonly<MockOrder> | undefined,
  seed: MockReturn[] = [],
  now: () => Date = () => new Date(),
) {
  const returns = seed.map((r) => structuredClone(r));
  let sequence = 1;
  const nextId = (prefix: string) =>
    `${prefix}-0000-4000-8000-${(0xa000 + sequence++).toString(16).padStart(12, "0")}`;
  const own = (id: string) => returns.find((r) => r.id === id && r.customerId === customerId);
  const missing = () => fail(404, "RETURN_REQUEST_NOT_FOUND", "No return request");
  /** Signed uploads of claim photos (BE `StagedUploads`), by uploadId. */
  const uploads = new Map<
    string,
    { returnId: string; name: string; received: boolean; attached: boolean }
  >();
  /** BE `ReturnRequest.requireEvidenceAllowed` for a CLAIM photo. */
  const refuseEvidence = (r: MockReturn): MockResult | null => {
    if (r.status !== "REQUESTED" && r.status !== "AWAITING_RETURN")
      return fail(
        409,
        "RETURN_INVALID_TRANSITION",
        "Photos only while REQUESTED or AWAITING_RETURN",
      );
    if (r.evidence.length >= MAX_EVIDENCE)
      return fail(409, "RETURN_EVIDENCE_LIMIT_REACHED", "Too many photos");
    return null;
  };
  const move = (r: MockReturn, status: Status) => {
    r.status = status;
    r.version += 1;
    r.history.push({ status, occurredAt: now().toISOString() });
  };
  /** What the order's returns hold, line by line, for the order book's shipments. */
  const claimsOf = (orderId: string): MockReturnClaim[] =>
    returns
      .filter((r) => r.orderId === orderId)
      .flatMap((r) =>
        r.lines.map((l) => ({
          shipmentId: r.shipmentId,
          orderLineId: l.orderLineId,
          units: claimed(l, r.status),
          open: OPEN.includes(r.status),
        })),
      );

  return {
    claimsOf,

    /** GET /returns/me?status=&orderId=&sort=&page=&size= (sort: newest request first, or `decidedAt,asc|desc`) */
    mine(query: Record<string, unknown> = {}): MockResult {
      const page = toInt(query.page, 0);
      const size = toInt(query.size, 20);
      if (page < 0 || size < 1 || size > 200)
        return fail(400, "UNSUPPORTED_PARAMETER", "page/size out of range");
      const statuses = asList(query.status);
      const items = returns
        .filter((r) => r.customerId === customerId)
        .filter((r) => !query.orderId || r.orderId === query.orderId)
        .filter((r) => statuses.length === 0 || statuses.includes(r.status))
        .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
      const [sortField, sortDirection] = String(query.sort ?? "").split(",");
      if (sortField === "decidedAt") {
        const sign = sortDirection === "desc" ? -1 : 1;
        items.sort((a, b) => sign * (decidedAtOf(a) ?? "").localeCompare(decidedAtOf(b) ?? ""));
      } else if (sortField) {
        return fail(400, "UNSUPPORTED_PARAMETER", "sort must be decidedAt");
      }
      const totalPages = Math.ceil(items.length / size);
      return ok({
        items: items.slice(page * size, (page + 1) * size).map(toRow),
        page,
        size,
        totalElements: items.length,
        totalPages,
        hasNext: page + 1 < totalPages,
        hasPrevious: page > 0,
      });
    },

    /** GET /returns/me/{id} */
    one(id: string): MockResult {
      const r = own(id);
      return r ? ok(toCustomer(r)) : missing();
    },

    /** POST /orders/{orderId}/returns */
    open(orderId: string, body: Record<string, unknown> = {}): MockResult {
      const order = orderOf(orderId);
      if (!order) return fail(404, "NOT_FOUND", `No order ${orderId}`);
      const requestId = String(body.requestId ?? "");
      const replay = returns.find((r) => r.requestId === requestId);
      if (replay) {
        return replay.orderId === orderId
          ? ok(toCustomer(replay), 201)
          : fail(422, "IDEMPOTENCY_KEY_REUSED", "requestId used on another order");
      }
      const reason = String(body.reasonCode ?? "");
      if (!PORTAL_REASONS.includes(reason))
        return fail(400, "VALIDATION_FAILED", "reasonCode is required");
      if (reason === "SHORT_DELIVERY")
        return fail(
          409,
          "RETURN_REASON_NOT_ACCEPTED",
          "A short delivery has no goods to send back",
        );
      if (order.status === "CANCELLED") return fail(409, "ORDER_CANCELLED", "Order cancelled");
      if (order.status !== "DELIVERED" && order.status !== "COMPLETED")
        return fail(409, "RETURN_ORDER_NOT_DELIVERED", "Order not delivered");
      // WF-05 TH-1: a return is against one delivered shipment, named when there were several.
      const arrived = (order.shipments ?? []).filter(
        (s) => s.status === "DELIVERED" && s.outcomeAt,
      );
      const named = typeof body.shipmentId === "string" ? body.shipmentId : undefined;
      if (!named && arrived.length > 1)
        return fail(422, "RETURN_SHIPMENT_REQUIRED", "Name the delivery the goods came on");
      const shipment = named ? arrived.find((s) => s.shipmentId === named) : arrived[0];
      if (named && !shipment)
        return fail(409, "RETURN_SHIPMENT_NOT_DELIVERED", "This shipment has not been delivered");
      const delivered = shipment?.outcomeAt ?? deliveredAt(order);
      if (
        order.status === "COMPLETED" ||
        (delivered && endOfVnDays(delivered, WINDOW_DAYS).getTime() <= now().getTime())
      )
        return fail(409, "RETURN_WINDOW_CLOSED", "The return window has closed");
      const shipmentId = shipment?.shipmentId ?? null;
      const description = typeof body.description === "string" ? body.description.trim() : "";
      if (reason === "OTHER" && !description)
        return fail(400, "VALIDATION_FAILED", "A return for OTHER must describe the problem");
      const claims = Array.isArray(body.lines) ? (body.lines as Record<string, unknown>[]) : [];
      if (claims.length === 0)
        return fail(409, "RETURN_QUANTITIES_INVALID", "A return claims at least one line");

      const others = returns.filter((r) => r.orderId === orderId);
      const holds = claimsOf(orderId);
      const lines: MockReturnLine[] = [];
      for (const claim of claims) {
        const line = order.lines.find((l) => l.lineId === claim.orderLineId);
        const quantity = toInt(claim.quantity, 0);
        if (!line || quantity < 1 || lines.some((l) => l.orderLineId === line.lineId))
          return fail(409, "RETURN_QUANTITIES_INVALID", "Invalid line or quantity");
        if (
          others.some(
            (r) =>
              r.shipmentId === shipmentId &&
              OPEN.includes(r.status) &&
              r.lines.some((l) => l.orderLineId === line.lineId),
          )
        )
          return fail(409, "RETURN_LINE_ALREADY_OPEN", `${line.sku} already has an open return`);
        const held = others.reduce(
          (sum, r) =>
            sum +
            r.lines
              .filter((l) => l.orderLineId === line.lineId)
              .reduce((s, l) => s + claimed(l, r.status), 0),
          0,
        );
        // Against a shipment: what it brought of the line, less its other returns (BE TH-1).
        const left = shipment
          ? mockShipmentReturnable(order, shipment, line.lineId, holds).max
          : line.quantity - held;
        if (quantity > left)
          return fail(409, "RETURN_QUANTITY_EXCEEDED", `${line.sku}: too many units`);
        const customPrinted = !!line.designSnapshotId;
        if (customPrinted && !NAMED_FAULT.includes(reason))
          return fail(
            409,
            "RETURN_CUSTOM_ITEM_NOT_DEFECTIVE",
            `${line.sku} was printed to a design`,
          );
        lines.push({
          id: nextId("7e7a1111"),
          orderLineId: line.lineId,
          sku: line.sku,
          customPrinted,
          unitPrice: line.unitPrice,
          requestedQuantity: quantity,
          approvedQuantity: null,
          receivedQuantity: null,
          refundQuantity: 0,
          productName: line.productName ?? null,
          variantName: line.variantName ?? null,
        });
      }
      if (reason === "CHANGED_MIND")
        return fail(409, "RETURN_REASON_NOT_ACCEPTED", "Not a change of mind");

      const at = now().toISOString();
      const created: MockReturn = {
        id: nextId("7e7a0000"),
        rmaNumber: `RMA-${at.slice(0, 10).replaceAll("-", "")}-${String(sequence).padStart(4, "0")}`,
        requestId,
        orderId,
        orderNumber: order.orderNumber,
        shipmentId,
        customerId,
        status: "REQUESTED",
        reasonCode: reason,
        description: description || null,
        requestedAt: at,
        returnDeadline: null,
        rejectionReason: null,
        receivedAt: null,
        closedAt: null,
        lines,
        evidence: [],
        history: [{ status: "REQUESTED", occurredAt: at }],
        version: 0,
      };
      returns.push(created);
      return ok(toCustomer(created), 201);
    },

    /** POST /returns/{id}/evidence (multipart; the mock does not read the file). */
    addEvidence(id: string, name = "photo.jpg"): MockResult {
      const r = own(id);
      if (!r) return missing();
      const refused = refuseEvidence(r);
      if (refused) return refused;
      r.evidence.push({
        id: nextId("e71d0000"),
        stage: "CLAIM",
        originalName: name,
        uploadedAt: now().toISOString(),
      });
      r.version += 1;
      return ok(toCustomer(r), 201);
    },

    /**
     * POST /returns/{id}/evidence/uploads (BE `UploadSlotRequest` → `UploadSlot`): the same checks as
     * the photo itself, then a slot whose URL is the mock's own storage route.
     */
    beginUpload(id: string, body: unknown): MockResult {
      const r = own(id);
      if (!r) return missing();
      const refused = refuseEvidence(r);
      if (refused) return refused;
      const declared = (body ?? {}) as Record<string, unknown>;
      const type = typeof declared.contentType === "string" ? declared.contentType : "";
      const size = typeof declared.sizeBytes === "number" ? declared.sizeBytes : 0;
      const name = typeof declared.fileName === "string" ? declared.fileName.trim() : "";
      const sha = typeof declared.sha256 === "string" ? declared.sha256 : "";
      if (!EVIDENCE_TYPES.includes(type))
        return fail(415, "UNSUPPORTED_MEDIA_TYPE", "JPEG, PNG or WebP only");
      if (size <= 0 || size > EVIDENCE_MAX_BYTES)
        return fail(413, "PAYLOAD_TOO_LARGE", "At most 15 MB");
      if (!name || !/^[0-9a-f]{64}$/.test(sha))
        return fail(400, "VALIDATION_FAILED", "fileName and a lower-case hex sha256 are required");
      const uploadId = nextId("a91d0000");
      uploads.set(uploadId, { returnId: id, name, received: false, attached: false });
      return ok(
        {
          uploadId,
          method: "PUT",
          url: `/__mock-storage/${uploadId}`,
          headers: { "Content-Type": type },
          expiresAt: new Date(now().getTime() + 15 * 60_000).toISOString(),
        },
        201,
      );
    },

    /** PUT /__mock-storage/{uploadId}: the object store taking the bytes of a slot. */
    receiveUpload(uploadId: string): MockResult {
      const upload = uploads.get(uploadId);
      if (!upload) return fail(403, "FORBIDDEN", "No such signed upload");
      upload.received = true;
      return { status: 200, data: "" };
    },

    /**
     * POST /returns/{id}/evidence `{uploadId}`: keeps an uploaded photo; the same uploadId again
     * answers with the return it was kept on (BE `addUploadedEvidence`).
     */
    attachUpload(id: string, body: unknown): MockResult {
      const r = own(id);
      if (!r) return missing();
      const uploadId = String((body as { uploadId?: unknown } | null)?.uploadId ?? "");
      const upload = uploads.get(uploadId);
      if (!upload || upload.returnId !== id) return fail(404, "NOT_FOUND", "No upload");
      if (upload.attached) return ok(toCustomer(r), 201);
      if (!upload.received)
        return fail(400, "VALIDATION_FAILED", `Upload ${uploadId} has not been received`);
      const refused = refuseEvidence(r);
      if (refused) return refused;
      upload.attached = true;
      r.evidence.push({
        id: nextId("e71d0000"),
        stage: "CLAIM",
        originalName: upload.name,
        uploadedAt: now().toISOString(),
      });
      r.version += 1;
      return ok(toCustomer(r), 201);
    },

    /** GET /returns/{id}/evidence/{evidenceId}/download-url */
    evidenceLink(id: string, evidenceId: string): MockResult {
      const r = own(id);
      if (!r || !r.evidence.some((e) => e.id === evidenceId)) return missing();
      return ok({ url: "/stockflowcommerce-icon.svg" });
    },

    /** POST /returns/{id}/cancellation */
    cancel(id: string): MockResult {
      const r = own(id);
      if (!r) return missing();
      if (r.status !== "REQUESTED" && r.status !== "AWAITING_RETURN")
        return fail(409, "RETURN_INVALID_TRANSITION", "Goods are back already");
      // WF-05 TH-3: a parcel already in the warehouse keeps the return (Sales mark the goods complete).
      if (r.receivedAt || r.lines.some((l) => (l.receivedQuantity ?? 0) > 0))
        return fail(
          409,
          "RETURN_GOODS_PARTLY_RECEIVED",
          "Some goods of this return are already back",
        );
      // WF-05 BE-23: the warehouse is counting a parcel on a draft receipt.
      if (r.receiptDraftOpen)
        return fail(409, "RETURN_RECEIPT_DRAFT_OPEN", "A parcel of this return is being counted");
      move(r, "CANCELLED");
      r.closedAt = now().toISOString();
      return ok(toCustomer(r));
    },

    /** Test hook: the warehouse opens a draft receipt and counts a parcel of an approved return. */
    countParcel(id: string) {
      const r = own(id);
      if (!r || r.status !== "AWAITING_RETURN") return;
      r.receiptDraftOpen = true;
      r.version += 1;
    },

    /** Test hook: one parcel of an approved return reached the warehouse; it stays AWAITING_RETURN. */
    receiveParcel(id: string, units = 1) {
      const r = own(id);
      const line = r?.lines[0];
      if (!r || !line || r.status !== "AWAITING_RETURN") return;
      line.receivedQuantity = (line.receivedQuantity ?? 0) + units;
      r.receivedAt = now().toISOString();
      r.version += 1;
    },

    /** Test hook: Sales approve in full (REQUESTED → AWAITING_RETURN). */
    approve(id: string) {
      const r = own(id);
      if (!r || r.status !== "REQUESTED") return;
      for (const line of r.lines) line.approvedQuantity = line.requestedQuantity;
      r.returnDeadline = endOfVnDays(now().toISOString(), DEADLINE_DAYS).toISOString();
      move(r, "AWAITING_RETURN");
    },
  };
}

export type MockReturnBook = ReturnType<typeof createMockReturnBook>;

/**
 * Two returns of the seeded orders so the screens have something to show: one waiting for its
 * goods on the DELIVERED order, one refunded on the RETURNED order. Seeded dates are in the past,
 * so the window of every seeded order is closed and new returns are refused (as the BE would).
 */
export function seedMockReturns(
  customerId: string,
  orderOf: (orderId: string) => Readonly<MockOrder> | undefined,
  orderIds: { awaiting: string; resolved: string },
): MockReturn[] {
  const make = (
    orderId: string,
    n: number,
    status: Status,
    reasonCode: string,
  ): MockReturn | undefined => {
    const order = orderOf(orderId);
    const line = order?.lines[0];
    const delivered = order && deliveredAt(order);
    if (!order || !line || !delivered) return undefined;
    const at = (days: number) => new Date(Date.parse(delivered) + days * DAY).toISOString();
    const resolved = status === "RESOLVED";
    const shipment = order.shipments?.find((s) => s.lines.some((l) => l.lineId === line.lineId));
    return {
      id: `7e7a0000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`,
      rmaNumber: `RMA-${delivered.slice(0, 10).replaceAll("-", "")}-${String(n).padStart(4, "0")}`,
      requestId: `7e7a9999-0000-4000-8000-${n.toString(16).padStart(12, "0")}`,
      orderId,
      orderNumber: order.orderNumber,
      shipmentId: shipment?.shipmentId ?? null,
      customerId,
      status,
      reasonCode,
      description: resolved ? "Bản in bị lem ở mặt sau." : "Thùng bị móp, 1 cái vỡ.",
      requestedAt: at(1),
      returnDeadline: at(16),
      returnWarehouseName: "Kho Bình Dương",
      returnWarehouseAddress: "12 Đại lộ Bình Dương, Bình Dương",
      rejectionReason: null,
      receivedAt: resolved ? at(4) : null,
      closedAt: resolved ? at(6) : null,
      lines: [
        {
          id: `7e7a1111-0000-4000-8000-${n.toString(16).padStart(12, "0")}`,
          orderLineId: line.lineId,
          sku: line.sku,
          customPrinted: !!line.designSnapshotId,
          unitPrice: line.unitPrice,
          requestedQuantity: 1,
          approvedQuantity: 1,
          receivedQuantity: resolved ? 1 : null,
          refundQuantity: resolved ? 1 : 0,
        },
      ],
      evidence: [
        {
          id: `e71d0000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`,
          stage: "CLAIM",
          originalName: "anh-loi.jpg",
          uploadedAt: at(1),
        },
      ],
      history: resolved
        ? (
            ["REQUESTED", "AWAITING_RETURN", "RECEIVED", "SETTLEMENT_PENDING", "RESOLVED"] as const
          ).map((s, i) => ({ status: s, occurredAt: at(1 + i) }))
        : [
            { status: "REQUESTED", occurredAt: at(1) },
            { status: "AWAITING_RETURN", occurredAt: at(2) },
          ],
      version: resolved ? 4 : 1,
    };
  };
  return [
    make(orderIds.awaiting, 1, "AWAITING_RETURN", "DAMAGED_IN_TRANSIT"),
    make(orderIds.resolved, 2, "RESOLVED", "PRINT_DEFECT"),
  ].filter((r): r is MockReturn => r !== undefined);
}
