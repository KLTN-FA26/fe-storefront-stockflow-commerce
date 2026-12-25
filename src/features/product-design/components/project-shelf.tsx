"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";
import { formatDate, formatNumber } from "@/lib/format";

import { CARD_QUOTE_REQUESTS, useProjectQuoteRequests } from "../quote-request-queries";
import { GoodsBand } from "./goods-band";
import {
  projectStanding,
  standingName,
  standingRest,
  waitsOnCustomer,
  type ProjectStanding,
} from "./project-standing";
import { useShownDesigns } from "./use-shown-designs";

import type { ProjectSummary } from "../types";

/** The one next step a project offers from the list; none while it waits for us. */
function nextStep(
  project: ProjectSummary,
  { kind, quote, resume, free }: ProjectStanding,
  mayAsk: boolean,
): { label: string; href: string } | null {
  switch (kind) {
    case "quoted":
      return quote
        ? { label: "Xem báo giá", href: STORE_ROUTES.account.quotes.detail(quote.id) }
        : null;
    case "ready":
      return mayAsk && free > 0
        ? { label: "Yêu cầu báo giá", href: STORE_ROUTES.design.projectQuote(project.id) }
        : null;
    case "returned":
      return resume
        ? { label: "Sửa bản thiết kế", href: STORE_ROUTES.design.detail(resume.id) }
        : null;
    case "drafts":
      return resume
        ? { label: "Thiết kế tiếp", href: STORE_ROUTES.design.detail(resume.id) }
        : null;
    case "empty":
      return {
        label: "Chọn sản phẩm để bắt đầu",
        href: `${STORE_ROUTES.design.project(project.id)}?ask=design`,
      };
    default:
      return null;
  }
}

/** What is said after the state: when it was asked, the quote's number, or how many designs there are. */
function aside(project: ProjectSummary, standing: ProjectStanding): string {
  const { kind, quote, request } = standing;
  if (kind === "closed" && project.archivedAt) return ` ngày ${formatDate(project.archivedAt)}`;
  if (kind === "quoted" && quote?.number) return `, ${quote.number}`;
  if (kind === "asked" && request) return `, gửi ngày ${formatDate(request.requestedAt)}`;
  const rest = standingRest(standing);
  return rest ? `, ${rest}` : "";
}

/**
 * One project of the list: its goods standing side by side, its name, where it stands and the one next step. The whole of
 * it opens the project; its designs and its request are asked for once it is near the window.
 */
export function ProjectShelf({
  project,
  wide = false,
}: {
  project: ProjectSummary;
  /** The first of an odd number: across both columns, its words beside its goods. */
  wide?: boolean;
}) {
  const { ref, seen, designs } = useShownDesigns<HTMLElement>(project);
  const mayAsk = useHasPermission(PERM.designQuoteRequest);
  // Of an empty one too: a design that was quoted may have been moved to another project since.
  const requests = useProjectQuoteRequests(seen ? project.id : null, CARD_QUOTE_REQUESTS);
  const told = (project.designCount === 0 || designs.isSuccess) && !requests.isPending;
  const standing = told ? projectStanding(project, designs.data ?? [], requests.data) : null;
  const next = standing ? nextStep(project, standing, mayAsk) : null;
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
          <p className={cn("text-support mt-0.5 min-h-[1lh] tabular-nums", wide && "lg:mt-5")}>
            {standing ? (
              <>
                <span className={cn("font-semibold", waitsOnCustomer(standing) && "text-accent")}>
                  {standingName(standing)}
                </span>
                <span className="text-ink-secondary">{aside(project, standing)}</span>
              </>
            ) : designs.isError || requests.isError ? (
              <span className="text-ink-secondary">
                {formatNumber(project.designCount)} bản thiết kế
              </span>
            ) : null}
          </p>
        </div>
        {next ? (
          <Link
            href={next.href}
            aria-label={`${next.label}: ${project.name}`}
            className={cn(cta({ look: "outline" }), "relative z-10 shrink-0")}
          >
            {next.label}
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
