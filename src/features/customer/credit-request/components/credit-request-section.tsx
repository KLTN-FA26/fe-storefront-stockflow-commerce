"use client";

import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { Notice } from "@/components/storefront/desk/notice";
import { STORE_ROUTES } from "@/constants";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { CREDIT_REQUEST_STATUS_LABELS, isOpen } from "../lifecycle";
import { useMyCreditRequests } from "../queries";
import { NewRequestButton } from "./new-request-button";

import type { CreditRequest } from "../schemas";

/** What was asked and how it stands; once approved, what was granted leads: it is that sum the page counts with. */
function RequestWords({ request }: { request: CreditRequest }) {
  const { status, currency, requestedLimit, requestedTermDays, approvedLimit } = request;
  const label = CREDIT_REQUEST_STATUS_LABELS[status];
  const asked = formatMoney(requestedLimit, currency);
  const sent = `ngày ${formatDate(request.submittedAt)}`;
  const granted = status === "APPROVED" && approvedLimit != null;
  return (
    <>
      <span className="min-w-0 flex-1 tabular-nums">
        <span className="block font-semibold">
          {granted
            ? `${label} ${formatMoney(approvedLimit, currency)}, trả sau ${request.approvedTermDays ?? requestedTermDays} ngày`
            : `${asked}, trả sau ${requestedTermDays} ngày`}
        </span>
        <span className="text-ink-secondary block">
          {granted ? `Đề nghị ${asked} · gửi ${sent}` : `Gửi ${sent}`}
        </span>
      </span>
      {granted ? null : <span className="text-right font-medium">{label}</span>}
    </>
  );
}

/**
 * What the customer has asked for (handoff A3; kltn-docs 18 §4.1 step 5), newest first, and the way to ask: hidden while
 * one request is open, since a customer has at most one (BE CREDIT_REQUEST_ALREADY_OPEN). Each line opens
 * `/credit-requests/{id}`.
 */
export function CreditRequestSection({ enabled }: { enabled: boolean }) {
  const query = useMyCreditRequests(0, enabled);
  if (!enabled || query.isPending) return null;
  const items = query.data?.items ?? [];
  const waiting = items.some((request) => isOpen(request.status));

  return (
    <section aria-labelledby="credit-requests-heading">
      <h2 id="credit-requests-heading" className="text-sub font-semibold">
        Đề nghị cấp hạn mức
      </h2>
      {query.isError ? (
        <Notice
          className="mt-3"
          title="Chưa tải được các đề nghị đã gửi."
          retrying={query.isFetching}
          onRetry={() => void query.refetch()}
        />
      ) : items.length === 0 ? (
        <p className="text-note mt-1 text-pretty">
          Quý khách cần hạn mức cao hơn hoặc được trả chậm hơn? Gửi đề nghị để chúng tôi xem xét.
        </p>
      ) : (
        <ul className="border-border-default mt-2 border-t">
          {items.map((request) => (
            <li key={request.id} className="border-border-default border-b">
              <Link
                href={STORE_ROUTES.account.creditRequest(request.id)}
                className="hover:bg-bg-subtle text-note -mx-2 flex items-center gap-3 rounded-[var(--r-sm)] px-2 py-2.5"
              >
                <RequestWords request={request} />
                <ChevronRight aria-hidden="true" className="text-ink-secondary size-4 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {query.isSuccess && !waiting ? (
        <NewRequestButton className="mt-4">Gửi đề nghị cấp hạn mức</NewRequestButton>
      ) : null}
    </section>
  );
}
