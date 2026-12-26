"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";

import { STORE_ROUTES } from "@/constants";

import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { cn } from "@/lib/cn";
import { orderGroupOf } from "@/lib/domain/order-group";
import { mergeAskSummary } from "@/lib/domain/quote-merge-ask";
import {
  CONTRACT_STATUS,
  ORDER_STATUS,
  quoteStatusMetaOf,
  statusMetaOf,
} from "@/lib/domain/status-map";

import { useProjectDossier } from "../project-dossier-api";

import { LoadError } from "./load-error";

import type { ProjectDossierData } from "../project-dossier-schemas";
import type { ReactNode } from "react";

type Request = ProjectDossierData["requests"][number];
type Quote = ProjectDossierData["quotes"][number]["quote"];

function requestState({ outcome, merge }: Request): string {
  const asked = mergeAskSummary(merge);
  if (asked) return asked.text;
  if (outcome === "MERGED") return "Đã gộp vào báo giá";
  if (outcome === "QUOTED") return "Đã lập báo giá";
  if (outcome === "CLOSED_BY_STAFF") return "Chúng tôi đã đóng yêu cầu";
  return outcome ? "Yêu cầu đã đóng" : "Đang chờ báo giá";
}

function quoteState(quote: Quote): string {
  if (quote.revising && quote.revisionCause === "SALES_WITHDRAWN") {
    const why = quote.revisionNote ? `: ${quote.revisionNote}` : "";
    return `Chúng tôi đã thu hồi để sửa${why}`;
  }
  return quoteStatusMetaOf(quote.status, quote.kind).label;
}

function Papers({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="text-note text-ink-secondary">{title}</h3>
      <ul>{children}</ul>
    </section>
  );
}

function Paper({ href, name, state }: { href: string | null; name: string; state: string }) {
  const body = (
    <>
      <span className="block font-semibold tabular-nums">{name}</span>
      <span className="text-ink-secondary block text-pretty">{state}</span>
    </>
  );
  const shape = "text-note block py-2";
  return (
    <li>
      {href ? (
        <Link href={href} className={cn(shape, "hover:underline")}>
          {body}
        </Link>
      ) : (
        <span className={shape}>{body}</span>
      )}
    </li>
  );
}

/** Every request, quote and order of the project the talk is about, read only when the customer unfolds it. */
export function ProjectPapers({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false);
  const permitted = useHasPermission(PERM.chatRead);
  const panel = useId();
  const query = useProjectDossier(projectId, open && permitted);
  const { data } = query;
  if (!permitted) return null;
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((shown) => !shown)}
        className="text-note flex min-h-11 items-center gap-2 underline underline-offset-4"
      >
        Hồ sơ cả dự án
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 transition-transform motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={panel} hidden={!open} className="space-y-4 pt-2 pb-3">
        {!open ? null : query.isPending ? (
          <p role="status" className="text-note">
            Đang tải hồ sơ
          </p>
        ) : query.error ? (
          <LoadError
            title="Chưa tải được hồ sơ dự án"
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : data ? (
          <>
            {data.requests.length > 0 ? (
              <Papers title="Yêu cầu báo giá">
                {data.requests.map((request) => (
                  <Paper
                    key={request.id}
                    href={
                      request.outcome === "QUOTED" && request.quoteId
                        ? STORE_ROUTES.account.quotes.detail(request.quoteId)
                        : request.card
                          ? STORE_ROUTES.chat.detail(request.card.conversationId)
                          : null
                    }
                    name={`${request.lineCount} thiết kế`}
                    state={requestState(request)}
                  />
                ))}
              </Papers>
            ) : null}
            {data.quotes.length > 0 ? (
              <Papers title="Báo giá">
                {data.quotes.map(({ quote }) => (
                  <Paper
                    key={quote.id}
                    href={STORE_ROUTES.account.quotes.detail(quote.id)}
                    name={quote.number}
                    state={
                      quote.kind === "SUPPLEMENT" && quote.baseNumber
                        ? `Bổ sung của ${quote.baseNumber}. ${quoteState(quote)}`
                        : quoteState(quote)
                    }
                  />
                ))}
              </Papers>
            ) : null}
            {data.orders.length > 0 ? (
              <Papers title="Đơn hàng">
                {data.orders.map((order) => (
                  <Paper
                    key={order.id}
                    href={STORE_ROUTES.account.orders.detail(order.id)}
                    name={order.number}
                    state={[
                      ORDER_STATUS[orderGroupOf(order.status)].label,
                      ...order.amendments.map(
                        ({ supplementNumber }) => `sửa theo báo giá bổ sung ${supplementNumber}`,
                      ),
                      order.contract
                        ? `hợp đồng ${statusMetaOf(CONTRACT_STATUS, order.contract.contract.status, "đang cập nhật").label.toLowerCase()}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  />
                ))}
              </Papers>
            ) : null}
            {data.requests.length + data.quotes.length + data.orders.length === 0 ? (
              <p className="text-note">Dự án này chưa có báo giá, hợp đồng hay đơn hàng.</p>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
