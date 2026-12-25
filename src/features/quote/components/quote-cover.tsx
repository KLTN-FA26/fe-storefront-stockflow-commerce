"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";
import { cta } from "@/components/storefront/cta";
import { DealCover } from "@/components/storefront/desk/deal-cover";
import { goodsName } from "@/lib/domain/goods-name";
import { QUOTE_REVISING_STATUS, quoteStatusMetaOf } from "@/lib/domain/status-map";
import { formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { quoteSays } from "../lifecycle";
import { isSupplement } from "../supplement";
import { QuoteDocumentButton } from "./quote-document-button";

import type { Quote, QuoteStatus } from "../types";

const link = "text-ink-primary font-semibold underline underline-offset-4";

function About({ quote }: { quote: Quote }) {
  const others = quote.lines.length - 1;
  const base = quote.supplement?.baseQuoteId;
  const supplement = isSupplement(quote);
  const amended = quote.supplement?.amendsOrderNumber;
  const own = [
    supplement ? quote.quoteNumber : `Báo giá ${quote.quoteNumber}`,
    quote.revision > 1 ? `bản sửa số ${formatNumber(quote.revision)}` : null,
    quote.sentAt ? `gửi ngày ${formatDate(quote.sentAt)}` : null,
  ];
  return (
    <>
      <p className="basis-full">
        {[
          others > 0 ? `và ${formatNumber(others)} mặt hàng khác` : null,
          ...(supplement ? [`Bổ sung cho đơn ${amended ?? "của Quý khách"}`] : own),
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {supplement ? <p>{own.filter(Boolean).join(" · ")}</p> : null}
      {supplement && base ? (
        <Link href={STORE_ROUTES.account.quotes.detail(base)} className={link}>
          {S.baseQuote} {quote.supplement?.baseQuoteNumber ?? ""}
        </Link>
      ) : null}
      {quote.projectName ? (
        <p className="basis-full">
          {L.project}: {quote.projectName}
        </p>
      ) : null}
    </>
  );
}

/**
 * The cover of a quote: the goods it prices, where it stands and until when. The answer itself is asked for on the bar at
 * the window's lower edge; here is what else can be done with the quote.
 */
export function QuoteCover({ quote, status }: { quote: Quote; status: QuoteStatus }) {
  const [first] = quote.lines;
  const supplement = isSupplement(quote);
  const withdrawn = quote.revising === true && quote.revisionCause === "SALES_WITHDRAWN";
  const { label } = withdrawn
    ? QUOTE_REVISING_STATUS
    : quoteStatusMetaOf(status, supplement ? "SUPPLEMENT" : null);
  const order = quote.convertedOrder;
  const over = status === "EXPIRED";
  return (
    <DealCover
      back={{ href: STORE_ROUTES.account.quotes.list, label: "Báo giá" }}
      goods={quote.lines.map((line) => ({
        said: [line.designName, line.productName, line.variantName, line.sku],
        src: line.previewUrl,
      }))}
      title={(first && goodsName(first)) ?? first?.sku ?? `Báo giá ${quote.quoteNumber}`}
      about={<About quote={quote} />}
      state={label}
      says={
        <>
          {quoteSays(status, quote)}
          {withdrawn && quote.revisionNote ? (
            <span className="block whitespace-pre-wrap">{quote.revisionNote}</span>
          ) : null}
        </>
      }
    >
      {order ? (
        <Link
          href={STORE_ROUTES.account.orders.detail(order.orderId)}
          className={cta({ size: "screen" })}
        >
          Mở đơn {order.orderNumber}
        </Link>
      ) : null}
      <Link
        href={STORE_ROUTES.chat.about("QUOTE", quote.id)}
        aria-label={`Nhắn về báo giá ${quote.quoteNumber}`}
        className={cta({ size: "screen", look: over ? "solid" : "outline" })}
      >
        {over ? "Xin báo giá mới" : "Nhắn về báo giá này"}
      </Link>
      <QuoteDocumentButton quoteId={quote.id} quoteNumber={quote.quoteNumber} />
    </DealCover>
  );
}
