import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import {
  type InstallmentTransfer,
  installmentName,
  installmentNumber,
  isFeeSeq,
} from "@/lib/installments";

import { Alert } from "@/components/shared";
import { TransferInstructionsBlock } from "@/components/storefront/transfer-instructions";

import type { TransferCardPayload } from "../../card-payloads";
import { installmentStatusMeta } from "../../labels";
import { CARD_LINK, CardFrame, Fact, Facts, cardMoney } from "./card-frame";
import { VietQrCode } from "./viet-qr-code";

const SETTLED = new Set(["PAID", "CANCELLED"]);

/** "Đợt 1 · Đặt cọc", a fee item by its own name: "Đợt 21" is no installment the contract lists (WF-02 FE-7). */
function transferTitle(payload: TransferCardPayload): string {
  const name = payload.name ? installmentName(payload.name) : "";
  if (isFeeSeq(payload.seq)) return name || "Khoản phí";
  // P8: a remainder ("… - phần còn lại", seq 41+) reads its original's number.
  const seq = payload.seq == null ? "" : installmentNumber(payload.seq);
  return `Đợt ${seq} · ${name || "Thanh toán"}`;
}

function asTransfer(payload: TransferCardPayload): InstallmentTransfer | null {
  if (!payload.bank) return null;
  return {
    installmentId: payload.installmentId,
    contractNumber: payload.contractNumber ?? "",
    orderNumber: payload.orderNumber ?? "",
    seq: payload.seq ?? 1,
    name: payload.name ?? "",
    bankName: payload.bank.bankName,
    accountNumber: payload.bank.accountNumber,
    accountName: payload.bank.accountName,
    // What the instalment STILL owes (plan B.7.5 `amount`), not its full amount.
    amountDue: payload.amount,
    currency: payload.currency === "USD" || payload.currency === "CNY" ? payload.currency : "VND",
    reference: payload.transferContent,
    dueDate: payload.dueDate ?? null,
  };
}

/**
 * PAYMENT_INFO / PAYMENT_REMINDER (plan B.7.5, 16 BR-06): the shop's account, what is still owed
 * and the transfer content, each copyable, and the VietQR code that fills them in when the BE sends
 * one (plan E1). No action: the customer pays outside the system.
 */
export function TransferCard({
  payload,
  reminder,
}: {
  payload: TransferCardPayload;
  reminder: boolean;
}) {
  const overdue = payload.overdue === true;
  const settled = SETTLED.has(payload.status ?? "");
  const transfer = asTransfer(payload);
  return (
    <CardFrame
      eyebrow={reminder ? "Nhắc thanh toán" : "Thông tin chuyển khoản"}
      title={transferTitle(payload)}
      status={installmentStatusMeta(payload.status, overdue, payload.dueDate)}
      footer={
        payload.orderId ? (
          // The order page keeps payments in a tab; a transfer card lands on it (one click less).
          <Link
            href={`${STORE_ROUTES.account.orders.detail(payload.orderId)}?tab=payments`}
            className={CARD_LINK}
          >
            Xem đơn hàng
          </Link>
        ) : undefined
      }
    >
      <Facts>
        {payload.projectName ? <Fact label="Dự án">{payload.projectName}</Fact> : null}
        {payload.contractNumber ? (
          <Fact label="Hợp đồng" numeric>
            <span className="font-mono">{payload.contractNumber}</span>
          </Fact>
        ) : null}
        {payload.installmentAmount !== null && payload.installmentAmount !== undefined ? (
          <Fact label="Giá trị đợt" numeric>
            {cardMoney(payload.installmentAmount, payload.currency)}
          </Fact>
        ) : null}
        <Fact label="Còn phải trả" numeric>
          <span className="text-ink-primary font-semibold">
            {cardMoney(payload.amount, payload.currency)}
          </span>
        </Fact>
      </Facts>
      {overdue && !settled ? (
        <Alert tone="danger" title="Đợt thanh toán đã quá hạn.">
          Vui lòng chuyển khoản sớm hoặc nhắn Sale nếu bạn cần hỗ trợ.
        </Alert>
      ) : null}
      {settled ? (
        <p className="text-ink-secondary">
          {payload.status === "PAID"
            ? "Đợt này đã được ghi nhận thanh toán đủ."
            : "Đợt thanh toán này đã hủy, bạn không cần chuyển khoản."}
        </p>
      ) : transfer && payload.amount > 0 ? (
        <>
          {payload.vietQr ? <VietQrCode payload={payload.vietQr} /> : null}
          <TransferInstructionsBlock transfer={transfer} />
        </>
      ) : payload.amount > 0 ? (
        <Alert tone="warning" title="Chưa có thông tin chuyển khoản.">
          Cửa hàng chưa cấu hình tài khoản nhận tiền, vui lòng nhắn Sale để được hướng dẫn.
        </Alert>
      ) : null}
    </CardFrame>
  );
}
