"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { formatDate, formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { installmentNumber } from "@/lib/installments";

import { Facts } from "@/components/storefront/desk/paper";
import { Button } from "@/components/ui/button";

import { getContractDocumentLink } from "../../api";
import { SIGNED_COPY_SENT, contractStatusMeta, milestoneLabel } from "../../labels";
import { useGoods } from "../use-goods";
import { useOpenLink } from "../use-open-link";

import { useActionLook } from "./next-ask";
import { Amount, cardMoney, orderPlace, Slip, SlipError } from "./slip";

import type { Place } from "../../asks";
import type { ContractCardPayload } from "../../card-payloads";
import type { StatusMeta } from "../../labels";

const SIGNED_LATER: StatusMeta = { label: "Ký sau khi trả lời báo giá", tone: "neutral" };

/** How the total is paid, part beside part: how much, what share of the whole, and when. */
function PaymentPlan({
  plan,
  currency,
}: {
  plan: ContractCardPayload["paymentPlan"];
  currency: string | null | undefined;
}) {
  if (plan.length === 0) return null;
  return (
    <ol
      aria-label="Lịch thanh toán"
      className="grid grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-x-4 gap-y-3 tabular-nums"
    >
      {plan.map((part) => (
        <li key={part.seq} className="border-ink-primary border-t-2 pt-2">
          <span className="block">
            Đợt {installmentNumber(part.seq)}
            {part.percent ? `, ${formatNumber(part.percent)}%` : null}
          </span>
          <span className="block font-semibold">{cardMoney(part.amount, currency)}</span>
          <span className="text-ink-secondary block text-pretty">
            {milestoneLabel(part.milestone)}
            {part.dueDays ? `, trong ${part.dueDays} ngày` : null}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** CONTRACT card: what is signed, how it is paid; it is signed on the order's own page (16 §4.4). */
export function ContractCard({
  messageId,
  payload,
  signedCopyAt,
  supplement,
  onJump,
}: {
  messageId: string;
  payload: ContractCardPayload;
  signedCopyAt?: string | null | undefined;
  /** A supplementary quote of the same deal waits: the BE takes no signature before it is answered. */
  supplement?: Place | undefined;
  onJump?: ((place: Place) => void) | undefined;
}) {
  const download = useOpenLink({ save: true });
  const look = useActionLook(messageId);
  const { goods, name } = useGoods({ orderId: payload.orderId });
  const waiting = payload.status === "SENT";
  const cancelled = payload.status === "CANCELLED";
  const redrawing = payload.status === "CHANGES_REQUESTED" && Boolean(payload.amendedBy);
  const sentCopy = waiting && signedCopyAt ? signedCopyAt : null;
  const later = waiting && !sentCopy ? supplement : undefined;
  const place = orderPlace(STORE_ROUTES.account.orders.detail(payload.orderId), "contract");
  return (
    <Slip
      kind="Hợp đồng"
      number={payload.number}
      state={
        sentCopy ? SIGNED_COPY_SENT : later ? SIGNED_LATER : contractStatusMeta(payload.status)
      }
      yours={waiting && !sentCopy && !later}
      title={name}
      goods={goods}
      actions={
        cancelled || redrawing ? null : (
          <>
            {later ? (
              onJump ? (
                <Button type="button" variant="outline" onClick={() => onJump(later)}>
                  {S.viewSupplement}
                </Button>
              ) : null
            ) : waiting ? (
              <Button asChild variant={sentCopy ? "outline" : look}>
                <Link href={place}>{sentCopy ? "Xem hợp đồng" : "Ký hợp đồng"}</Link>
              </Button>
            ) : null}
            <Button
              type="button"
              variant={waiting ? "link" : "outline"}
              disabled={download.busy !== null}
              onClick={() =>
                download.open("contract", () =>
                  getContractDocumentLink(payload.documentPath, payload.orderId),
                )
              }
            >
              {download.busy ? "Đang mở" : "Tải hợp đồng"}
            </Button>
            {waiting ? null : (
              <Button asChild variant="link">
                <Link href={place}>Xem trong đơn hàng</Link>
              </Button>
            )}
          </>
        )
      }
    >
      {later ? <p>{S.beforeSigning}</p> : null}
      {payload.amendedBy ? (
        <p role="status">
          {payload.status === "CHANGES_REQUESTED"
            ? S.revisingFor(payload.amendedBy)
            : S.amendedByNumber(payload.amendedBy)}
        </p>
      ) : null}
      <Facts
        size="md"
        facts={[
          payload.totalAmount == null
            ? null
            : {
                name: "Giá trị hợp đồng",
                value: <Amount>{cardMoney(payload.totalAmount, payload.currency)}</Amount>,
              },
          payload.signedOn ? { name: "Ngày ký", value: formatDate(payload.signedOn) } : null,
          payload.freeSampleRounds
            ? { name: "In mẫu miễn phí", value: `${formatNumber(payload.freeSampleRounds)} lần` }
            : null,
        ]}
      />
      {cancelled ? null : <PaymentPlan plan={payload.paymentPlan} currency={payload.currency} />}
      {sentCopy ? (
        <p role="status">
          Đã nhận tệp Quý khách gửi lúc{" "}
          <span className="tabular-nums">{formatDateTime(sentCopy)}</span>, chúng tôi sẽ xác nhận.
        </p>
      ) : null}
      <SlipError>{download.error}</SlipError>
      {download.fallback && !cancelled ? (
        <a
          href={download.fallback}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start font-semibold underline underline-offset-4"
        >
          Mở tệp hợp đồng
        </a>
      ) : null}
    </Slip>
  );
}
