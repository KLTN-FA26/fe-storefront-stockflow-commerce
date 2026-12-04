import { cn } from "@/lib/cn";
import {
  Archive,
  BadgeCheck,
  CircleCheck,
  CircleX,
  CreditCard,
  Factory,
  FileSignature,
  Hourglass,
  Package,
  PackageCheck,
  PackageMinus,
  PackageSearch,
  PauseCircle,
  RotateCcw,
  Truck,
  Undo2,
  type LucideIcon,
} from "lucide-react";

import { HOLD_REASON_LABEL } from "../labels";
import { ORDER_DISPLAY_META, type OrderDisplayGroup, type ProgressStep } from "../lifecycle";
import type { HoldReason } from "../types";
import { ORDER_TONE_CLASSES } from "./order-status-badge";
import { OrderStepper } from "./order-stepper";

const GROUP_ICON: Record<OrderDisplayGroup, LucideIcon> = {
  CONTRACT_UPDATING: FileSignature,
  AWAITING_CONTRACT: FileSignature,
  AWAITING_STOCK: PackageSearch,
  AWAITING_PAYMENT: CreditCard,
  UNDER_REVIEW: PauseCircle,
  CONFIRMED: BadgeCheck,
  IN_PRODUCTION: Factory,
  PREPARING: Package,
  SHIPPING: Truck,
  DELIVERED: CircleCheck,
  RETURN_REQUESTED: RotateCcw,
  COMPLETED: PackageCheck,
  CLOSED: Archive,
  CANCELLED: CircleX,
  RETURNED: Undo2,
  PARTIALLY_RETURNED: PackageMinus,
  UNKNOWN: Hourglass,
};

/**
 * One place that says where the order is, what the customer does next (SF-UX-29) and how far it has
 * come, replacing badge + progress bar.
 */
export function OrderStatusHero({
  group,
  holdReason,
  waitingHint,
  progress,
  action,
}: {
  /** `displayGroup(order)`: the status group, or COMPLETED. */
  group: OrderDisplayGroup;
  waitingHint?: string | null | undefined;
  /** Why an ON_HOLD order waits (BE holdReasonPublic); replaces the generic hint. */
  holdReason?: HoldReason | null | undefined;
  /** `orderProgress(...)`; null leaves the stepper out. */
  progress: readonly ProgressStep[] | null;
  /** The state's own next step (sign, pay), when there is one. */
  action?: React.ReactNode;
}) {
  const { label, tone, hint } = ORDER_DISPLAY_META[group];
  const Icon = GROUP_ICON[group];
  // The CONTRACT_UPDATING title says it all on the detail page; the list keeps its short hint.
  const description =
    waitingHint ??
    (holdReason ? HOLD_REASON_LABEL[holdReason] : group === "CONTRACT_UPDATING" ? null : hint);

  return (
    <section
      aria-labelledby="order-status-heading"
      className="bg-bg-surface border-border-default space-y-5 rounded-[var(--r-lg)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]"
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-full",
            ORDER_TONE_CLASSES[tone],
          )}
        >
          <Icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 id="order-status-heading" className="font-display text-ink-primary text-lg font-bold">
            {label}
          </h2>
          {description ? <p className="text-ink-secondary mt-0.5 text-sm">{description}</p> : null}
        </div>
      </div>
      {action}
      {progress !== null && <OrderStepper steps={progress} />}
    </section>
  );
}
