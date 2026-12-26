import { wantedDays } from "./request-words";

import type { ReactNode } from "react";
import type { ProjectQuoteRequest } from "../types";

/**
 * The slip beside a request: when and where to its goods are wanted. What was asked, not what is agreed, which the
 * contract says. A merge ask goes by the quote it joins, and has none of its own.
 */
export function RequestSlip({
  request,
  children,
}: {
  request: ProjectQuoteRequest;
  /** What became of it as a merge ask, with the way to take that back. */
  children?: ReactNode;
}) {
  // One that was not merged, or that the customer kept apart, goes on as a request of its own.
  const { merge, status } = request;
  const own =
    !merge || merge.state === "DECLINED" || (merge.state === "WITHDRAWN" && status === "OPEN");
  const days = own ? wantedDays(request) : [];
  const place = own ? request.deliveryAddressLabel : null;
  const delivered = days.length > 0 || Boolean(place);
  if (!delivered && !children) return null;
  return (
    <section
      aria-labelledby="request-slip-heading"
      data-sheet=""
      className="bg-bg-surface text-ink-primary px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h2 id="request-slip-heading" className="text-sub font-semibold">
        {delivered ? "Giao hàng" : "Gộp vào báo giá"}
      </h2>
      {delivered ? (
        <dl className="text-note border-border-default mt-3 grid gap-y-3 border-t pt-4">
          {days.length > 0 ? (
            <div>
              <dt className="text-ink-secondary">Ngày giao mong muốn</dt>
              {days.map((day) => (
                <dd key={day} className="text-support font-semibold tabular-nums">
                  {day}
                </dd>
              ))}
            </div>
          ) : null}
          {place ? (
            <div>
              <dt className="text-ink-secondary">Nơi giao</dt>
              <dd className="text-pretty break-words">{place}</dd>
            </div>
          ) : null}
        </dl>
      ) : null}
      {children ? <div className="mt-4">{children}</div> : null}
    </section>
  );
}
