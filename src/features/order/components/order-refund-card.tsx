"use client";

import { Alert } from "@/components/shared";
import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission, useMyPermissions } from "@/lib/auth/my-permissions";
import { getMyRefundConfirmation } from "@/lib/documents";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { customerCreditStatusMeta } from "@/lib/customer-credits";
import {
  PAYABLE_TEXT,
  carriedToFeeOf,
  shippingFeeWaivedOf,
  useMyOrderRefund,
  type OrderRefund,
} from "@/lib/refunds";

import type { Order } from "../types";
import { OrderPayables } from "./order-payables";

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";
export const REFUNDS_PERMISSION = "payment-refunds:READ";

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-ink-secondary">{label}</dt>
      <dd className="text-ink-primary text-right font-medium tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * P8 (15 §5.2): phải hoàn / đã hoàn / đã chuyển thành khoản trừ / còn phải hoàn, và các khoản trừ sinh từ đơn. BE cũ không
 * gửi `credited`: coi như 0.
 */
function RefundFigures({ refund }: { refund: OrderRefund }) {
  const money = (amount: number) => formatMoney(amount, refund.currency);
  const F = PAYABLE_TEXT.figures;
  return (
    <>
      <Row label={F.refundable} value={money(refund.refundable)} />
      <Row label={F.refunded} value={money(refund.refunded)} />
      <Row label={F.credited} value={money(refund.credited ?? 0)} />
      <Row label={F.remaining} value={money(refund.remaining)} />
    </>
  );
}

function OrderCredits({ refund }: { refund: OrderRefund }) {
  const credits = refund.credits ?? [];
  if (credits.length === 0) return null;
  return (
    <ul className="text-ink-secondary space-y-1 text-xs" aria-label="Khoản trừ từ đơn này">
      {credits.map((credit) => (
        <li key={credit.creditId} className="tabular-nums">
          Khoản trừ <span className="font-mono">{credit.code}</span>: còn{" "}
          {formatMoney(credit.remaining, refund.currency)} ·{" "}
          {customerCreditStatusMeta(credit.status).label}
        </li>
      ))}
    </ul>
  );
}

/**
 * Hoàn tiền của đơn (kltn-docs 15 §4.5): số phải hoàn do huỷ, đóng phần còn lại hay trả hàng, số đã
 * hoàn và các lần Kế toán đã chuyển; phí vận chuyển được miễn (Q-19) và phí còn phải thanh toán. Hiện khi có một trong
 * các khoản đó (`hasRefundCard`) — không có tiền hoàn thì bỏ ba dòng tiền hoàn, vẫn hiện phí — hoặc khi không đọc được,
 * để khách biết thông tin hoàn tiền chưa tải được thay vì tưởng là không có (HT-1).
 */
export function OrderRefundCard({ order }: { order: Order }) {
  // Không hỏi gì khi danh sách quyền chưa về: tài khoản thiếu quyền không thấy thẻ nháy lên
  const permissions = useMyPermissions();
  const allowed = useHasPermission(REFUNDS_PERMISSION) && !permissions.isPending;
  const query = useMyOrderRefund(order.orderId, allowed);
  const refund = query.data;
  if (allowed && query.isError && !refund) {
    return (
      <section className={`${CARD} space-y-3`} aria-labelledby="order-refund-heading">
        <h2
          id="order-refund-heading"
          className="font-display text-ink-primary text-base font-semibold"
        >
          Hoàn tiền
        </h2>
        <Alert tone="danger" title="Chưa tải được thông tin hoàn tiền">
          {describeApiError(query.error)}
        </Alert>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full rounded-[var(--r-md)]"
          disabled={query.isFetching}
          onClick={() => void query.refetch()}
        >
          {query.isFetching ? "Đang tải lại…" : "Thử lại"}
        </Button>
      </section>
    );
  }
  if (!allowed || !refund) return null;
  const money = (amount: number) => formatMoney(amount, refund.currency);
  const shippingFeeWaived = shippingFeeWaivedOf(refund);
  const carriedToFee = carriedToFeeOf(refund);
  const owes = refund.refundable > 0 || (refund.credited ?? 0) > 0;

  return (
    <section className={`${CARD} space-y-3`} aria-labelledby="order-refund-heading">
      <h2
        id="order-refund-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        Hoàn tiền
      </h2>
      {owes ? null : (
        <p className="text-ink-secondary text-sm">
          Đơn này không có khoản tiền nào phải hoàn cho bạn.
        </p>
      )}
      <dl className="space-y-2 text-sm">
        {owes ? <RefundFigures refund={refund} /> : null}
        {shippingFeeWaived > 0 ? (
          <Row label="Phí vận chuyển được miễn" value={money(shippingFeeWaived)} />
        ) : null}
        {(refund.feeOwed ?? 0) > 0 ? (
          <Row label="Phí còn phải thanh toán" value={money(refund.feeOwed ?? 0)} />
        ) : null}
        {carriedToFee > 0 ? (
          <Row
            label="Chuyển sang khoản phải trả khi đóng phần còn lại"
            value={money(carriedToFee)}
          />
        ) : null}
      </dl>
      {carriedToFee > 0 ? (
        <p className="text-ink-tertiary text-xs">
          Phí khuôn, phí vận chuyển của các đợt giao đã đóng chưa thanh toán được chuyển sang khoản
          phải trả khi đóng phần còn lại, đến hạn từ ngày đóng — xem ở các đợt thanh toán của đơn.
        </p>
      ) : null}
      {shippingFeeWaived > 0 ? (
        <p className="text-ink-tertiary text-xs">
          Hàng bị đơn vị vận chuyển hoàn về nên phí vận chuyển của phần đó không tính cho bạn.
        </p>
      ) : null}
      <OrderCredits refund={refund} />
      <OrderPayables
        orderId={order.orderId}
        refund={refund}
        payables={(refund.payables ?? []).filter((payable) => !payable.cancelled)}
      />
      {(refund.records ?? []).length > 0 && (
        <ul className="text-ink-secondary space-y-2 text-sm" aria-label="Các lần đã hoàn">
          {(refund.records ?? []).map((record) => (
            <li key={record.refundRecordId} className="space-y-1">
              <div className="flex justify-between gap-2 tabular-nums">
                <span>
                  {formatDate(record.refundedOn)} ·{" "}
                  <span className="font-mono">{record.reference}</span>
                </span>
                <span>{money(record.amount)}</span>
              </div>
              <DocumentDownloadButton
                kind="refundConfirmation"
                size="sm"
                label="Phiếu hoàn tiền"
                ariaLabel={`Tải phiếu hoàn tiền ${record.reference}`}
                load={() => getMyRefundConfirmation(record.refundRecordId, record.reference)}
              />
            </li>
          ))}
        </ul>
      )}
      {refund.remaining > 0 && (
        <p className="text-ink-tertiary text-xs">
          Kế toán sẽ chuyển khoản phần còn lại và ghi nhận tại đây.
        </p>
      )}
    </section>
  );
}
