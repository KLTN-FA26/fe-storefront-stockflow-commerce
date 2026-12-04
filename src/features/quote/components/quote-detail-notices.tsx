import { FLOW_TEXT } from "@/constants/quote-quote-detail-screen-text";

import { Alert } from "@/components/shared";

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
  return (
    <>
      {error ? <QuoteStaleNotice error={error} onRetry={onRetry} retrying={retrying} /> : null}
      {expiredRefusal ? (
        <div role="alert">
          <Alert tone="warning" title={FLOW_TEXT.quoteDetailScreenText2}>
            {describeQuoteError(expiredRefusal)}
          </Alert>
        </div>
      ) : null}
      {legacy ? (
        <Alert tone="info" title={FLOW_TEXT.quoteDetailScreenText3}>
          {FLOW_TEXT.quoteDetailScreenText4}
        </Alert>
      ) : null}
    </>
  );
}
