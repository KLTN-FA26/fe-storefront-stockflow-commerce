import { DeskCover, DeskTitle, deskColumn } from "./desk-page";
import { OrderLists } from "./order-lists";

import type { ReactNode } from "react";

/** The page of the orders and of each list beside them: the same cover, the lists on its foot, the rows below. */
export function OrderListFrame({
  title,
  head,
  children,
}: {
  title: string;
  /** What the cover says under the title. */
  head?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div data-full="">
      <DeskCover tone="moss" foot={<OrderLists />}>
        <DeskTitle>{title}</DeskTitle>
        {head ? <div className="mt-1">{head}</div> : null}
      </DeskCover>
      <div className={`${deskColumn} pt-7 pb-20`}>{children}</div>
    </div>
  );
}
