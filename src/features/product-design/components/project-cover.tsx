"use client";

import { EllipsisVertical } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { CoverGoods } from "@/components/storefront/desk/cover-goods";
import { DeskBack, DeskCover } from "@/components/storefront/desk/desk-page";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { cn } from "@/lib/cn";

import { CloseProjectDialog } from "./close-project-dialog";
import { CoverStanding, type WithQuote } from "./project-cover-standing";
import { BARE_GOODS } from "./project-goods";
import { ProjectPath, showsPath } from "./project-path";
import { ProjectTitle } from "./project-title";

import type { Gate } from "../project-rules";
import type { ProjectStanding } from "./project-standing";
import type { Design, DesignProject } from "../types";

/**
 * The cover of a project: its name, and beside it where it stands in one sentence with the one next step as the only
 * solid button. Its designs stand right under it, so only a project without any shows goods here. What is done to the
 * project itself (its name, closing it) is beside its name.
 */
export function ProjectCover({
  project,
  designs,
  standing,
  next,
  closeGate,
  withQuote,
}: {
  project: DesignProject;
  /** Undefined while they are read. */
  designs: readonly Design[] | undefined;
  /** Null while its designs or its requests are read. */
  standing: ProjectStanding | null;
  next: ReactNode;
  /** Whether the project may be closed now (not while a design is under review). */
  closeGate: Gate;
  withQuote?: WithQuote | undefined;
}) {
  const [closing, setClosing] = useState(false);
  const mayChat = useHasPermission(PERM.chatCreate);
  const bare = (designs ?? project.designs).length === 0;
  const path =
    standing && showsPath(standing) ? (
      <div className="mt-5">
        <ProjectPath kind={standing.kind} />
      </div>
    ) : null;
  return (
    <DeskCover
      tone="slate"
      aside={bare ? <CoverGoods goods={BARE_GOODS.map((name) => ({ said: [name] }))} /> : null}
    >
      <div className={bare ? "flex min-h-[20rem] flex-col lg:w-[52%] lg:pr-8" : coverColumns}>
        <div className="min-w-0">
          <DeskBack href={STORE_ROUTES.design.projects}>Dự án thiết kế</DeskBack>
          <ProjectTitle project={project}>
            {closeGate.allowed ? (
              <>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="hover:bg-ink-primary/10 aria-expanded:bg-ink-primary/10 size-11 shrink-0"
                      aria-label="Thao tác khác với dự án"
                    >
                      <EllipsisVertical aria-hidden className="size-5" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start" className="min-w-52">
                    <DropdownMenuItem onSelect={() => setClosing(true)}>
                      Đóng dự án
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
                <CloseProjectDialog project={project} open={closing} onOpenChange={setClosing} />
              </>
            ) : null}
          </ProjectTitle>
          {project.description ? (
            <p className="text-support text-ink-secondary mt-1 line-clamp-2 max-w-[36em] text-pretty break-words">
              {project.description}
            </p>
          ) : null}
          {path}
        </div>
        <div className={cn("min-w-0", bare ? "mt-auto pt-6" : "lg:self-end")}>
          <div aria-live="polite">
            {standing ? (
              <CoverStanding standing={standing} designs={designs ?? []} withQuote={withQuote} />
            ) : null}
          </div>
          <div className="mt-5 flex min-h-13 flex-wrap items-center gap-3">
            {next}
            {mayChat ? (
              <Link
                href={STORE_ROUTES.chat.about("DESIGN_PROJECT", project.id)}
                aria-label={`Nhắn về dự án ${project.name}`}
                className={cta({ size: "screen", look: "outline" })}
              >
                Nhắn về dự án này
              </Link>
            ) : null}
          </div>
        </div>
      </div>
    </DeskCover>
  );
}

/** The name on the left from the top, where it stands and what to do on the right down to the foot. */
export const coverColumns =
  "grid gap-x-12 gap-y-6 lg:min-h-[10rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]";

/** The one solid button of the cover: a way to another page, or something done here. */
export function CoverStep({
  href,
  onClick,
  disabled,
  look = "solid",
  children,
}: {
  href?: string;
  onClick?: () => void;
  disabled?: boolean;
  look?: "solid" | "outline";
  children: ReactNode;
}) {
  const shape = cta({ size: "screen", look });
  if (href) {
    return (
      <Link href={href} className={shape}>
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(shape, "cursor-pointer disabled:cursor-default disabled:opacity-50")}
    >
      {children}
    </button>
  );
}
