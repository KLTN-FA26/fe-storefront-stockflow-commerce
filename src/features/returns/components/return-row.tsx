"use client";

import { STORE_ROUTES } from "@/constants";
import { DealRow } from "@/components/storefront/desk/deal-row";
import { useSeen } from "@/hooks/use-seen";
import { goodsOfDeal } from "@/lib/domain/goods-count";
import { lastDayToSendBack } from "@/lib/domain/return-window";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import {
  RETURN_REASON_LABEL,
  refusalReasonText,
  returnStatusMeta,
  useMyReturn,
  type CustomerReturn,
  type ReturnRow,
} from "@/lib/returns";

import { countText, returnedGoods, useOrderLines } from "../goods";

/** What the state asks of the customer, or how it ended: with what money, or why without any. */
function noteOf(row: ReturnRow, request: CustomerReturn | undefined): string | null {
  switch (row.status) {
    case "REQUESTED":
      return request && !request.evidence?.length ? "Cần ít nhất một ảnh chụp lỗi" : null;
    case "AWAITING_RETURN": {
      const lastDay = lastDayToSendBack(row.returnDeadline);
      return lastDay ? `Hạn ${formatDate(lastDay)}` : null;
    }
    case "REJECTED":
      return request?.rejectionReason ?? null;
    case "RESOLVED": {
      const refunded = (row.refundedAmount ?? 0) + (row.offsetAmount ?? 0);
      if (refunded > 0) return formatMoney(refunded, row.currency ?? "VND");
      // Audit r2 money L-6 (BE r3c): why nothing was refunded, in the list already.
      const reason = refusalReasonText({
        refusalReason: row.refusalReason,
        refusalReasonLabel: request?.refusalReasonLabel,
      });
      return reason && `Lý do không hoàn: ${reason}`;
    }
    default:
      return null;
  }
}

/**
 * One return of the list. The BE lists neither the goods nor their picture: they are read from the return and its order
 * once the row is near the window; a row that cannot be told by its goods goes by its number.
 */
export function ReturnRowItem({ row }: { row: ReturnRow }) {
  const [ref, seen] = useSeen<HTMLElement>();
  const request = useMyReturn(row.id, seen);
  const ordered = useOrderLines(row.orderId, seen);
  const reading = !request.isError && (request.isPending || ordered.isPending);
  const goods = request.data && !reading ? returnedGoods(request.data, ordered.data) : [];
  const [first] = goods;
  const reason = RETURN_REASON_LABEL[row.reasonCode];
  const noPhoto = row.status === "REQUESTED" && request.data?.evidence?.length === 0;
  return (
    <DealRow
      ref={ref}
      href={STORE_ROUTES.account.returns.detail(row.id)}
      label={`Xem yêu cầu trả hàng ${row.rmaNumber}`}
      picture={{ said: first?.said ?? [], src: first?.src, pending: reading }}
      title={
        reading ? (
          <span className="bg-bg-muted my-1 block h-5 w-3/5 animate-pulse rounded-[var(--r-sm)] motion-reduce:animate-none" />
        ) : (
          ((first && goodsOfDeal(first.name, goods.length)) ?? row.rmaNumber)
        )
      }
      meta={
        <>
          <span className="block">
            {goods.length > 0 ? `${countText(goods)} · ${reason}` : reason}
          </span>
          <span className="block">
            {row.orderNumber ? `Đơn ${row.orderNumber} · ` : null}
            {formatDate(row.requestedAt)}
          </span>
        </>
      }
      // A return settled with no money reads "Đã xử lý, không hoàn tiền", never "Được hoàn tiền" (SF-01).
      state={returnStatusMeta(row).label}
      waiting={row.status === "AWAITING_RETURN" || noPhoto}
      note={noteOf(row, request.data)}
    />
  );
}
