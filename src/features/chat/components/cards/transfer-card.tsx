"use client";

import { STORE_ROUTES } from "@/constants";
import { installmentName, installmentNumber, isFeeSeq } from "@/lib/installments";

import { TransferLines } from "@/components/storefront/transfer-paper";

import { installmentStatusMeta } from "../../labels";
import { useGoods } from "../use-goods";

import { cardMoney, orderPlace, Slip, SlipLink } from "./slip";

import type { TransferCardPayload } from "../../card-payloads";
import type { InstallmentTransfer } from "@/lib/installments";

const SETTLED = new Set(["PAID", "CANCELLED"]);

/** "Đợt 1", a fee item by its own name: "Đợt 21" is no installment the contract lists (WF-02 FE-7). */
function partOf({ seq, name }: TransferCardPayload): { title: string; about: string | null } {
  const called = name ? installmentName(name) : "";
  if (isFeeSeq(seq)) return { title: called || "Khoản phí", about: null };
  // P8: a remainder ("… - phần còn lại", seq 41+) reads its original's number.
  return {
    title: seq == null ? "Thanh toán" : `Chuyển khoản đợt ${installmentNumber(seq)}`,
    about: called || null,
  };
}

/** What the card carries, as the slip of the payment pages reads it; null while we have named no account. */
function transferOf(payload: TransferCardPayload): InstallmentTransfer | null {
  const { bank, currency } = payload;
  return bank
    ? {
        installmentId: payload.installmentId,
        contractNumber: payload.contractNumber ?? "",
        orderNumber: payload.orderNumber ?? "",
        seq: payload.seq ?? 1,
        name: payload.name ?? "",
        bankName: bank.bankName,
        accountNumber: bank.accountNumber,
        accountName: bank.accountName,
        amountDue: payload.amount,
        currency: currency === "USD" || currency === "CNY" ? currency : "VND",
        reference: payload.transferContent,
        dueDate: payload.dueDate ?? null,
        vietQr: payload.vietQr ?? null,
      }
    : null;
}

/** Part of the installment came already: how much of it. */
function receivedOf({ amount, installmentAmount, currency }: TransferCardPayload): string | null {
  const received = (installmentAmount ?? amount) - amount;
  return received > 0
    ? `Đã nhận ${cardMoney(received, currency)} trên ${cardMoney(installmentAmount ?? 0, currency)} của đợt này.`
    : null;
}

/**
 * PAYMENT_INFO / PAYMENT_REMINDER (plan B.7.5, 16 BR-06): the slip of the payment pages, the code large enough to scan
 * and each line of it copyable. The customer pays outside the system; the card is updated once the money came.
 */
export function TransferCard({
  payload,
  reminder,
}: {
  payload: TransferCardPayload;
  reminder: boolean;
}) {
  const goods = useGoods({ orderId: payload.orderId });
  const settled = SETTLED.has(payload.status ?? "") || payload.amount <= 0;
  const transfer = settled ? null : transferOf(payload);
  const received = settled ? null : receivedOf(payload);
  const { title, about } = partOf(payload);
  return (
    <Slip
      kind={reminder ? "Nhắc thanh toán" : "Phiếu chuyển khoản"}
      state={installmentStatusMeta(payload.status, payload.overdue === true, payload.dueDate)}
      yours={!settled}
      title={title}
      about={[about, goods.name ?? payload.projectName].filter(Boolean).join(", ")}
      goods={goods.goods}
      small={transfer !== null}
      actions={
        payload.orderId ? (
          <SlipLink
            href={orderPlace(STORE_ROUTES.account.orders.detail(payload.orderId), "payments")}
          >
            Xem các đợt thanh toán
          </SlipLink>
        ) : null
      }
    >
      {received ? <p className="tabular-nums">{received}</p> : null}
      {settled ? (
        <p>
          {payload.status === "CANCELLED"
            ? "Đợt này đã hủy, Quý khách không cần chuyển khoản."
            : `Đã nhận đủ ${cardMoney(payload.installmentAmount ?? payload.amount, payload.currency)}.`}
        </p>
      ) : transfer ? (
        // Measured by its own width: on a phone the amount beside the code would run out of the paper.
        <div className="@container -mt-3 @max-[30rem]:max-w-80">
          <TransferLines transfer={transfer} />
        </div>
      ) : (
        <p role="status">
          Còn phải trả{" "}
          <span className="font-semibold tabular-nums">
            {cardMoney(payload.amount, payload.currency)}
          </span>
          . Tài khoản nhận tiền chưa được khai báo, Quý khách nhắn tại đây để được hướng dẫn.
        </p>
      )}
    </Slip>
  );
}
