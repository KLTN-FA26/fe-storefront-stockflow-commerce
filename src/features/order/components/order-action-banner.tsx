"use client";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import type { Contract } from "../contract-schemas";
import type { Order } from "../types";
import type { Installment } from "@/lib/installments";
import { displayGroup, isOrderTerminal } from "../lifecycle";
import { TRACKED_GROUPS, hasGoodsOnTheRoad } from "../order-tracking-rules";
import { payLabel } from "./order-next-step";

const ACTION = "min-h-11 rounded-[var(--r-md)] px-4";

export function OrderActionBanner({
  order,
  contract,
  payable,
  onContract,
  onShipping,
  onPay,
}: {
  order: Order;
  contract?: Contract | null | undefined;
  payable: Installment | null;
  onContract: () => void;
  onShipping: () => void;
  onPay: (id: string) => void;
}) {
  const group = displayGroup(order);
  const supplement = order.openSupplement ?? contract?.openSupplement;
  let label: string;
  let button: React.ReactNode;
  if (isOrderTerminal(order.status) && !payable) return null;
  if (
    (group === "AWAITING_CONTRACT" || contract?.status === "SENT") &&
    supplement?.visibleToCustomer
  ) {
    label = "Báo giá bổ sung";
    button = (
      <Button asChild className={ACTION}>
        <Link href={STORE_ROUTES.account.quotes.detail(supplement.quoteId)}>
          Xem báo giá bổ sung
        </Link>
      </Button>
    );
  } else if (
    contract?.status === "SENT" &&
    !contract.signedAt &&
    contract.canSign !== false &&
    !contract.mergeAskPending &&
    !contract.supplementInPreparation &&
    !supplement
  ) {
    label = "Hợp đồng chờ ký";
    button = (
      <Button className={ACTION} onClick={onContract}>
        Ký hợp đồng
      </Button>
    );
  } else if (payable) {
    label = payLabel(payable);
    button = (
      <Button className={ACTION} onClick={() => onPay(payable.installmentId)}>
        Chuyển khoản
      </Button>
    );
  } else if (TRACKED_GROUPS.has(group) || hasGoodsOnTheRoad(order)) {
    label = "Theo dõi giao hàng";
    button = (
      <Button className={ACTION} onClick={onShipping}>
        Xem giao hàng
      </Button>
    );
  } else return null;
  return (
    <section
      aria-label="Việc tiếp theo"
      className="border-border-default bg-bg-surface flex flex-wrap items-center justify-between gap-3 rounded-[var(--r-lg)] border p-4"
    >
      <p className="text-ink-primary text-sm font-semibold">{label}</p>
      {button}
    </section>
  );
}
