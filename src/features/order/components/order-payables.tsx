"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { useMyLegalProfile } from "@/features/customer/legal-profile/queries";
import { creditableAmount, type CustomerPayable, type OrderRefund } from "@/lib/refunds";
import { canChoosePayable } from "@/lib/refunds/payables";

import { describePayableError } from "../errors";
import { useChooseMyPayable } from "../payable-queries";

import { PayableChoice } from "./payable-choice";

export const payableAnchor = (payableId: string) => `payable-${payableId}`;

/** Where a refund goes: the account of the company's own papers, else how to tell us one. */
function RefundAccount({ orderId, asked }: { orderId: string; asked: boolean }) {
  const { data, isSuccess } = useMyLegalProfile(asked);
  if (data?.bankName && data.bankAccountNumber) {
    return (
      <span className="tabular-nums">
        Chúng tôi chuyển khoản về {data.bankName} {data.bankAccountNumber}.
      </span>
    );
  }
  return (
    <>
      Chúng tôi chuyển khoản về tài khoản của Quý khách.
      {isSuccess ? (
        <>
          {" "}
          {/* Above the label that covers the field, so that it can be pressed. */}
          <Link
            href={STORE_ROUTES.chat.about("ORDER", orderId)}
            className="relative z-10 underline underline-offset-4"
          >
            Nhắn số tài khoản
          </Link>
        </>
      ) : null}
    </>
  );
}

/**
 * What we owe the customer on this order, each amount with the choice of having it back or keeping it as a credit (15
 * §4.5, TT-11). One mutation for the whole list: a refusal stands under the amount it was chosen for.
 */
export function OrderPayables({
  orderId,
  refund,
  payables,
}: {
  orderId: string;
  refund: Pick<OrderRefund, "currency" | "remaining">;
  payables: readonly CustomerPayable[];
}) {
  const choose = useChooseMyPayable();
  if (payables.length === 0) return null;
  const failed = choose.isError ? choose.variables?.payableId : undefined;
  return (
    <ul aria-label="Số tiền chúng tôi phải trả Quý khách">
      {payables.map((payable) => (
        <li
          key={payable.payableId}
          id={payableAnchor(payable.payableId)}
          tabIndex={-1}
          className="scroll-mt-[var(--sticky-top)] focus-visible:outline-none"
        >
          <PayableChoice
            payable={payable}
            currency={refund.currency}
            creditable={creditableAmount(payable, refund)}
            alone={payables.length === 1 && payable.amount === refund.remaining}
            account={<RefundAccount orderId={orderId} asked={canChoosePayable(payable)} />}
            pending={choose.isPending && choose.variables?.payableId === payable.payableId}
            error={failed === payable.payableId ? describePayableError(choose.error) : null}
            onChoose={(choice) =>
              choose.mutate({
                orderId,
                payableId: payable.payableId,
                choice,
                version: payable.version,
              })
            }
          />
        </li>
      ))}
    </ul>
  );
}
