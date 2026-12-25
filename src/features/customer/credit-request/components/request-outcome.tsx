import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { textLink } from "../../shared/links";
import { sheet } from "../../shared/sheet";
import { CREDIT_REQUEST_STATUS_LABELS, isOpen } from "../lifecycle";

import type { CreditRequest } from "../schemas";
import type { ReactNode } from "react";

const writeToUs = (
  <Link href={STORE_ROUTES.chat.new} className={textLink}>
    nhắn cho chúng tôi
  </Link>
);

/** What the answer says under its first line; the accountant's own words are the customer's to read. */
function answer(request: CreditRequest): ReactNode {
  const { status, decisionNote } = request;
  if (isOpen(status)) return "Chúng tôi báo cho Quý khách khi có kết quả.";
  if (status === "APPROVED") return decisionNote ?? null;
  if (status === "REJECTED") {
    return decisionNote ? `Lý do: ${decisionNote}` : <>Để biết thêm, Quý khách {writeToUs}.</>;
  }
  return null;
}

/** Our answer to a request, as a letter: where it stands, what was granted, and why. */
export function RequestOutcome({
  request,
  children,
}: {
  request: CreditRequest;
  /** What the customer may still do about it. */
  children?: ReactNode;
}) {
  const { status, approvedLimit, approvedTermDays, decidedAt, currency } = request;
  const said = answer(request);
  const granted = status === "APPROVED";
  return (
    <section
      aria-labelledby="credit-request-outcome"
      {...sheet}
      className="bg-bg-surface text-ink-primary flex min-h-[16rem] flex-col px-7 pt-6 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h2
        id="credit-request-outcome"
        className={granted ? "text-support font-semibold" : "text-section font-semibold"}
      >
        {CREDIT_REQUEST_STATUS_LABELS[status]}
      </h2>
      {decidedAt ? (
        <p className="text-note text-ink-secondary tabular-nums">Ngày {formatDate(decidedAt)}</p>
      ) : null}
      {granted ? (
        <div className="mt-8">
          <p className="text-note text-ink-secondary">Hạn mức được cấp</p>
          <p className="text-section font-semibold tabular-nums">
            {formatMoney(approvedLimit ?? 0, currency)}
          </p>
          {approvedTermDays != null ? (
            <p className="text-support">Trả trong {approvedTermDays} ngày sau khi giao hàng.</p>
          ) : null}
        </div>
      ) : null}
      {said ? <p className="text-support mt-4 text-pretty whitespace-pre-line">{said}</p> : null}
      {children ? <div className="mt-auto pt-6">{children}</div> : null}
    </section>
  );
}
