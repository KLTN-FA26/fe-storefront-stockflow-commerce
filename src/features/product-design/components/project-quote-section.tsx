"use client";

import { RotateCw } from "lucide-react";
import { useState } from "react";

import { DESIRED_DATES_LABELS } from "@/constants/desired-delivery-dates";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";
import { QuoteRequestProgress } from "@/features/quote-request-progress";

import {
  currentQuoteRequest,
  openQuoteRequest,
  useProjectQuoteRequests,
  visibleQuoteRequests,
} from "../quote-request-queries";
import { reservedQuoteDesignIds } from "../quote-request-rules";
import type { Design, DesignProject, ProjectQuoteRequest } from "../types";
import { DesignStatusBadge } from "./design-status-badge";
import { ProjectQuoteDialog } from "./project-quote-dialog";
import { ProjectMergeAsk } from "./project-merge-ask";
import { useProjectQuoteWithdraw } from "./project-quote-withdraw";
import {
  ACTION_BUTTON,
  AnsweringQuoteLink,
  QuoteRequestStatusBadge,
  cartonsLabel,
  desiredDateLabel,
} from "./quote-request-parts";

/**
 * A project request: its status, how many of its designs are approved ("Đã duyệt x/y": Sales quote
 * it once all are), the shared date, and each design with its status, cartons, SKU and the reason
 * it was returned.
 */
