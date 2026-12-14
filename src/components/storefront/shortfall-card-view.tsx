import { ToneBadge } from "@/components/storefront/tone-badge";
import { formatDate } from "@/lib/format/date";
import {
  SHORTFALL_CHOICE_CONSEQUENCE,
  SHORTFALL_TEXT as T,
  chosenShortfallText,
  makeUpPending,
  offeredShortfallOptions,
  shortfallChoiceLabel,
  shortfallReasonText,
  shortfallStatusMeta,
  shortfallThresholdText,
  type CustomerShortfallCard,
} from "@/lib/domain/shortfall-card";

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

/** Các hướng Sale còn chọn được và hệ quả tiền của từng hướng — chỉ để khách đọc, không có nút chọn (GT-43). */
function ShortfallOptions({ card }: { card: CustomerShortfallCard }) {
  const options = offeredShortfallOptions(card);
  if (options.length === 0) return null;
  return (
    <div className="space-y-1.5">
      <p className="text-ink-primary text-sm font-medium">{T.optionsLabel}</p>
      <ul className="space-y-1.5 text-sm" aria-label={T.optionsLabel}>
        {options.map((option) => (
          <li
            key={option.choice}
            className="border-border-default rounded-[var(--r-md)] border p-3"
          >
            <span className="text-ink-primary block font-medium">
              {shortfallChoiceLabel(option.choice, option.targetBatchSeq)}
            </span>
            <span className="text-ink-secondary block text-xs">
              {SHORTFALL_CHOICE_CONSEQUENCE[option.choice]}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Câu theo trạng thái (17 §5.8, GT-43): chờ Sale xử lý → liên hệ Sale trước hạn; đã chốt → ai chốt hướng nào; đã thực
 * hiện → ngày, tiến độ giao bù hoặc tiền sau khi bớt; đã thay, hết hiệu lực.
 */
function ShortfallStanding({ card }: { card: CustomerShortfallCard }) {
  const chosen = chosenShortfallText(card);
  const lines: string[] = [];
  if (card.status === "SENT") {
    const due = card.chooseDueOn ? formatDate(card.chooseDueOn) : null;
    lines.push(due === null ? T.contactSales : card.legacyContract ? T.dueLegacy(due) : T.due(due));
  }
  if (chosen) lines.push(chosen);
  if (card.status === "ANSWERED") lines.push(T.awaitingSales);
  if (card.status === "EXECUTED" && card.executedAt)
    lines.push(T.executed(formatDate(card.executedAt)));
  if (makeUpPending(card)) lines.push(T.makeUpPending);
  if (card.status === "EXECUTED" && card.makeUpShipmentCode)
    lines.push(T.makeUp(card.makeUpShipmentCode));
  if (card.status === "EXECUTED" && card.choice === "REDUCE") lines.push(T.reducedMoney);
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
 * (đợt, chuyến, ngày giao), dòng thiếu, ngưỡng, các hướng kèm hệ quả, hạn thống nhất với Sale, hướng Sale đã chốt và tiến
 * độ. GT-43: chỉ để xem — khách không chọn trên thẻ, Sale thống nhất với khách rồi ghi. Không dữ liệu nội bộ: không LPN,
 * sự cố, ảnh, ghi chú, tên nhân viên.
 */
export function ShortfallCardView({ card }: { card: CustomerShortfallCard }) {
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
      <ShortfallOptions card={card} />
      <ShortfallStanding card={card} />
    </article>
  );
}
