import { HistoryFold } from "@/components/storefront/desk/history-fold";
import { formatDateTime } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

import { QUOTE_STATUS_META } from "../lifecycle";
import { customerHistory } from "../selectors";

import type { Quote } from "../types";

/** Status changes, oldest first, in the customer's words (BE history rows). */
export function QuoteHistory({ quote }: { quote: Pick<Quote, "history" | "revision"> }) {
  return (
    <HistoryFold
      title="Lịch sử báo giá"
      items={customerHistory(quote.history, quote.revision).map((entry) => ({
        id: `${entry.toStatus}-${entry.changedAt}`,
        label: QUOTE_STATUS_META[entry.toStatus].label,
        time: formatDateTime(entry.changedAt),
        ...(entry.revision == null
          ? {}
          : { description: `Bản sửa số ${formatNumber(entry.revision)}` }),
      }))}
    />
  );
}