function ProjectQuoteFacts({
  request,
  offered,
  history,
}: {
  request: ProjectQuoteRequest;
  offered: boolean;
  history: boolean;
}) {
  return (
    <div className="bg-bg-subtle grid gap-2 rounded-[var(--r-md)] p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <QuoteRequestStatusBadge request={request} />
        {request.status === "OPEN" ? (
          <span className="text-ink-secondary tabular-nums">
            Đã duyệt {formatNumber(request.approvedCount)}/{formatNumber(request.lineCount)}
          </span>
        ) : null}
        {!request.merge && (request.desiredDeliveryDate || request.desiredDeliveryDates?.length) ? (
          <span className="text-ink-secondary tabular-nums">
            Ngày giao:{" "}
            <span className="text-ink-primary font-medium">
              {desiredDateLabel(request.desiredDeliveryDate, request.desiredDeliveryDates)}
            </span>
          </span>
        ) : null}
        {!request.merge &&
        request.desiredBatchCount != null &&
        (request.desiredDeliveryDates?.length ?? 0) < 2 ? (
          <span className="text-ink-primary font-medium tabular-nums">
            {DESIRED_DATES_LABELS.batchCountOnly(request.desiredBatchCount)}
          </span>
        ) : null}
      </div>
      {!request.merge && request.deliveryAddressLabel ? (
        <p className="text-ink-secondary">
          {L.address}:{" "}
          <span className="text-ink-primary font-medium">{request.deliveryAddressLabel}</span>
        </p>
      ) : null}
      <ul aria-label="Các bản trong yêu cầu" className="grid gap-2">
        {request.lines.map((line) => (
          <li key={line.designId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span
              className={cn(
                "min-w-0 flex-1 truncate",
                history ? "text-ink-secondary" : "text-ink-primary",
              )}
            >
              {line.designName}
            </span>
            {line.designStatus === "APPROVED" ? null : (
              <DesignStatusBadge
                status={line.designStatus}
                returned={line.designStatus === "DRAFT" && !!line.returnReason}
              />
            )}
            <span
              className={cn("tabular-nums", history ? "text-ink-secondary" : "text-ink-primary")}
            >
              {cartonsLabel(line.cartons)}
            </span>
            {line.customerSku ? (
              <span className="text-ink-tertiary basis-full font-mono text-xs break-all">
                {line.customerSku}
              </span>
            ) : null}
            {line.returnReason ? (
              <span className="text-ink-secondary basis-full">
                Lý do trả lại: {line.returnReason}
              </span>
            ) : null}
          </li>
        ))}
      </ul>
      <ProjectMergeAsk projectId={request.projectId} request={request} offered={offered} />
      <AnsweringQuoteLink request={request} />
    </div>
  );
}

/**
 * Project quote facts and request editing. The steps own the request CTA on an active project;
 * standalone and closed-project sections own it themselves. History follows active requests.
 */
function ProjectQuoteRequestSection({
  project,
  designs,
  asking: askingProp,
  onAskingChange,
  request,
  secondary = false,
}: {
  request?: ProjectQuoteRequest;
  secondary?: boolean;
  project: DesignProject;
  /** Undefined while the designs are read. */
  designs: readonly Design[] | undefined;
  /** The ask dialog is open; the page's step bar opens it too. Its own state when not given. */
  asking?: boolean | undefined;
  onAskingChange?: ((open: boolean) => void) | undefined;
}) {
  const requests = useProjectQuoteRequests(project.id);
  const offered = useHasPermission(PERM.designQuoteRequest);
  const [askingOwn, setAskingOwn] = useState(false);
  const [editing, setEditing] = useState(false);
  const asking = askingProp ?? askingOwn;
  const setAsking = onAskingChange ?? setAskingOwn;
  const current = request ?? currentQuoteRequest(requests.data);
  // A merge ask waiting for Sales is open, yet no design joins or edits it here (flow audit §4.1).
  const open = request
    ? request.status === "OPEN" && !isPendingMergeAsk(request)
      ? request
      : null
    : openQuoteRequest(requests.data);
  // Until the requests are read, an add could not tell a new request from the open one (and its
  // lines' cartons): nothing is offered, and a failed read says so with "Thử lại" below.
  const read = requests.isSuccess;
  // Nothing left to add: every design that can join is on the open request already.
  const reserved = reservedQuoteDesignIds(requests.data);
  const locked =
    designs === undefined ||
    !designs.some((design) => design.status === "APPROVED" && !reserved.has(design.id));
  const ownsAsk = !secondary && (!onAskingChange || project.status !== "ACTIVE");
  const history =
    current?.status === "CLOSED" &&
    current.closedOutcome !== "QUOTED" &&
    current.closedOutcome !== "MERGED";
  // "Rút yêu cầu báo giá": only while a request is open (Sales have not quoted it yet).
  const withdraw = useProjectQuoteWithdraw(project, open);
  const dialogs = offered ? (
    <>
      {!secondary ? (
        <ProjectQuoteDialog
          mode="add"
          project={project}
          designs={designs ?? []}
          current={open}
          open={asking && read}
          onOpenChange={setAsking}
        />
      ) : null}
      <ProjectQuoteDialog
        mode="edit"
        project={project}
        designs={designs ?? []}
        current={open}
        open={editing}
        onOpenChange={setEditing}
      />
    </>
  ) : null;
  // Nothing to ask over yet and nothing asked: the page's steps say what comes first (sf-12).
  if (!current && !requests.isError && (!offered || locked)) return null;
  // Nothing asked yet on an open project whose steps hold the ask: no second "Yêu cầu báo giá" card,
  // only the dialog those steps open. A closed project has no steps: its ask is here.
  if (!current && !requests.isError && onAskingChange && project.status === "ACTIVE") {
    return dialogs;
  }
  return (
    <section
      aria-labelledby={"project-quote-title-" + (current?.id ?? project.id)}
      className={cn(
        "bg-bg-surface border-border-default grid gap-3 rounded-[var(--r-lg)] border p-[var(--card-pad)]",
        history ? "text-ink-secondary bg-bg-subtle" : "shadow-[var(--card-shadow)]",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2
            id={"project-quote-title-" + (current?.id ?? project.id)}
            className="text-ink-primary text-base font-semibold"
          >
            {secondary && history ? "Lịch sử" : L.projectQuotes}
          </h2>
          {!secondary && history ? <p className="text-ink-tertiary text-xs">Lịch sử</p> : null}
        </div>
        {offered && read && !(current && isPendingMergeAsk(current)) ? (
          <div className="flex flex-wrap gap-2">
            {ownsAsk && open && !locked ? (
              <Button
                type="button"
                variant="outline"
                className={ACTION_BUTTON}
                onClick={() => setAsking(true)}
              >
                {L.askMore}
              </Button>
            ) : null}
            {open ? (
              // An open request is changed, never doubled.
              <Button
                type="button"
                variant="outline"
                className={ACTION_BUTTON}
                onClick={() => setEditing(true)}
              >
                {L.editRequest}
              </Button>
            ) : locked || !ownsAsk ? null : (
              <Button
                type="button"
                variant="outline"
                className={ACTION_BUTTON}
                onClick={() => setAsking(true)}
              >
                {current?.closedOutcome === "QUOTED" || current?.closedOutcome === "MERGED"
                  ? L.askMore
                  : L.askQuote}
              </Button>
            )}
            {withdraw.button}
          </div>
        ) : null}
      </div>
      {withdraw.notices}
      {requests.isPending ? (
        <Skeleton className="h-16 w-full rounded-[var(--r-md)]" />
      ) : requests.isError ? (
        <div className="text-ink-secondary flex flex-wrap items-center gap-2 text-sm">
          <span>Chưa tải được yêu cầu báo giá của dự án.</span>
          <Button
            type="button"
            variant="ghost"
            className={cn(ACTION_BUTTON, "px-3")}
            disabled={requests.isFetching}
            onClick={() => void requests.refetch()}
          >
            <RotateCw aria-hidden className="size-4" />
            Thử lại
          </Button>
        </div>
      ) : current ? (
        <ProjectQuoteFacts request={current} offered={offered} history={history} />
      ) : (
        <p className="text-ink-tertiary text-sm">Dự án chưa có yêu cầu báo giá nào.</p>
      )}
      {current && !history ? <QuoteRequestProgress requestId={current.id} /> : null}
      {dialogs}
    </section>
  );
}

/** One open request per project and address (flow audit §5.2). */
export function ProjectQuoteSection(props: {
  project: DesignProject;
  designs: readonly Design[] | undefined;
  asking?: boolean;
  onAskingChange?: (open: boolean) => void;
}) {
  const requests = useProjectQuoteRequests(props.project.id);
  const [first, ...others] = visibleQuoteRequests(requests.data);
  return (
    <div className="grid gap-4">
      <ProjectQuoteRequestSection key="primary" {...props} {...(first ? { request: first } : {})} />
      {others.map((request) => (
        <ProjectQuoteRequestSection
          key={request.id}
          project={props.project}
          designs={props.designs}
          request={request}
          secondary
        />
      ))}
    </div>
  );
}
