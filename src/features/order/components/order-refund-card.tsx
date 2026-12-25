"use client";

import { Notice } from "@/components/storefront/desk/notice";
import { Facts, PaperHead } from "@/components/storefront/desk/paper";
import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";
import { getMyRefundConfirmation } from "@/lib/documents";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { customerCreditStatusMeta } from "@/lib/customer-credits";
import { PAYABLE_TEXT, carriedToFeeOf, useMyOrderRefund, type OrderRefund } from "@/lib/refunds";

import type { Order } from "../types";
import { OrderPayables } from "./order-payables";

export const REFUNDS_PERMISSION = "payment-refunds:READ";

function OrderCredits({ refund }: { refund: OrderRefund }) {
  const credits = refund.credits ?? [];
  if (credits.length === 0) return null;
  return (
    <ul className="text-note space-y-1" aria-label="Khoản trừ từ đơn này">
      {credits.map((credit) => (
        <li key={credit.creditId} className="tabular-nums">
          Khoản trừ <span className="font-semibold">{credit.code}</span>: còn{" "}
          {formatMoney(credit.remaining, refund.currency)} ·{" "}
          {customerCreditStatusMeta(credit.status).label}
        </li>
      ))}
    </ul>
  );
}

/** The sums of a refund: what is owed and its parts, or the one part that is all of it. */
function sumsOf(refund: OrderRefund, money: (amount: number) => string) {
  const F = PAYABLE_TEXT.figures;
  const parts = [
    { name: F.refunded, amount: refund.refunded },
    // P8 (15 §5.2): BE cũ không gửi `credited`, coi như 0.
    { name: F.credited, amount: refund.credited ?? 0 },
    { name: F.remaining, amount: refund.remaining },
  ].filter(({ amount }) => amount > 0);
  const sums =
    parts.length === 1 ? parts : [{ name: F.refundable, amount: refund.refundable }, ...parts];
  return sums.map(({ name, amount }) => ({ name, value: money(amount) }));
}

/** What has gone back to the customer so far, each transfer with its receipt. */
function RefundRecords({
  records,
  money,
}: {
  records: NonNullable<OrderRefund["records"]>;
  money: (amount: number) => string;
}) {
  if (records.length === 0) return null;
  return (
    <ul className="text-note" aria-label="Các lần đã hoàn">
      {records.map((record) => (
        <li
          key={record.refundRecordId}
          className="border-border-default flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t py-4 tabular-nums"
        >
          <span>
            <span className="text-support block font-semibold">
              Đã chuyển khoản {money(record.amount)}
            </span>
            <span className="text-ink-secondary">
              Ngày {formatDate(record.refundedOn)} · <span>{record.reference}</span>
            </span>
          </span>
          <DocumentDownloadButton
            kind="refundConfirmation"
            label="Phiếu hoàn tiền"
            ariaLabel={`Tải phiếu hoàn tiền ${record.reference}`}
            load={() => getMyRefundConfirmation(record.refundRecordId, record.reference)}
          />
        </li>
      ))}
    </ul>
  );
}

const HEADING = "order-refund-heading";

/**
 * Hoàn tiền của đơn (kltn-docs 15 §4.5): số phải hoàn do hủy, đóng phần còn lại hay trả hàng, số đã
 * hoàn và các lần Kế toán đã chuyển; phí vận chuyển được miễn (Q-19) và phí còn phải thanh toán. Hiện khi có một trong
 * các khoản đó (`hasRefundCard`) — không có tiền hoàn thì bỏ ba dòng tiền hoàn, vẫn hiện phí — hoặc khi không đọc được,
 * để khách biết thông tin hoàn tiền chưa tải được thay vì tưởng là không có (HT-1).
 */
export function OrderRefundCard({
  order,
  leads = false,
}: {
  order: Order;
  /** It stands first on the payments' sheet: the order ended, and its money is what is left to settle. */
  leads?: boolean;
}) {
  // Không hỏi gì khi danh sách quyền chưa về: tài khoản thiếu quyền không thấy thẻ nháy lên
  const permissions = useMyPermissions();
  const allowed = useHasPermission(REFUNDS_PERMISSION) && !permissions.isPending;
  const query = useMyOrderRefund(order.orderId, allowed);
  const refund = query.data;
  if (allowed && query.isError && !refund) {
    return (
      <section className="space-y-3" aria-labelledby={HEADING}>
        <h3 id={HEADING} className="text-support font-semibold">
          Hoàn tiền
        </h3>
        <Notice
          urgent
          title="Chưa tải được thông tin hoàn tiền"
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        >
          {describeApiError(query.error)}
        </Notice>
      </section>
    );
  }
  if (!allowed || !refund) return null;
  const money = (amount: number) => formatMoney(amount, refund.currency);
  const carriedToFee = carriedToFeeOf(refund);
  const owes = refund.refundable > 0 || (refund.credited ?? 0) > 0;

  return (
    <section
      className={cn("space-y-5", !leads && "border-border-default border-t pt-7")}
      aria-labelledby={HEADING}
    >
      {leads ? (
        <PaperHead id={HEADING} title="Hoàn tiền" />
      ) : (
        <h3 id={HEADING} className="text-sub font-semibold">
          Hoàn tiền
        </h3>
      )}
      {owes ? null : <p className="text-support">Đơn này không có khoản tiền nào phải hoàn.</p>}
      <Facts
        facts={[
          ...(owes ? sumsOf(refund, money) : []),
          (refund.feeOwed ?? 0) > 0
            ? { name: "Phí còn phải thanh toán", value: money(refund.feeOwed ?? 0) }
            : null,
          carriedToFee > 0
            ? {
                name: "Chuyển sang khoản phải trả khi đóng phần còn lại",
                value: money(carriedToFee),
              }
            : null,
        ]}
      />
      {carriedToFee > 0 ? (
        <p className="text-note max-w-[48em] text-pretty">
          Phí của các đợt giao đã đóng mà chưa thanh toán được chuyển sang khoản phải trả khi đóng
          phần còn lại, đến hạn từ ngày đóng. Quý khách xem ở các đợt thanh toán của đơn.
        </p>
      ) : null}
      <OrderCredits refund={refund} />
      <div className="border-border-default border-b empty:hidden">
        <OrderPayables
          orderId={order.orderId}
          refund={refund}
          payables={(refund.payables ?? []).filter((payable) => !payable.cancelled)}
        />
        <RefundRecords records={refund.records ?? []} money={money} />
      </div>
      {refund.remaining > 0 ? (
        <p className="text-note text-ink-secondary">
          Bộ phận kế toán sẽ chuyển khoản phần còn lại và ghi nhận tại đây.
        </p>
      ) : null}
    </section>
  );
}
