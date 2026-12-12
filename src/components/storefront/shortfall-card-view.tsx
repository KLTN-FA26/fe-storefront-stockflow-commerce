import { ToneBadge } from "@/components/storefront/tone-badge";
import { formatDate } from "@/lib/format/date";
import {
  SHORTFALL_TEXT as T,
  canChooseShortfall,
  chosenShortfallLabel,
  makeUpPending,
  shortfallReasonText,
  shortfallStatusMeta,
  shortfallThresholdText,
  type CustomerShortfallCard,
  type ShortfallChoice,
} from "@/lib/domain/shortfall-card";

import { ShortfallChoiceForm } from "./shortfall-choice-form";

/** Dòng thiếu theo SKU: thùng giao / đã nhận / thiếu + nhóm lý do (không LPN, không sự cố — 16 BR-07). */
function ShortfallLines({ lines }: { lines: CustomerShortfallCard["lines"] }) {
  return (
    <ul className="space-y-1.5 text-sm" aria-label="Sản phẩm giao thiếu">
      {lines.map((line) => {
        const reason = shortfallReasonText(line.reasons);
        return (
          <li key={line.orderLineId}>
            <span className="text-ink-primary font-medium">{line.productName ?? line.sku}</span>
            <span className="text-ink-secondary block text-xs tabular-nums">
              {T.line(line.shipmentCartons, line.receivedCartons, line.missingCartons)}
              {reason ? ` · ${reason}` : ""}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Câu theo trạng thái (17 §5.8): hạn chọn, chờ Sale, đã thực hiện, đã thay, hết hiệu lực. */
function ShortfallStanding({ card }: { card: CustomerShortfallCard }) {
  const chosen = chosenShortfallLabel(card);
  const lines: string[] = [];
  if (chosen) lines.push(`${T.chosen}: ${chosen}`);
  if (card.status === "SENT" && card.chooseDueOn) {
    const due = formatDate(card.chooseDueOn);
    lines.push(card.legacyContract ? T.dueLegacy(due) : T.due(due));
  }
  if (card.status === "ANSWERED") lines.push(T.awaitingSales);
  if (card.status === "EXECUTED" && card.executedAt)
    lines.push(T.executed(formatDate(card.executedAt)));
  if (makeUpPending(card)) lines.push(T.makeUpPending);
  if (card.status === "EXECUTED" && card.makeUpShipmentCode)
    lines.push(T.makeUp(card.makeUpShipmentCode));
  if (card.status === "SUPERSEDED") lines.push(T.superseded);
  if (card.status === "EXPIRED") lines.push(T.expired);
  if (lines.length === 0) return null;
  return (
    <div className="space-y-0.5 text-sm">
      {lines.map((text) => (
        <p key={text} className="text-ink-secondary">
          {text}
        </p>
      ))}
    </div>
  );
}

/**
 * Thẻ "Giao thiếu N thùng" như khách thấy — dùng ở trang đơn và trong chat (16 §4.6 bước 22a, 17 §4.16 bước 69): đầu thẻ
 * (đợt, chuyến, ngày giao), dòng thiếu, ngưỡng, các hướng kèm hệ quả, hạn chọn; chọn + xác nhận khi thẻ chờ khách chọn.
 * Không dữ liệu nội bộ: không LPN, sự cố, ảnh, ghi chú, tên nhân viên. Không tự gọi API — `onChoose` do nơi dùng nối.
 */
export function ShortfallCardView({
  card,
  canAct,
  pending,
  error,
  onChoose,
}: {
  card: CustomerShortfallCard;
  /** Khách (chủ đơn) được chọn trên màn này. */
  canAct: boolean;
  pending: boolean;
  error: string | null;
  onChoose: (choice: ShortfallChoice) => void;
}) {
  const status = shortfallStatusMeta(card.status);
  const meta = [
    card.deliveryBatchSeq != null ? T.batch(card.deliveryBatchSeq) : null,
    card.tripCode ? T.trip(card.tripCode) : null,
    card.deliveredOn ? T.deliveredOn(formatDate(card.deliveredOn)) : null,
  ].filter(Boolean);
  return (
    <article
      aria-label={T.title(card.missingCartons)}
      className="border-border-default bg-bg-surface space-y-3 rounded-[var(--r-lg)] border p-[var(--card-pad)] shadow-[var(--sh-sm)]"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-display text-ink-primary text-base font-semibold">
            {T.title(card.missingCartons)}
          </h3>
          {meta.length > 0 ? (
            <p className="text-ink-tertiary text-xs tabular-nums">{meta.join(" · ")}</p>
          ) : null}
        </div>
        <ToneBadge size="sm" {...status} />
      </header>
      <ShortfallLines lines={card.lines} />
      <p className="text-ink-secondary text-sm">{shortfallThresholdText(card)}</p>
      {canAct && canChooseShortfall(card) ? (
        <ShortfallChoiceForm card={card} pending={pending} error={error} onChoose={onChoose} />
      ) : null}
      <ShortfallStanding card={card} />
    </article>
  );
}
