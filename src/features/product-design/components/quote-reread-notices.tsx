"use client";

import { Notice } from "@/components/storefront/desk/notice";

import type { QuoteRequestReread } from "./use-quote-request-reread";

/**
 * What a re-read of the project's request says (`useQuoteRequestReread`): the notice once it is
 * read again ("Yêu cầu vừa thay đổi, vui lòng xem lại."), or that it could not be read, with
 * "Tải lại yêu cầu" to try again.
 */
export function QuoteRereadNotices({ reread }: { reread: QuoteRequestReread }) {
  const { notice, failed, rereading } = reread;
  return (
    <>
      {notice ? (
        <p role="alert" className="text-note text-warning-ink font-semibold text-pretty">
          {notice}
        </p>
      ) : null}
      {failed !== null ? (
        <Notice
          urgent
          title="Yêu cầu vừa thay đổi nhưng chưa tải lại được"
          retryLabel="Tải lại yêu cầu"
          retrying={rereading}
          onRetry={() => void reread.reread(failed)}
        >
          Hãy tải lại rồi xem lại trước khi gửi.
        </Notice>
      ) : null}
    </>
  );
}
