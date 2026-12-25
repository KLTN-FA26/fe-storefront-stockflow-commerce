"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronLeft, CircleCheck, MessageCircle, RotateCw } from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { Alert, Skeleton } from "@/components/shared";
import { SurfaceCard } from "@/components/storefront/layout";
import { Button } from "@/components/ui/button";
import { formatNumber } from "@/lib/format";

import { isApiError } from "../errors";
import {
  blockedReasonText,
  requestableLines,
  useReorderDraft,
  type ReorderDraft,
  type ReorderLine,
  type ReorderProject,
} from "../reorder-draft";

/** What the page hands the quote form of one project (composed by the app page from the design feature). */
export type ReorderProjectAction = {
  project: ReorderProject;
  lines: { designId: string; cartons: number }[];
  deliveryAddressId: string | null;
  desiredBatchCount: number | null;
  /** The project to send now: its button is the main one. */
  current: boolean;
  onSent: () => void;
};

/**
 * `/account/orders/{id}/reorder`: an old order read as new quote requests (HOP-DONG-API-B §B6), one per design project,
 * sent one after the other. Lines that cannot be asked again stay listed with why, and are left out. "Chat tư vấn"
 * stays for anything the form does not cover.
 */
export function ReorderScreen({
  orderId,
  renderProjectAction,
}: {
  orderId: string;
  renderProjectAction: (action: ReorderProjectAction) => ReactNode;
}) {
  const draft = useReorderDraft(orderId);
  const [sent, setSent] = useState<ReadonlySet<string>>(new Set());

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Link
          href={STORE_ROUTES.account.orders.detail(orderId)}
          className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
        >
          <ChevronLeft aria-hidden className="mr-1 size-4" />
          Về đơn hàng
        </Link>
        <h1 className="font-display text-ink-primary text-2xl font-bold tracking-tight">Đặt lại</h1>
        <p className="text-ink-secondary text-sm">
          Mỗi dự án gửi một yêu cầu báo giá. Số thùng sửa được trước khi gửi.
        </p>
      </div>
      <ReorderBody
        draft={draft.data}
        pending={draft.isPending}
        error={draft.error}
        retrying={draft.isFetching}
        onRetry={() => void draft.refetch()}
        sent={sent}
        onSent={(projectId) => setSent((now) => new Set([...now, projectId]))}
        renderProjectAction={renderProjectAction}
      />
      <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
        <Link href={STORE_ROUTES.chat.about("ORDER", orderId)}>
          <MessageCircle aria-hidden className="mr-2 size-4" />
          Chat tư vấn
        </Link>
      </Button>
    </div>
  );
}

function ReorderBody({
  draft,
  pending,
  error,
  retrying,
  onRetry,
  sent,
  onSent,
  renderProjectAction,
}: {
  draft: ReorderDraft | undefined;
  pending: boolean;
  error: unknown;
  retrying: boolean;
  onRetry: () => void;
  sent: ReadonlySet<string>;
  onSent: (projectId: string) => void;
  renderProjectAction: (action: ReorderProjectAction) => ReactNode;
}) {
  if (pending)
    return <Skeleton role="status" aria-label="Đang đọc đơn cũ" className="h-48 w-full" />;
  if (!draft) {
    const missing = isApiError(error) && error.status === 404;
    return (
      <div role="alert">
        <Alert
          tone={missing ? "warning" : "danger"}
          title={missing ? "Không đặt lại được đơn này." : "Chưa đọc được đơn cũ."}
        >
          {missing ? null : (
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={retrying}
              onClick={onRetry}
            >
              <RotateCw aria-hidden className="mr-2 size-4" />
              Thử lại
            </Button>
          )}
        </Alert>
      </div>
    );
  }

  const askable = draft.projects.filter((project) => requestableLines(project).length > 0);
  const current = askable.find((project) => !sent.has(project.projectId))?.projectId ?? null;
  const done = askable.length > 0 && current === null;

  return (
    <div className="space-y-4">
      {askable.length === 0 ? (
        <Alert tone="info" title="Không có mặt hàng nào đặt lại được.">
          Chat tư vấn để được báo giá.
        </Alert>
      ) : null}
      {done ? (
        <div role="status">
          <Alert tone="info" title="Đã gửi hết yêu cầu báo giá.">
            Sale sẽ báo giá trong chat của từng dự án.
          </Alert>
        </div>
      ) : null}
      {askable.length > 1 ? (
        <p className="text-ink-tertiary text-sm tabular-nums">
          {formatNumber(askable.filter((p) => sent.has(p.projectId)).length)}/
          {formatNumber(askable.length)} dự án đã gửi
        </p>
      ) : null}
      {draft.projects.map((project) => {
        const lines = requestableLines(project);
        const wasSent = sent.has(project.projectId);
        return (
          <section key={project.projectId} aria-labelledby={`reorder-${project.projectId}`}>
            <SurfaceCard className="space-y-3">
              <div className="flex items-start justify-between gap-4">
                <h2
                  id={`reorder-${project.projectId}`}
                  className="text-ink-primary text-base font-semibold"
                >
                  {project.projectName}
                </h2>
                {wasSent ? (
                  <span className="text-positive-ink inline-flex shrink-0 items-center gap-1 text-sm font-medium">
                    <CircleCheck aria-hidden className="size-4" />
                    Đã gửi
                  </span>
                ) : null}
              </div>
              <LineList lines={project.lines} />
              {lines.length > 0 && !wasSent
                ? renderProjectAction({
                    project,
                    lines,
                    deliveryAddressId: draft.deliveryAddressId ?? null,
                    desiredBatchCount: draft.desiredBatchCount ?? null,
                    current: project.projectId === current,
                    onSent: () => onSent(project.projectId),
                  })
                : null}
            </SurfaceCard>
          </section>
        );
      })}
      {draft.withoutProject.length > 0 ? (
        <section aria-labelledby="reorder-without-project">
          <SurfaceCard className="space-y-3">
            <h2 id="reorder-without-project" className="text-ink-primary text-base font-semibold">
              Hàng không thuộc dự án
            </h2>
            <LineList lines={draft.withoutProject} />
          </SurfaceCard>
        </section>
      ) : null}
    </div>
  );
}

function LineList({ lines }: { lines: readonly ReorderLine[] }) {
  return (
    <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border text-sm">
      {lines.map((line) => (
        <li
          key={`${line.sku}-${line.designId ?? ""}`}
          className="flex items-center justify-between gap-4 px-3 py-2.5"
        >
          <span className="min-w-0">
            <span
              className={
                line.requestable ? "text-ink-primary font-medium" : "text-ink-tertiary font-medium"
              }
            >
              {line.designName ?? line.sku}
            </span>
            <span className="text-ink-tertiary ml-2 font-mono text-xs">{line.sku}</span>
          </span>
          {line.requestable ? (
            <span className="text-ink-secondary shrink-0 tabular-nums">
              {formatNumber(line.cartons)} thùng
            </span>
          ) : (
            <span className="text-ink-tertiary shrink-0 text-xs">
              {blockedReasonText(line.blockedReason)}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
