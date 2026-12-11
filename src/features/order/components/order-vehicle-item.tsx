import { Truck } from "lucide-react";

import { formatDateTime } from "@/lib/format/date";

import {
  VEHICLE_MILESTONE_LABEL,
  VEHICLE_SHIPMENT_STATUS_LABEL,
  vehicleCartonsLabel,
} from "../labels";
import { customerMilestones } from "../selectors";
import type { CustomerVehicleMilestone } from "../selectors";
import type { OrderVehicle } from "../types";

function Field({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div className="flex flex-wrap gap-x-2 text-sm">
      <dt className="text-ink-secondary">{label}:</dt>
      <dd className="text-ink-primary font-medium tabular-nums">{value || "Đang cập nhật"}</dd>
    </div>
  );
}

/** "Đã tới nơi · SH-0002" when the order has several shipments, else the milestone alone. */
function milestoneLabel(m: CustomerVehicleMilestone, withShipment: boolean): string {
  const label = VEHICLE_MILESTONE_LABEL[m.milestone];
  return withShipment && m.shipmentCode ? `${label} · ${m.shipmentCode}` : label;
}

/**
 * One vehicle: trip code, plate (an old trip also its carrier and waybill), then its journey — "Xe đã rời kho", "Đã tới nơi"
 * — and the shipments on it (kltn-docs 17 §5.2, BR-27); a shipment delivered with exceptions says how many cartons were taken and
 * not taken (Part 5). The trip's "back at the warehouse", proof of delivery, photos and transport incidents are never shown (09 §2).
 */
export function VehicleItem({
  vehicle,
  index,
  withShipmentCode = false,
}: {
  vehicle: OrderVehicle;
  index: number;
  /** Name the shipment on "Đã tới nơi" (the order travels as several shipments). */
  withShipmentCode?: boolean;
}) {
  const milestones = customerMilestones(vehicle);
  const shipments = vehicle.shipments ?? [];
  return (
    <li className="border-border-default space-y-3 border-t pt-3 first:border-t-0 first:pt-0">
      <div className="flex items-center gap-2">
        <Truck aria-hidden className="text-ink-tertiary size-5 shrink-0" />
        <p className="text-ink-primary text-sm font-semibold">Xe {index + 1}</p>
        {vehicle.handedOverAt ? (
          <time className="text-ink-tertiary ml-auto text-xs" dateTime={vehicle.handedOverAt}>
            Bàn giao {formatDateTime(vehicle.handedOverAt)}
          </time>
        ) : null}
      </div>
      <dl className="space-y-1">
        <Field label="Mã chuyến" value={vehicle.loadCode} />
        {vehicle.carrierName ? <Field label="Hãng vận chuyển" value={vehicle.carrierName} /> : null}
        {vehicle.waybillNo ? <Field label="Mã vận đơn" value={vehicle.waybillNo} /> : null}
        <Field label="Biển số xe" value={vehicle.vehiclePlate} />
      </dl>
      {milestones.length > 0 ? (
        <ol aria-label="Hành trình" className="space-y-1">
          {milestones.map((m, i) => (
            <li key={`${m.milestone}-${m.at}-${i}`} className="flex flex-wrap gap-x-2 text-sm">
              <span className="text-ink-primary font-medium">
                {milestoneLabel(m, withShipmentCode)}
              </span>
              <time className="text-ink-tertiary text-xs" dateTime={m.at}>
                {formatDateTime(m.at)}
              </time>
            </li>
          ))}
        </ol>
      ) : null}
      {shipments.length > 0 ? (
        <ul aria-label="Các lô hàng trên xe" className="space-y-1">
          {shipments.map((s) => (
            <li key={s.shipmentCode} className="flex flex-wrap gap-x-2 text-sm">
              <span className="text-ink-secondary font-mono">{s.shipmentCode}</span>
              <span className="text-ink-primary">{VEHICLE_SHIPMENT_STATUS_LABEL[s.status]}</span>
              {s.status === "DELIVERED_WITH_EXCEPTIONS" &&
              s.receivedCartons != null &&
              s.notReceivedCartons != null ? (
                <span className="text-ink-secondary">
                  ({vehicleCartonsLabel(s.receivedCartons, s.notReceivedCartons)})
                </span>
              ) : null}
              {s.outcomeAt ? (
                <time className="text-ink-tertiary text-xs" dateTime={s.outcomeAt}>
                  {formatDateTime(s.outcomeAt)}
                </time>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}
