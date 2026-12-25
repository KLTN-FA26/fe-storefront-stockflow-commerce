import { STORE_ROUTES } from "@/constants";
import { DeskBack, DeskCover, DeskTitle } from "@/components/storefront/desk/desk-page";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";

import type { ReactNode } from "react";

interface OrderTask {
  orderId: string;
  /** Null while the order itself is not known. */
  orderNumber: string | null | undefined;
  title: string;
}

const backToOrder = ({ orderId, orderNumber }: Omit<OrderTask, "title">) => ({
  href: STORE_ROUTES.account.orders.detail(orderId),
  label: orderNumber ? `Đơn ${orderNumber}` : "Về đơn hàng",
});

/** The cover of something one does with an order: low, so the goods it is about stand in the first window. */
export function OrderTaskCover({
  title,
  aside,
  children,
  ...order
}: OrderTask & {
  /** What it rests on, a paper standing on the lower edge. */
  aside?: ReactNode;
  /** One sentence. */
  children: ReactNode;
}) {
  const back = backToOrder(order);
  return (
    <DeskCover tone="moss" aside={aside}>
      <div className="lg:min-h-[9.5rem] lg:w-[60%]">
        <DeskBack href={back.href}>{back.label}</DeskBack>
        <DeskTitle className="mt-1">{title}</DeskTitle>
        <div className="text-lead mt-1 max-w-[34em] text-pretty">{children}</div>
      </div>
    </DeskCover>
  );
}

/** The same page while nothing can be done on it: its name and the way back to the order stay, and it says why. */
export function OrderTaskHalted({
  title,
  children,
  ...order
}: OrderTask & { children: ReactNode }) {
  return (
    <NoPaperPage back={backToOrder(order)} title={title}>
      {children}
    </NoPaperPage>
  );
}
