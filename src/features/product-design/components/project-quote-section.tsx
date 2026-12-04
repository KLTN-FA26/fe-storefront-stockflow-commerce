"use client";

import { RotateCw } from "lucide-react";
import { useState } from "react";

import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format";
import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";

import {
  currentQuoteRequest,
  openQuoteRequest,
  useProjectQuoteRequests,
  visibleQuoteRequests,
} from "../quote-request-queries";
import { addRowsOf } from "../quote-request-rules";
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
}: {
  request: ProjectQuoteRequest;
  offered: boolean;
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
        <span className="text-ink-secondary tabular-nums">
          Ngày giao: {desiredDateLabel(request.desiredDeliveryDate)}
        </span>
      </div>
      {request.deliveryAddressLabel ? (
        <p className="text-ink-secondary">
          {L.address}: {request.deliveryAddressLabel}
        </p>
      ) : null}
      <ul aria-label="Các bản trong yêu cầu" className="grid gap-2">
        {request.lines.map((line) => (
          <li key={line.designId} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-ink-primary min-w-0 flex-1 truncate">{line.designName}</span>
            {line.designStatus === "APPROVED" ? null : (
              <DesignStatusBadge
                status={line.designStatus}
                returned={line.designStatus === "DRAFT" && !!line.returnReason}
              />
            )}
            <span className="text-ink-primary tabular-nums">{cartonsLabel(line.cartons)}</span>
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
 * The project's quote request on its page (docs 12 §4.11; only a project asks a quote, BE PR #560):
 * the one open now (else the latest), "Yêu cầu báo giá cả dự án" while none is open, and "Thêm bản
 * vào yêu cầu" / "Sửa yêu cầu báo giá cả dự án" / "Rút yêu cầu báo giá" while one is. A closed project still asks, over its
 * approved designs only. With nothing to ask over and nothing asked it is not shown: the page's
 * steps say what comes first (UI/UX 27/11, sf-12).
 */
function ProjectQuoteRequestSection({
  project,
  designs,
  asking: askingProp,
  onAskingChange,
  request,
}: {
  request?: ProjectQuoteRequest;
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
  const locked = designs === undefined || addRowsOf(designs, open, project.status).length === 0;
  // "Rút yêu cầu báo giá": only while a request is open (Sales have not quoted it yet).
  const withdraw = useProjectQuoteWithdraw(project, open);
  const dialogs = offered ? (
    <>
      <ProjectQuoteDialog
        mode="add"
        project={project}
        designs={designs ?? []}
        current={open}
        open={asking && read}
        onOpenChange={setAsking}
      />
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
      className="bg-bg-surface border-border-default grid gap-3 rounded-[var(--r-lg)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2
            id={"project-quote-title-" + (current?.id ?? project.id)}
            className="text-ink-primary text-base font-semibold"
          >
            Báo giá cả dự án
          </h2>
          <p className="text-ink-secondary text-sm">
            Một yêu cầu cho nhiều bản, với một ngày giao chung. Sale lập một báo giá cho cả bộ khi
            mọi bản đã được duyệt.
          </p>
        </div>
        {offered && read && !(current && isPendingMergeAsk(current)) ? (
          <div className="flex flex-wrap gap-2">
            {open && !locked ? (
              <Button
                type="button"
                variant="outline"
                className={ACTION_BUTTON}
                onClick={() => setAsking(true)}
              >
                Thêm bản vào yêu cầu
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
                Sửa yêu cầu báo giá cả dự án
              </Button>
            ) : locked ? null : (
              <Button
                type="button"
                variant="outline"
                className={ACTION_BUTTON}
                onClick={() => setAsking(true)}
              >
                Yêu cầu báo giá cả dự án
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
        <ProjectQuoteFacts request={current} offered={offered} />
      ) : (
        <p className="text-ink-tertiary text-sm">Dự án chưa có yêu cầu báo giá nào.</p>
      )}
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
        />
      ))}
    </div>
  );
}
