"use client";

import { PayableChoice } from "@/components/storefront/payable-choice";
import { creditableAmount, type CustomerPayable, type OrderRefund } from "@/lib/refunds";

import { describePayableError } from "../errors";
import { useChooseMyPayable } from "../payable-queries";

/**
 * Các số tiền bên bán phải trả khách của đơn, mỗi số kèm lựa chọn hoàn / giữ làm khoản trừ (15 §4.5, TT-11). Một
 * mutation cho cả danh sách: lỗi hiện dưới đúng số vừa chọn.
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
    <ul className="space-y-2" aria-label="Số tiền bên bán phải trả bạn">
      {payables.map((payable) => (
        <li key={payable.payableId}>
          <PayableChoice
            payable={payable}
            currency={refund.currency}
            creditable={creditableAmount(payable, refund)}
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
