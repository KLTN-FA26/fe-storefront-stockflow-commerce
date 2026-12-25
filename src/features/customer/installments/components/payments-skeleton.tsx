import { TransferSkeleton } from "@/components/storefront/transfer-paper";
import { cn } from "@/lib/cn";

import { OrderGroupsSkeleton } from "../../shared/order-group";
import { sheet } from "../../shared/sheet";
import { MoneyFrame } from "./money-frame";
import { slipPlace } from "./payment-slip";

const bar = "bg-bg-muted block rounded-[var(--r-sm)]";
const beat = "animate-pulse motion-reduce:animate-none";

/** The transfer slip, blank, where it will lie. */
export function SlipSkeleton() {
  return (
    <div
      aria-hidden="true"
      {...sheet}
      className={cn(
        slipPlace,
        "bg-bg-surface text-note @container px-6 pt-5 pb-5 shadow-[var(--sh-leaf)]",
      )}
    >
      <div className={cn(beat, "flex items-center gap-4")}>
        <span className={cn(bar, "h-18 w-15 shrink-0")} />
        <span className="space-y-2">
          <span className={cn(bar, "h-6 w-48")} />
          <span className={cn(bar, "h-4 w-36")} />
        </span>
      </div>
      <TransferSkeleton />
    </div>
  );
}

/** The heading and the first orders, where they will stand. */
export function PaymentsListSkeleton() {
  return (
    <div className="@container">
      <span className={cn(bar, beat, "mt-0.5 mb-7 h-7 w-80")} />
      <OrderGroupsSkeleton label="Đang tải các đợt thanh toán" />
    </div>
  );
}

/** The whole page before its code has read the address. */
export function PaymentsSkeleton() {
  return (
    <MoneyFrame aside={<SlipSkeleton />}>
      <PaymentsListSkeleton />
    </MoneyFrame>
  );
}
