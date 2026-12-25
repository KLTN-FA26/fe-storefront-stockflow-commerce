import { daysUntil, formatDate } from "@/lib/format/date";

import { OrderTaskCover } from "./order-task-cover";
import { ReturnDeadline } from "./return-deadline";

import type { ReactNode } from "react";

/** How long there is to send the claim; the calendar beside it says the day, on a phone the words do. */
function Deadline({ last }: { last: string }) {
  const left = daysUntil(last);
  return (
    <p>
      {left > 0 ? `Còn ${left} ngày để gửi yêu cầu` : "Hôm nay là ngày cuối để gửi yêu cầu"}
      <span className="lg:sr-only">, đến hết ngày {formatDate(last)}</span>.
    </p>
  );
}

/** The cover of a claim that is being written. */
export function ReturnRequestCover({
  orderId,
  orderNumber,
  lastDay,
  children,
}: {
  orderId: string;
  orderNumber: string;
  /** The last day to send it (ISO), when it is known. */
  lastDay: string | null;
  /** What is said while there is no such day. */
  children: ReactNode;
}) {
  return (
    <OrderTaskCover
      orderId={orderId}
      orderNumber={orderNumber}
      title="Yêu cầu trả hàng"
      aside={lastDay ? <ReturnDeadline last={lastDay} /> : null}
    >
      {lastDay ? <Deadline last={lastDay} /> : <p>{children}</p>}
    </OrderTaskCover>
  );
}
