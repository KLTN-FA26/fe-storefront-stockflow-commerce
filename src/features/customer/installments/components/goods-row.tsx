"use client";

import Link from "next/link";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { STORE_ROUTES } from "@/constants";
import { useSeen } from "@/hooks/use-seen";
import { cn } from "@/lib/cn";
import { installmentTitle, type Installment } from "@/lib/installments";

import { GoodsName, isNamed, useGoods } from "../../shared/goods";
import { linkedMark, useLinkedRow } from "../linked-row";

import type { ReactNode } from "react";

/** What stands in a row under its first line, from the name to the row's end. */
export const underRow = "col-span-3 col-start-2";

/**
 * One installment in one line, under a heading that says which kind: known by its goods as every deal is, then what it
 * comes to. What a kind has to add stands at the row's end, or under it.
 */
export function GoodsRow({
  installment,
  linked,
  about,
  amount,
  quiet = false,
  day,
  action,
  children,
}: {
  installment: Installment;
  linked: boolean;
  /** Beside the installment's name and the order's number. */
  about?: ReactNode;
  amount: string;
  /** The amount is not owed any more, nor paid. */
  quiet?: boolean;
  day?: string | null;
  action?: ReactNode;
  children?: ReactNode;
}) {
  const { orderId, orderNumber } = installment;
  const [ref, seen] = useSeen<HTMLLIElement>();
  const goods = useGoods(orderId, seen);
  const id = `installment-${installment.installmentId}`;
  useLinkedRow(id, linked);
  return (
    <li
      ref={ref}
      id={id}
      tabIndex={-1}
      className="group/row border-border-default text-note scroll-mt-[calc(var(--header-h)+1.5rem)] border-t py-3 focus:outline-none"
    >
      <div
        className={cn(
          "grid grid-cols-[auto_minmax(0,1fr)_auto_var(--action,2.75rem)] items-center gap-x-4 gap-y-3 @[46rem]:gap-x-6",
          linkedMark,
        )}
      >
        <GoodsPicture
          {...goods.picture}
          sizes="(min-width: 2200px) 96px, 64px"
          className="size-14 rounded-[var(--r-sm)] @[46rem]:size-16"
        />
        <div className="min-w-0">
          <p className="text-support font-semibold text-pretty">
            <Link
              href={`${STORE_ROUTES.account.orders.detail(orderId)}?tab=payments`}
              className="py-0.5 underline-offset-4 hover:underline"
            >
              <GoodsName goods={goods} orderNumber={orderNumber} />
            </Link>
          </p>
          <p className="text-ink-secondary flex flex-wrap items-center gap-x-4 tabular-nums">
            <span>{installmentTitle(installment)}</span>
            {isNamed(goods) ? <span>Đơn {orderNumber}</span> : null}
            {about}
          </p>
        </div>
        <div className="text-right whitespace-nowrap tabular-nums">
          <p className={cn("text-support font-semibold", quiet && "text-ink-secondary")}>
            {amount}
          </p>
          {day ? <p className="text-ink-secondary">{day}</p> : null}
        </div>
        {action}
        {children}
      </div>
    </li>
  );
}
