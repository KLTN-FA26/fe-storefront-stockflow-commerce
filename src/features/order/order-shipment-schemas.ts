import { z } from "zod";

import { beId } from "@/lib/validation/primitives";
import { tolerantEnum } from "@/lib/validation/tolerant-enum";

import {
  cancellationReasonCodeSchema,
  instantSchema,
  deliveryFailureReasonSchema,
} from "./order-line-schemas";
import {
  orderStatusSchema,
  orderStatusGroupSchema,
  deliveryModeSchema,
} from "./order-status-schemas";

/**
 * What one shipment carried of an order line (BE CustomerOrderShipmentLine, WF-05 TH-1).
 * `returnableQuantity` is the most a return opened now against this shipment may claim — the bound
 * the BE enforces (RETURN_QUANTITY_EXCEEDED); 0 when none can be claimed now (not delivered, window
 * closed, a return of the line already open on this shipment, every unit claimed).
 */
export const orderShipmentLineDtoSchema = z.object({
  orderLineId: beId(),
  sku: z.string().nullish(),
  quantity: z.number().int().nonnegative(),
  returnableQuantity: z.number().int().nonnegative(),
  // As on the order's lines[]: the return form names what it returns without a lookup.
  productName: z.string().nullish(),
  variantName: z.string().nullish(),
});

/**
 * One handed-over shipment of the order detail (BE CustomerOrderShipment, G4-2a): HANDED_OVER,
 * DELIVERED, DELIVERY_FAILED or RETURNED. `shipmentId` (BE PR #369, WF-05 TH-1) is what a return on
 * an order delivered in several shipments must name; null only for the one shipment the BE makes up
 * from the order's milestones. Every field but the status may be absent (NON_NULL, older BE).
 */
export const orderShipmentDtoSchema = z.object({
  shipmentId: beId().nullish(),
  shipmentCode: z.string().nullish(),
  status: z.string(),
  packageCount: z.number().int().nullish(),
  carrierName: z.string().nullish(),
  handedOverAt: instantSchema.nullish(),
  // When staff recorded the latest outcome; the return window of a DELIVERED shipment runs from it.
  outcomeAt: instantSchema.nullish(),
  // Set once a delivery failed; kept after a retry delivered it.
  failureReason: deliveryFailureReasonSchema.nullish(),
  deliveryMode: deliveryModeSchema.nullish(),
  // What it carried, line by line (for an order that left as a whole: the order's lines). Absent
  // on an older BE: the return form then bounds each line by the whole order.
  lines: z.array(orderShipmentLineDtoSchema).nullish(),
});

/**
 * BE fulfillment OrderShippingTracking (GET /fulfillment/orders/me/{orderId}/vehicles, kltn-docs 17
 * BR-27 / §5.2): one entry per vehicle that left with goods of the order. NON_NULL drops absent
 * fields (a carrier without a waybill yet, a vehicle without a plate). Never the driver, the waybill
 * files or the proof of delivery. Milestone and shipment status are strings the carrier / warehouse
 * set; a value newer than this FE falls back to "UNKNOWN" instead of failing the page.
 */
// Part 4 contract (kltn-docs 09 §4.5, 17 BR-27): the driver taps DEPARTED ("Xe đã rời kho") and ARRIVED per shipment
// ("Đã tới nơi", with the shipment's code) on the app. RETURNED is the trip's own "back at the warehouse": the BE never sends it
// to the customer and `customerMilestones` drops it if it ever does. Old trips (BE #569) keep PICKED_UP / IN_TRANSIT, typed by
// the Warehouse Manager. Other values read as "UNKNOWN".
export const VEHICLE_MILESTONES = [
  "DEPARTED",
  "ARRIVED",
  "RETURNED",
  "PICKED_UP",
  "IN_TRANSIT",
] as const;

export const VEHICLE_SHIPMENT_STATUSES = [
  "READY_TO_DISPATCH",
  "HANDED_OVER",
  "DELIVERED",
  // Part 5 (kltn-docs 09 §5.1): delivered, but some cartons were refused (by the contract's criteria) or missing
  "DELIVERED_WITH_EXCEPTIONS",
  "DELIVERY_FAILED",
  "RETURNED",
  "CANCELLED",
] as const;

export const vehicleMilestoneDtoSchema = z.object({
  milestone: tolerantEnum(VEHICLE_MILESTONES),
  at: instantSchema,
  // ARRIVED only: which shipment of this order reached its stop.
  shipmentCode: z.string().nullish(),
});

export const vehicleShipmentDtoSchema = z.object({
  shipmentCode: z.string().min(1),
  status: tolerantEnum(VEHICLE_SHIPMENT_STATUSES),
  outcomeAt: instantSchema.nullish(),
  // Part 5: cartons the customer took / did not take (refused + missing) once the shipment has a result. Never the proof of
  // delivery, photos or transport incidents (kltn-docs 09 §2).
  receivedCartons: z.number().int().nonnegative().nullish(),
  notReceivedCartons: z.number().int().nonnegative().nullish(),
});

export const orderVehicleDtoSchema = z.object({
  // The trip code (kltn-docs 09 BR-24) — what the customer quotes when asking about the delivery.
  loadCode: z.string().min(1),
  carrierName: z.string().nullish(),
  // Old trips only (an outside carrier's waybill); a trip of the company's own vehicles has none.
  waybillNo: z.string().nullish(),
  vehiclePlate: z.string().nullish(),
  handedOverAt: instantSchema.nullish(),
  milestones: z.array(vehicleMilestoneDtoSchema).nullish(),
  shipments: z.array(vehicleShipmentDtoSchema).nullish(),
});

export const orderVehiclesDtoSchema = z.array(orderVehicleDtoSchema);

export const orderTimelineEntryDtoSchema = z.object({
  status: orderStatusSchema,
  statusGroup: orderStatusGroupSchema,
  occurredAt: instantSchema,
  // Set only on the cancellation step.
  reasonCode: cancellationReasonCodeSchema.nullish(),
});

/**
 * BE CancellationRequestStatus. PENDING until Sales decide; EXPIRED is closed by the system (no
 * decider) because the order was packed, handed over, delivered or cancelled first (BE PR #144).
 */
export const CANCELLATION_REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "EXPIRED",
] as const;

export const cancellationRequestStatusSchema = tolerantEnum(CANCELLATION_REQUEST_STATUSES);

/** The order detail's `cancellationRequest` (CustomerOrderDetailResponse): the latest request and its decision. */
export const cancellationRequestDtoSchema = z.object({
  status: cancellationRequestStatusSchema,
  reasonCode: cancellationReasonCodeSchema.nullish(),
  // What the customer wrote.
  note: z.string().nullish(),
  requestedAt: instantSchema,
  // Set once Sales decided (or the system closed it).
  decidedAt: instantSchema.nullish(),
  // What Sales answered. For EXPIRED it is English system text: never shown, labels.ts explains instead.
  decisionNote: z.string().nullish(),
});

/**
 * What the customer may do with the order now (BE CustomerOrderAllowedActions): cancel at once, or ask
 * Sales to cancel. Ordering again is a conversation with Sales, not an action on the order (13 §3).
 */
export const orderAllowedActionsDtoSchema = z.object({
  cancel: z.boolean().catch(false),
  requestCancellation: z.boolean().catch(false),
});
