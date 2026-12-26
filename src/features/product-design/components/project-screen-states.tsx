"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { DeskBack, DeskCover, deskColumn } from "@/components/storefront/desk/desk-page";
import { NoPaperPage } from "@/components/storefront/desk/no-paper-page";
import { PageNotice } from "@/components/storefront/page-notice";
import { cn } from "@/lib/cn";

import { describeProjectError } from "../errors";
import { ProjectDesignsSkeleton } from "./project-designs";

const projectPage = { href: STORE_ROUTES.design.projects, label: "Dự án thiết kế" };

/** The page as it will be, before its project is read: the cover, and the designs under it. */
export function ProjectSkeleton() {
  const bar = "bg-ink-primary/15 animate-pulse rounded-[var(--r-sm)] motion-reduce:animate-none";
  return (
    <div data-full="">
      <DeskCover tone="slate" foot={<div aria-hidden="true" className="min-h-12" />}>
        <div
          role="status"
          aria-label="Đang tải dự án"
          className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5"
        >
          <div className="min-w-0 flex-1 basis-[28rem]">
            <DeskBack href={projectPage.href}>{projectPage.label}</DeskBack>
            <div className={cn(bar, "mt-1 h-13 w-3/5")} />
          </div>
          <div className={cn(bar, "h-13 w-52")} />
        </div>
      </DeskCover>
      <div className={cn(deskColumn, "pt-8 pb-20")}>
        <ProjectDesignsSkeleton />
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
