"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { useOrderFace, useQuoteFace, type FaceGoods, type OrderFace } from "@/lib/orders/face";
import { useMyReturn } from "@/lib/returns";

import { useWaiting } from "../queries";
import { byKind, whenText, type WaitingItem } from "../waiting";

/** As many as stand in one row of the page's head. */
const SHOWN = 3;

const card =
  "group min-h-36 rounded-[var(--r-md)] overflow-hidden text-left focus-visible:outline-offset-4";

/** The count, in a sentence; what could not be read is never passed over, for it may hold the most pressing of all. */
function countText(total: number, failed: boolean): string {
  if (total === 0)
    return failed ? "Chưa tải được việc đang chờ." : "Không có việc nào đang chờ Quý khách.";
  const count = `Có ${formatNumber(total)} việc đang chờ Quý khách.`;
  return failed ? `${count} Một số việc chưa tải được.` : count;
}

/** The goods an item is about: a sample's and a return's own, never the first thing the order happens to hold. */
function goodsOf(
  { sku }: Pick<WaitingItem, "sku">,
  face: OrderFace | undefined,
  lineId: string | undefined,
): Pick<FaceGoods, "said" | "src"> | undefined {
  if (!sku && !lineId) return face;
  return face?.goods.find((line) => (lineId ? line.lineId === lineId : line.sku === sku));
}

/** One thing to do, with the goods it is about standing beside it: the whole card leads to where it is done. */
function WaitingCard({ item, numbered }: { item: WaitingItem; numbered: boolean }) {
  const order = useOrderFace(item.orderId);
  const quote = useQuoteFace(item.quoteId);
  const back = useMyReturn(item.returnId ?? "", Boolean(item.returnId));
  const line = back.data?.lines[0];
  const face = goodsOf(item, order.data ?? quote.data, line?.orderLineId);
  const asking = order.isLoading || quote.isLoading || back.isLoading;
  const goods =
    item.goods ?? face?.said.find(Boolean) ?? line?.productName ?? (asking ? null : line?.sku);
  const when = whenText(item);
  return (
    <Link
      href={item.href}
      data-sheet=""
      className={cn(
        card,
        "bg-bg-surface text-ink-primary grid grid-cols-[8rem_minmax(0,1fr)] transition-shadow hover:shadow-[var(--sh-leaf)]",
      )}
    >
      <GoodsPicture
        said={[item.goods, ...(face?.said ?? [line?.productName, line?.variantName])]}
        src={face?.src}
        pending={asking}
        sizes="128px"
        className="h-full"
      />
      <span className="flex min-w-0 flex-col px-4 py-3.5">
        <span className="text-read font-semibold">{item.title}</span>{" "}
        {goods ? (
          <span className="text-note text-ink-secondary mt-0.5 line-clamp-2">
            {item.many ? `Gấp nhất: ${goods}` : goods}
          </span>
        ) : null}{" "}
        {numbered && when && item.number ? (
          <span className="text-note text-ink-secondary tabular-nums">{item.number}</span>
        ) : null}{" "}
        <span className="text-note mt-auto flex flex-wrap items-baseline justify-between gap-x-3 pt-2 tabular-nums">
          <span className={cn("font-medium", item.overdue && "text-print-brick font-semibold")}>
            {when ?? item.number}
          </span>{" "}
          {item.amount ? (
            <span className="font-semibold whitespace-nowrap">
              {formatMoney(item.amount.value, item.amount.currency)}
            </span>
          ) : null}
        </span>
      </span>
    </Link>
  );
}

const OFFERS = [
  {
    href: STORE_ROUTES.catalog.list,
    title: "Đặt in mặt hàng mới",
    says: "Chọn ly hoặc túi trong danh mục rồi thiết kế ngay trên đó.",
  },
  {
    href: STORE_ROUTES.design.projects,
    title: "Mở dự án thiết kế",
    says: "Các mẫu đang vẽ, gom theo từng dự án để xin một báo giá.",
  },
  {
    href: STORE_ROUTES.chat.list,
    title: "Nhắn cho chúng tôi",
    says: "Nhân viên kinh doanh trả lời ngay trong cuộc trò chuyện của Quý khách.",
  },
] as const;

/** What one may start instead, in the places no work takes: the row keeps its height, whatever waits. */
function OfferCard({ href, title, says }: (typeof OFFERS)[number]) {
  return (
    <Link
      href={href}
      className={cn(
        card,
        "border-border-default hover:bg-bg-subtle flex flex-col border px-5 py-4 transition-colors",
      )}
    >
      <span className="text-read flex items-center justify-between gap-3 font-semibold">
        {title}
        <ArrowRight
          aria-hidden="true"
          className="size-5 shrink-0 transition-transform group-hover:translate-x-1"
        />
      </span>{" "}
      <span className="text-note text-ink-secondary mt-1 text-pretty">{says}</span>
    </Link>
  );
}

/**
 * What waits for the customer, at the head of their orders (SF-UX-39): said in one sentence, then as cards with their
 * goods. Three things are shown as they are; of more, the three most pressing kinds, and each thing behind a button.
 */
export function WaitingWork() {
  const { known, allowed, isPending, waiting, failed, retry, retrying } = useWaiting();
  const [all, setAll] = useState(false);
  const { total, items } = waiting;
  const reading = !known || isPending;
  const few = items.length <= SHOWN;
  const shown = all || few ? items : byKind(items).slice(0, SHOWN);
  const offers = all ? [] : OFFERS.slice(0, SHOWN - shown.length);
  if (known && !allowed) return null;

  return (
    <section aria-label="Việc đang chờ">
      <div className="flex min-h-11 flex-wrap items-center gap-x-5 gap-y-2">
        <p role="status" className="text-lead">
          {reading ? "Đang xem việc của Quý khách…" : countText(total, failed)}
        </p>
        {!reading && !few ? (
          <button
            type="button"
            aria-expanded={all}
            onClick={() => setAll(!all)}
            className="text-note min-h-11 cursor-pointer font-semibold underline underline-offset-4"
          >
            {all ? "Thu gọn" : `Xem cả ${formatNumber(items.length)} việc`}
          </button>
        ) : null}
        {!reading && failed ? (
          <button
            type="button"
            disabled={retrying}
            onClick={retry}
            className={cta({ look: "outline" })}
          >
            {retrying ? "Đang tải lại…" : "Tải lại"}
          </button>
        ) : null}
      </div>
      <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {reading
          ? Array.from({ length: SHOWN }, (_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className="bg-bg-subtle min-h-36 animate-pulse rounded-[var(--r-md)] motion-reduce:animate-none"
              />
            ))
          : shown.map((item) => (
              <li key={item.key} className="grid">
                <WaitingCard item={item} numbered={all} />
              </li>
            ))}
        {reading
          ? null
          : offers.map((offer) => (
              <li key={offer.href} className="hidden md:grid">
                <OfferCard {...offer} />
              </li>
            ))}
      </ul>
    </section>
  );
}
