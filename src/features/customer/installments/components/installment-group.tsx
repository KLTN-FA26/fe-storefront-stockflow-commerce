"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import type { Installment } from "@/lib/installments";

import { quietLink } from "../../shared/links";
import { OrderGroup } from "../../shared/order-group";
import { MyInstallmentRow } from "./my-installment-row";
import { SLIP_ID } from "./payment-slip";

/** What is still to pay for one order; each row puts its transfer on the page's slip. */
export function InstallmentGroup({
  rows,
  shownId,
  targetId,
  invoiced,
  onShow,
}: {
  /** At least one, all of one order and one contract. */
  rows: readonly [Installment, ...Installment[]];
  /** The installment whose slip lies beside the list. */
  shownId: string | undefined;
  /** The one the page was opened for. */
  targetId: string | null;
  /** The order has invoices to look at. */
  invoiced: boolean;
  onShow: (installmentId: string) => void;
}) {
  const [{ orderId, orderNumber, contractId, contractNumber }] = rows;
  const order = STORE_ROUTES.account.orders.detail(orderId);
  return (
    <OrderGroup
      id={`payments-of-${contractId}`}
      orderId={orderId}
      orderNumber={orderNumber}
      href={order}
      level="h3"
      links={
        <>
          <Link
            href={`${order}?tab=contract`}
            aria-label={`Hợp đồng ${contractNumber}`}
            className={quietLink}
          >
            Hợp đồng
          </Link>
          {invoiced ? (
            <Link
              href={`${order}?tab=invoices`}
              aria-label={`Hóa đơn của đơn ${orderNumber}`}
              className={quietLink}
            >
              Hóa đơn
            </Link>
          ) : null}
        </>
      }
    >
      <ul aria-label="Các đợt thanh toán">
        {rows.map((installment) => (
          <MyInstallmentRow
            key={installment.installmentId}
            installment={installment}
            withTransfer
            grouped
            slipId={SLIP_ID}
            open={installment.installmentId === shownId}
            onOpenChange={() => onShow(installment.installmentId)}
            deepLinked={installment.installmentId === targetId}
          />
        ))}
      </ul>
    </OrderGroup>
  );
}
