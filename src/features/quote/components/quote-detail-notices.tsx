import { Notice } from "@/components/storefront/desk/notice";

import { describeQuoteError } from "../errors";
import { QuoteStaleNotice } from "./quote-states";

interface QuoteDetailNoticesProps {
  /** A failed re-read while the quote on screen is the last one read. */
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
  /** The answer refused QUOTE_EXPIRED: this refusal, said once above the quote. */
  expiredRefusal: unknown;
  legacy: boolean;
}

/** What the quote page says above the quote: a stale read, an answer refused as expired, a legacy quote. */
export function QuoteDetailNotices({
  error,
  onRetry,
  retrying,
  expiredRefusal,
  legacy,
}: QuoteDetailNoticesProps) {
  if (!error && !expiredRefusal && !legacy) return null;
  return (
    <div className="space-y-4">
      {error ? <QuoteStaleNotice error={error} onRetry={onRetry} retrying={retrying} /> : null}
      {expiredRefusal ? (
        <Notice urgent title="Báo giá đã hết hiệu lực">
          {describeQuoteError(expiredRefusal)}
        </Notice>
      ) : null}
      {legacy ? (
        <Notice title="Báo giá theo mẫu cũ">Quý khách chỉ xem được, không trả lời ở đây.</Notice>
      ) : null}
    </div>
  );
}
