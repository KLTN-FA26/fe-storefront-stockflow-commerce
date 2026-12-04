"use client";

import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { Alert, EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { MIN_SET_SIZE } from "../project-rules";
import { RetryButton } from "./design-list-states";
import type { Announcement, SetState } from "./submit-set-state";

// The frame of the set submission page, its header and steps, and what it shows when there is no
// set to send. The page lives in the studio route group, which has no storefront header: it frames
// itself.

/** A design chosen on the project page that is not sent: no longer a draft of the project. */
export type LeftOut = { id: string; name: string | null; reason: string };

/** The page: the studio's top bar when there is a set (`bar`), then the content under it. */
export function SetFrame({ children, bar }: { children: ReactNode; bar?: ReactNode }) {
  return (
    <main className="flex flex-1 flex-col">
      {bar}
      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8">
        {children}
      </div>
    </main>
  );
}

/** The designs chosen but not sent, and why: the customer chose them (docs 12 §4.10). */
function LeftOutNote({ left }: { left: readonly LeftOut[] }) {
  return (
    <Alert tone="warning" title={`${left.length} bản đã chọn không được gửi`}>
      <ul className="flex flex-col gap-0.5">
        {left.map(({ id, name, reason }) => (
          <li key={id}>{name ? `${name}: ${reason}` : reason}</li>
        ))}
      </ul>
    </Alert>
  );
}

/**
 * The studio's top bar: the way back to the project (leaving sends nothing), then the page's title and how many
 * designs it sends.
 */
export function SetHeader({
  projectId,
  name,
  count,
}: {
  projectId: string;
  name: string;
  count: number;
}) {
  return (
    <header className="bg-bg-surface border-border-default sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b px-3">
      <Button asChild variant="ghost" className="min-h-11 max-w-[18rem] rounded-[var(--r-md)] px-3">
        <Link href={STORE_ROUTES.design.project(projectId)} replace>
          <ArrowLeft aria-hidden className="size-4 shrink-0" />
          <span className="truncate">{name}</span>
        </Link>
      </Button>
      <span aria-hidden className="bg-border-default h-6 w-px shrink-0" />
      <h1 className="text-ink-primary px-1 text-base font-semibold">Gửi duyệt</h1>
      <span className="bg-bg-muted text-ink-secondary rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums">
        {count} bản
      </span>
    </header>
  );
}

/** What the page does, said once over the list, and the designs chosen but left out. */
export function SetIntro({ count, left }: { count: number; left: readonly LeftOut[] }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-ink-secondary text-sm">
        {count} bản nháp được kiểm tra và gửi cùng lúc: bản nào chưa đạt thì không bản nào được gửi.
      </p>
      {left.length > 0 ? <LeftOutNote left={left} /> : null}
    </div>
  );
}

const STEPS = ["Kiểm tra", "Xác nhận", "Dựng và tải lên", "Mở lượt duyệt"] as const;

/** The four steps of a set submission (spec §8) down the side panel: done ticked, the current one marked. */
export function SetSteps({ step }: { step: SetState["step"] }) {
  return (
    <ol aria-label="Các bước gửi duyệt" className="flex flex-col">
      {STEPS.map((label, i) => {
        const at = i + 1;
        const state = at < step ? "done" : at === step ? "current" : "todo";
        const last = at === STEPS.length;
        return (
          <li
            key={label}
            aria-current={state === "current" ? "step" : undefined}
            className="relative flex items-start gap-3 pb-4 last:pb-0"
          >
            {last ? null : (
              <span
                aria-hidden
                className={cn(
                  "absolute top-7 bottom-1 left-3 w-px",
                  state === "done" ? "bg-accent" : "bg-border-default",
                )}
              />
            )}
            <span
              aria-hidden
              className={cn(
                "relative flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-medium tabular-nums",
                state === "done" && "bg-accent text-ink-inverse border-transparent",
                state === "current" && "border-accent text-accent bg-bg-surface border-2",
                state === "todo" && "border-border-default text-ink-tertiary bg-bg-surface",
              )}
            >
              {state === "done" ? <Check className="size-3.5" strokeWidth={3} /> : at}
            </span>
            <span
              className={cn(
                "pt-0.5 text-sm",
                state === "todo" ? "text-ink-tertiary" : "text-ink-primary",
                state === "current" && "font-semibold",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The run's milestones for a screen reader (WCAG 4.1.3), as the studio's announcer: polite, each
 * a new node so the same words said twice are read twice.
 */
export function SetAnnouncer({ announcement }: { announcement: Announcement | null }) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      aria-label="Tiến độ gửi duyệt"
      className="sr-only"
    >
      {announcement ? <span key={announcement.id}>{announcement.text}</span> : null}
    </div>
  );
}

const backTo = (projectId: string) => (
  <Button asChild className="min-h-11 rounded-[var(--r-md)] px-5">
    <Link href={STORE_ROUTES.design.project(projectId)} replace>
      Về dự án
    </Link>
  </Button>
);

/** docs 12 BR-22: a closed project sends no set. */
export function SetClosed({ projectId }: { projectId: string }) {
  return (
    <EmptyState
      title="Dự án đã đóng"
      description="Dự án đã đóng nên không gửi duyệt được nữa. Muốn gửi một bản, hãy tạo bản sửa vào một dự án đang mở."
      action={backTo(projectId)}
    />
  );
}

/** docs 12 BR-19: a set is 2 drafts or more; the others chosen are no longer drafts of it. */
export function SetTooSmall({ projectId }: { projectId: string }) {
  return (
    <EmptyState
      title={`Cần ít nhất ${MIN_SET_SIZE} bản nháp`}
      description="Chỉ bản nháp của dự án mới gửi duyệt được. Hãy chọn lại trên trang dự án."
      action={backTo(projectId)}
    />
  );
}

export function SetLoadError({
  message,
  onRetry,
  retrying,
  projectId,
}: {
  message: string;
  onRetry: () => void;
  retrying: boolean;
  projectId: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <div role="alert">
        <Alert tone="danger" title="Chưa tải được dự án.">
          {message}
        </Alert>
      </div>
      <div className="flex flex-wrap gap-3">
        <RetryButton onRetry={onRetry} retrying={retrying} />
        {backTo(projectId)}
      </div>
    </div>
  );
}
