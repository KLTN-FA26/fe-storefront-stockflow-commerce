"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { DeskBack, DeskCover, deskColumn } from "@/components/storefront/desk/desk-page";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";
import { PageNotice } from "@/components/storefront/page-notice";
import { cn } from "@/lib/cn";

import { describeProjectError } from "../errors";
import { coverColumns } from "./project-cover";
import { ProjectDesignsSkeleton } from "./project-designs";

const projectPage = { href: STORE_ROUTES.design.projects, label: "Dự án thiết kế" };

/** The slip's place, while what was asked is read. */
export function RequestSkeleton() {
  const block = "bg-bg-muted rounded-[var(--r-sm)]";
  return (
    <div
      role="status"
      aria-label="Đang tải yêu cầu báo giá"
      data-sheet=""
      className="bg-bg-surface px-6 pt-6 pb-6 shadow-[var(--sh-leaf)]"
    >
      <div className="animate-pulse motion-reduce:animate-none">
        <div className={cn(block, "h-6 w-2/3")} />
        <div className={cn(block, "mt-6 h-16")} />
        <div className={cn(block, "mt-3 h-16")} />
        <div className={cn(block, "mt-6 h-11 w-2/5")} />
      </div>
    </div>
  );
}

/** The page as it will be, before its project is read: the cover, two designs, the slip. */
export function ProjectSkeleton() {
  const bar = "bg-ink-primary/15 animate-pulse rounded-[var(--r-sm)] motion-reduce:animate-none";
  return (
    <div data-full="">
      <DeskCover tone="slate">
        <div role="status" aria-label="Đang tải dự án" className={coverColumns}>
          <div>
            <DeskBack href={projectPage.href}>{projectPage.label}</DeskBack>
            <div className={cn(bar, "mt-2 h-12 w-3/4")} />
            <div className={cn(bar, "mt-3 h-6 w-3/5")} />
          </div>
          <div className="lg:self-end">
            <div className={cn(bar, "h-8 w-2/5")} />
            <div className={cn(bar, "mt-3 h-6 w-3/5")} />
            <div className={cn(bar, "mt-5 h-13 w-48")} />
          </div>
        </div>
      </DeskCover>
      <div
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <ProjectDesignsSkeleton />
        <RequestSkeleton />
      </div>
    </div>
  );
}

/** 404: a wrong address, or another customer's project; the BE answers both alike. */
export function ProjectNotFound() {
  return (
    <NoPaperPage tone="slate" back={projectPage} title="Không tìm thấy dự án">
      <PageNotice
        title="Có hai lý do thường gặp"
        action={
          <Link href={projectPage.href} className={cta()}>
            Xem các dự án
          </Link>
        }
      >
        Đường dẫn không đúng, hoặc dự án không thuộc tài khoản của Quý khách.
      </PageNotice>
    </NoPaperPage>
  );
}

/** 5xx, the network or a page that broke: say so, and offer the retry. */
export function ProjectReadError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <NoPaperPage tone="slate" back={projectPage} title="Dự án">
      <PageNotice title="Chưa mở được dự án này" onRetry={onRetry} retrying={retrying}>
        {describeProjectError(error)}
      </PageNotice>
    </NoPaperPage>
  );
}
