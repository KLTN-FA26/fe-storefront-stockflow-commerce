"use client";

import { STORE_ROUTES } from "@/constants";
import { getMyEInvoiceFile, invoiceNumberText, type EInvoiceFileKind } from "@/lib/einvoices";
import { formatDate } from "@/lib/format/date";

import { Facts } from "@/components/storefront/desk/paper";
import { Button } from "@/components/ui/button";

import { closedCardMeta } from "../../labels";
import { useGoods } from "../use-goods";
import { useOpenLink } from "../use-open-link";

import { Amount, cardMoney, orderPlace, Slip, SlipError, SlipLink } from "./slip";

import type { InvoiceCardPayload } from "../../card-payloads";
import type { ChatCard } from "../../types";

const FILES: { kind: EInvoiceFileKind; label: string }[] = [
  { kind: "PDF", label: "Tải PDF" },
  { kind: "XML", label: "Tải XML" },
];

/** INVOICE card (plan B.7.8): the issued e-invoice; each file opens through a short-lived link. */
export function InvoiceCard({ card, payload }: { card: ChatCard; payload: InvoiceCardPayload }) {
  const download = useOpenLink();
  const { goods, name } = useGoods({ orderId: payload.orderId });
  const available = FILES.filter(({ kind }) => (kind === "PDF" ? payload.hasPdf : payload.hasXml));
  return (
    <Slip
      kind="Hóa đơn điện tử"
      number={invoiceNumberText(payload)}
      state={closedCardMeta(card.state) ?? { label: "Đã phát hành", tone: "positive" }}
      title={name}
      goods={goods}
      actions={
        <>
          {available.map(({ kind, label }) => (
            <Button
              key={kind}
              type="button"
              variant="outline"
              disabled={download.busy !== null}
              onClick={() => download.open(kind, () => getMyEInvoiceFile(payload.id, kind))}
            >
              {download.busy === kind ? "Đang mở" : label}
            </Button>
          ))}
          {payload.orderId ? (
            <SlipLink
              href={orderPlace(STORE_ROUTES.account.orders.detail(payload.orderId), "invoices")}
            >
              Xem trong đơn hàng
            </SlipLink>
          ) : null}
        </>
      }
    >
      <Facts
        size="md"
        facts={[
          payload.grandTotal == null
            ? null
            : {
                name: "Tổng có thuế GTGT",
                value: <Amount>{cardMoney(payload.grandTotal, payload.currency)}</Amount>,
              },
          payload.issueDate ? { name: "Ngày lập", value: formatDate(payload.issueDate) } : null,
        ]}
      />
      {available.length === 0 ? <p>Tệp hóa đơn đang được cập nhật.</p> : null}
      <SlipError>{download.error}</SlipError>
      {download.fallback ? (
        <a
          href={download.fallback}
          target="_blank"
          rel="noopener noreferrer"
          className="self-start font-semibold underline underline-offset-4"
        >
          Mở tệp hóa đơn
        </a>
      ) : null}
    </Slip>
  );
}
