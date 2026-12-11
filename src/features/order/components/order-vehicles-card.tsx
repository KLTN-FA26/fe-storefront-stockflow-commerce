"use client";

import { Alert, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";

import { describeError } from "../errors";
import { useOrderVehicles } from "../queries";
import { orderHasSeveralShipments } from "../selectors";
import { VehicleItem } from "./order-vehicle-item";

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";

/**
 * Delivery tracking, vehicle by vehicle. Loads on its own so a failure here never hides the order:
 * while loading a skeleton, on error a retryable notice, and with no vehicle yet (nothing handed
 * over) the card is not shown at all.
 */
export function OrderVehiclesCard({ orderId }: { orderId: string }) {
  const { data, isPending, error, refetch, isFetching } = useOrderVehicles(orderId);

  if (isPending && !error) {
    return (
      <div role="status" aria-label="Đang tải thông tin vận chuyển" className={CARD}>
        <Skeleton className="h-5 w-40" />
        <Skeleton className="mt-3 h-16 w-full" />
      </div>
    );
  }
  if (!data) {
    return (
      <section className={`${CARD} space-y-3`} aria-labelledby="order-vehicles-heading">
        <h2
          id="order-vehicles-heading"
          className="font-display text-ink-primary text-base font-semibold"
        >
          Theo dõi giao hàng
        </h2>
        <Alert tone="warning" title="Chưa tải được thông tin vận chuyển">
          {describeError(error)}
        </Alert>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 rounded-[var(--r-md)] px-4"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          {isFetching ? "Đang thử lại..." : "Thử lại"}
        </Button>
      </section>
    );
  }
  if (data.length === 0) return null;
  const several = orderHasSeveralShipments(data);

  return (
    <section className={`${CARD} space-y-3`} aria-labelledby="order-vehicles-heading">
      <h2
        id="order-vehicles-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        Theo dõi giao hàng
      </h2>
      <ul className="space-y-3">
        {data.map((vehicle, index) => (
          <VehicleItem
            key={vehicle.loadCode}
            vehicle={vehicle}
            index={index}
            withShipmentCode={several}
          />
        ))}
      </ul>
    </section>
  );
}
