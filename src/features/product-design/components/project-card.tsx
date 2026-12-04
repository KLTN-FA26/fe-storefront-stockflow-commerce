"use client";

import Link from "next/link";
import { FolderOpen, Palette } from "lucide-react";

import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";

import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import { useProjectDesigns } from "../queries";
import {
  CARD_QUOTE_REQUESTS,
  currentQuoteRequest,
  useProjectQuoteRequests,
} from "../quote-request-queries";
import type { Design, ProjectSummary } from "../types";
import { DesignImage } from "./design-image";
import { QuoteRequestStatusBadge, answeringQuote } from "./quote-request-parts";

/**
 * How the project's quote stands, on the corner of its card (UI/UX 27/11, sf-11): the badge of its request ("Đang chờ
 * báo giá", "Đã có báo giá" with the quote's number). Nothing when no quote was asked - the usual case, so it does not
 * mark every card - nor while it is read or when it cannot be.
 */
function ProjectQuoteState({ projectId }: { projectId: string }) {
  const requests = useProjectQuoteRequests(projectId, CARD_QUOTE_REQUESTS);
  const current = requests.data ? currentQuoteRequest(requests.data) : undefined;
  if (!current) return null;
  const quote = answeringQuote(current);
  return (
    <div className="bg-bg-surface absolute top-3.5 left-3.5 z-10 flex max-w-[calc(100%-1.75rem)] items-center gap-1.5 rounded-full shadow-[var(--sh-sm)]">
      <QuoteRequestStatusBadge request={current} />
      {quote?.number ? (
        <span className="text-ink-secondary truncate pr-2.5 font-mono text-xs tabular-nums">
          {quote.number}
        </span>
      ) : null}
    </div>
  );
}

/** Tiles of the strip: every design up to four; past four, three designs and a "+n" for the rest. */
const STRIP_TILES = 4;

type StripDesign = Pick<Design, "previewUrl" | "product">;

/** One design: its preview, else the image of the product it is drawn on (`DesignImage`), else a mark. */
function DesignTile({ design, alt }: { design: StripDesign | undefined; alt: string }) {
  return (
    <div className="bg-bg-surface border-border-default relative aspect-square overflow-hidden rounded-[var(--r-md)] border">
      {design ? (
        <DesignImage design={design} alt={alt} sizes="(min-width: 1024px) 8vw, 20vw" compact />
      ) : (
        <span className="text-ink-tertiary absolute inset-0 flex items-center justify-center">
          <Palette aria-hidden className="size-4" />
          <span className="sr-only">{alt}</span>
        </span>
      )}
    </div>
  );
}

/**
 * A project's designs as small tiles: one per design up to four; past four, three and "+n" for the others. A project
 * with no design shows one quiet tile saying so.
 */
export function PreviewStrip({
  designs,
  count,
  name,
  square = false,
}: {
  /** The project's designs, from its detail; undefined while it is read (the tiles wait as marks). */
  designs: readonly StripDesign[] | undefined;
  /** How many designs the project holds (`designCount`). */
  count: number;
  name: string;
  /** The project card's 2 × 2 square (the cells with no design stay empty); a row of four otherwise. */
  square?: boolean;
}) {
  const over = count > STRIP_TILES;
  const shown = over ? STRIP_TILES - 1 : count;
  return (
    <div
      className={cn(
        "grid gap-1",
        square ? "aspect-square grid-cols-2 grid-rows-2 gap-1.5" : "bg-bg-subtle grid-cols-4 p-2",
      )}
    >
      {count === 0 ? (
        <div className="border-border-default text-ink-tertiary relative flex aspect-square items-center justify-center rounded-[var(--r-md)] border border-dashed">
          <FolderOpen aria-hidden className="size-5" />
          <span className="sr-only">Chưa có bản thiết kế</span>
        </div>
      ) : null}
      {Array.from({ length: shown }, (_, i) => (
        <DesignTile key={i} design={designs?.[i]} alt={`Bản thiết kế ${i + 1} của ${name}`} />
      ))}
      {over ? (
        <div className="bg-bg-surface border-border-default text-ink-secondary flex aspect-square items-center justify-center rounded-[var(--r-md)] border text-sm font-semibold tabular-nums">
          <span aria-label={`Và ${count - shown} bản khác`}>+{count - shown}</span>
        </div>
      ) : null}
    </div>
  );
}

/**
 * One project (spec 2026-11-12 §5): a card of its designs (2 × 2), how its quote stands on its corner, and under it its
 * name, "N/20 bản" and when; the description is read on the project's page. No status badge: the tab ("Đang dùng" / "Đã đóng") already says it.
 */
export function ProjectCard({ project }: { project: ProjectSummary }) {
  const href = STORE_ROUTES.design.project(project.id);
  // The same read as the project's page (its detail), shared from the cache.
  const designs = useProjectDesigns(project.id).data;
  return (
    // The card holds only the designs (2 × 2); what the project is sits under it. The whole of it opens the project:
    // the name's link is stretched over it.
    <article className="group relative flex h-full flex-col gap-3">
      <div className="bg-bg-subtle border-border-default group-hover:border-border-strong group-focus-within:ring-accent relative rounded-[var(--r-lg)] border p-2 shadow-[var(--card-shadow)] transition-[border-color,box-shadow] duration-200 group-focus-within:ring-2 group-hover:shadow-[var(--sh-md)]">
        <PreviewStrip designs={designs} count={project.designCount} name={project.name} square />
        <ProjectQuoteState projectId={project.id} />
      </div>
      <div className="space-y-1 px-0.5">
        <h2 className="text-ink-primary line-clamp-1 text-base font-semibold break-words">
          <Link href={href} className="outline-none after:absolute after:inset-0">
            {project.name}
          </Link>
        </h2>
        <p className="text-ink-tertiary text-xs tabular-nums">
          {project.designCount}/{PROJECT_DESIGN_LIMIT} bản · Tạo lúc{" "}
          {formatDateTime(project.createdAt)}
        </p>
      </div>
    </article>
  );
}
