"use client";

import Link from "next/link";
import { Fragment } from "react";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";

import { designsByPlace } from "./designs-by-place";
import { GoodsBand } from "./goods-band";
import { useShownDesigns } from "./use-shown-designs";

import type { Design, ProjectSummary } from "../types";

/** How many of its designs stand where: each has its own state, and the project none. */
function DesignCounts({ designs }: { designs: readonly Design[] }) {
  return designsByPlace(designs).map(({ said, returned }, index) => (
    <Fragment key={said}>
      {index > 0 ? ", " : null}
      <span className={cn(returned && "text-warning-ink font-semibold")}>{said}</span>
    </Fragment>
  ));
}

/**
 * One project of the list: its goods standing side by side, its name and how far its designs are. The whole of it opens
 * the project, where each design has its own next step; only an empty one says here how it begins. Its designs are asked
 * for once it is near the window.
 */
export function ProjectShelf({
  project,
  wide = false,
}: {
  project: ProjectSummary;
  /** The first of an odd number: across both columns, its words beside its goods. */
  wide?: boolean;
}) {
  const { ref, designs } = useShownDesigns<HTMLElement>(project);
  const empty = project.designCount === 0;
  const closed = project.status === "ARCHIVED";
  return (
    <article
      ref={ref}
      className={cn(
        "relative",
        wide && "lg:grid lg:grid-cols-[minmax(0,1.62fr)_minmax(0,1fr)] lg:gap-x-12",
      )}
    >
      <GoodsBand
        named
        designs={designs.data}
        count={project.designCount}
        sizes="(min-width: 64rem) 24rem, 50vw"
        className={wide ? "h-60 lg:h-76" : "h-56 lg:h-68"}
      />
      <div
        className={cn(
          "mt-4 flex flex-wrap items-start justify-between gap-x-6 gap-y-3",
          wide && "lg:mt-0 lg:flex-col lg:flex-nowrap lg:justify-center lg:gap-y-7",
        )}
      >
        <div className={cn("min-w-0 flex-1 basis-64", wide && "lg:flex-none")}>
          <h2
            className={cn(
              "line-clamp-2 font-semibold text-balance break-words",
              wide ? "text-section" : "text-sub",
            )}
          >
            <Link
              href={STORE_ROUTES.design.project(project.id)}
              className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-[var(--r-sm)] focus-visible:after:outline-2 focus-visible:after:outline-offset-4"
            >
              {project.name}
            </Link>
          </h2>
          {wide && project.description ? (
            <p className="text-support text-ink-secondary mt-1 line-clamp-3 max-w-[32em] text-pretty">
              {project.description}
            </p>
          ) : null}
          <p
            className={cn(
              "text-support text-ink-secondary mt-0.5 min-h-[1lh] tabular-nums",
              wide && "lg:mt-5",
            )}
          >
            {closed && project.archivedAt
              ? `Đã đóng ngày ${formatDate(project.archivedAt)}${empty ? "" : ", "}`
              : null}
            {empty ? (
              closed ? null : (
                "Chưa có bản thiết kế"
              )
            ) : designs.data ? (
              <DesignCounts designs={designs.data} />
            ) : designs.isError ? (
              `${formatNumber(project.designCount)} bản thiết kế`
            ) : null}
          </p>
        </div>
        {empty && !closed ? (
          <Link
            href={`${STORE_ROUTES.design.project(project.id)}?ask=design`}
            aria-label={`Chọn sản phẩm để bắt đầu: ${project.name}`}
            className={cn(cta({ look: "outline" }), "relative z-10 shrink-0")}
          >
            Chọn sản phẩm để bắt đầu
          </Link>
        ) : null}
      </div>
    </article>
  );
}

/** Where shelves will stand, while the list is read. */
export function ProjectShelvesSkeleton() {
  const block = "bg-bg-muted rounded-[var(--r-md)]";
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách dự án"
      className={cn(shelfGrid, "animate-pulse motion-reduce:animate-none")}
    >
      {[0, 1, 2, 3].map((index) => (
        <div key={index} aria-hidden="true">
          <div className={cn(block, "h-56 lg:h-68")} />
          <div className={cn(block, "mt-4 h-7 w-3/5")} />
          <div className={cn(block, "mt-2 h-5 w-2/5")} />
        </div>
      ))}
    </div>
  );
}

/** Two shelves in a row, with room enough between them that each stays one thing. */
export const shelfGrid = "grid grid-cols-1 gap-x-12 gap-y-14 lg:grid-cols-2";
