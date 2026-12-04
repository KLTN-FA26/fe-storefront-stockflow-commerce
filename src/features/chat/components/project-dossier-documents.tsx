import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { MergeAskStatus } from "@/components/storefront/merge-ask";
import { StatusBadge } from "@/components/storefront/status-badge";
import { ToneBadge } from "@/components/storefront/tone-badge";
import { QUOTE_REVISING_STATUS, quoteStatusMetaOf } from "@/lib/domain/status-map";

import type { ProjectDossierData } from "../project-dossier-schemas";

export function ProjectDossierDocuments({
  data,
  onNavigate,
}: {
  data: ProjectDossierData;
  onNavigate: () => void;
}) {
  return (
    <>
      <section className="space-y-3">
        <h2 className="font-semibold">{P.requests}</h2>
        {data.requests.length === 0 ? (
          <p>{P.noDocuments}</p>
        ) : (
          data.requests.map((request) => (
            <article
              key={request.id}
              className="border-border-default space-y-1 rounded-[var(--r-md)] border p-3"
            >
              <p>{P.request(request.lineCount)}</p>
              <p className="text-ink-secondary text-sm">{request.deliveryAddressLabel}</p>
              <MergeAskStatus merge={request.merge} />
              {request.outcome ? (
                <p className="text-sm">
                  {request.outcome === "MERGED"
                    ? P.merged
                    : request.outcome === "CLOSED_BY_STAFF"
                      ? P.closedByStaff
                      : request.outcome === "QUOTED"
                        ? P.quoted
                        : P.closed}
                </p>
              ) : null}
              {request.outcome === "QUOTED" && request.quoteId && request.quoteNumber ? (
                <Link
                  className="text-accent inline-flex min-h-11 items-center"
                  href={STORE_ROUTES.account.quotes.detail(request.quoteId)}
                  onClick={onNavigate}
                >
                  {P.viewQuote(request.quoteNumber)}
                </Link>
              ) : null}
              {request.card ? (
                <Link
                  className="text-accent inline-flex min-h-11 items-center"
                  href={STORE_ROUTES.chat.detail(request.card.conversationId)}
                  onClick={onNavigate}
                >
                  {P.viewCard}
                </Link>
              ) : null}
            </article>
          ))
        )}
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">{P.quotes}</h2>
        {data.quotes.length === 0 ? (
          <p>{P.noDocuments}</p>
        ) : (
          data.quotes.map(({ quote }) => (
            <article
              key={quote.id}
              className="border-border-default space-y-1 rounded-[var(--r-md)] border p-3"
            >
              <Link
                className="text-accent inline-flex min-h-11 items-center"
                href={STORE_ROUTES.account.quotes.detail(quote.id)}
              >
                {quote.number}
              </Link>
              {quote.kind === "SUPPLEMENT" && quote.baseNumber ? (
                <p className="text-sm">{S.listOf(quote.baseNumber)}</p>
              ) : null}
              {quote.revising && quote.revisionCause === "SALES_WITHDRAWN" ? (
                <>
                  <ToneBadge label={P.salesWithdrawn} tone={QUOTE_REVISING_STATUS.tone} size="sm" />
                  {quote.revisionNote ? (
                    <p className="text-ink-secondary text-sm">
                      {P.salesWithdrawnNote(quote.revisionNote)}
                    </p>
                  ) : null}
                </>
              ) : (
                <ToneBadge {...quoteStatusMetaOf(quote.status, quote.kind, P.status)} size="sm" />
              )}
            </article>
          ))
        )}
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">{P.orders}</h2>
        {data.orders.length === 0 ? (
          <p>{P.noDocuments}</p>
        ) : (
          data.orders.map((order) => (
            <article
              key={order.id}
              className="border-border-default space-y-1 rounded-[var(--r-md)] border p-3"
            >
              <Link
                className="text-accent inline-flex min-h-11 items-center"
                href={STORE_ROUTES.account.orders.detail(order.id)}
              >
                {order.number}
              </Link>
              <StatusBadge domain="order" status={order.status} size="sm" />
              {order.amendments.map((amendment) => (
                <p key={amendment.supplementNumber} className="text-sm">
                  {S.amendedBy(amendment.supplementNumber)}
                </p>
              ))}
              {order.contract ? (
                <p className="text-sm">
                  {P.contracts}: {order.contract.contract.number}{" "}
                  <StatusBadge
                    domain="contract"
                    status={order.contract.contract.status}
                    size="sm"
                  />
                </p>
              ) : null}
            </article>
          ))
        )}
      </section>
    </>
  );
}
