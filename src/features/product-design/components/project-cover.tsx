"use client";

import { EllipsisVertical, Plus } from "lucide-react";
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
import { formatDate } from "@/lib/format";

import { CloseProjectDialog } from "./close-project-dialog";
import { BARE_GOODS } from "./project-goods";
import { ProjectTitle } from "./project-title";

import type { Gate } from "../project-rules";
import type { DesignProject } from "../types";

/** What is done now and then to the project itself, beside its name. Nothing where nothing of it may be done. */
function ProjectMenu({
  project,
  moveGate,
  closeGate,
  onMoveIn,
}: {
  project: DesignProject;
  moveGate: Gate;
  closeGate: Gate;
  onMoveIn: () => void;
}) {
  const [closing, setClosing] = useState(false);
  if (!moveGate.allowed && !closeGate.allowed) return null;
  return (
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
          {moveGate.allowed ? (
            <DropdownMenuItem onSelect={onMoveIn}>Chuyển bản có sẵn vào</DropdownMenuItem>
          ) : null}
          {closeGate.allowed ? (
            <DropdownMenuItem onSelect={() => setClosing(true)}>Đóng dự án</DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <CloseProjectDialog project={project} open={closing} onOpenChange={setClosing} />
    </>
  );
}

/**
 * The cover of a project: its name, the way to one more design, and its parts on the foot. Where things stand is told of
 * each design by itself, on its tile: those of one project are reviewed and quoted apart. Only a project without any
 * shows goods here.
 */
export function ProjectCover({
  project,
  bare,
  createGate,
  moveGate,
  closeGate,
  onCreate,
  onMoveIn,
  tabs,
}: {
  project: DesignProject;
  /** It holds no design. */
  bare: boolean;
  createGate: Gate;
  /** Whether designs of other projects may be moved into this one. */
  moveGate: Gate;
  /** Whether the project may be closed now (not while a design is under review). */
  closeGate: Gate;
  onCreate: () => void;
  onMoveIn: () => void;
  tabs: ReactNode;
}) {
  const mayChat = useHasPermission(PERM.chatCreate);
  const closed = project.status !== "ACTIVE";
  const head = (
    <>
      <DeskBack href={STORE_ROUTES.design.projects}>Dự án thiết kế</DeskBack>
      <ProjectTitle project={project}>
        <ProjectMenu {...{ project, moveGate, closeGate, onMoveIn }} />
      </ProjectTitle>
      {project.description ? (
        <p className="text-support text-ink-secondary mt-1 line-clamp-2 max-w-[40em] text-pretty break-words">
          {project.description}
        </p>
      ) : null}
      {closed ? (
        <p className="text-support mt-1 text-pretty">
          <span className="font-semibold">
            Đã đóng{project.archivedAt ? ` ngày ${formatDate(project.archivedAt)}` : ""}.
          </span>{" "}
          Bản đã duyệt vẫn xin báo giá được.
        </p>
      ) : null}
    </>
  );
  const actions = (
    <div className="flex min-h-13 flex-wrap items-center gap-3">
      {createGate.allowed ? (
        <button
          type="button"
          onClick={onCreate}
          className={cn(cta({ size: "screen" }), "cursor-pointer")}
        >
          {bare ? null : <Plus aria-hidden className="size-5" />}
          {bare ? "Chọn sản phẩm để bắt đầu" : "Thêm bản thiết kế"}
        </button>
      ) : createGate.reason && !closed ? (
        <p className="text-support mr-3">{createGate.reason}.</p>
      ) : null}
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
  );
  if (!bare || closed)
    return (
      <DeskCover tone="slate" foot={tabs}>
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
          <div className="min-w-0 flex-1 basis-[28rem]">{head}</div>
          {actions}
        </div>
      </DeskCover>
    );
  return (
    <DeskCover
      tone="slate"
      foot={tabs}
      aside={<CoverGoods goods={BARE_GOODS.map((name) => ({ said: [name] }))} />}
    >
      <div className="flex min-h-[17rem] flex-col lg:w-[52%] lg:pr-8">
        <div className="min-w-0">{head}</div>
        <div className="mt-auto pt-6">
          <h2 className="text-section font-semibold text-balance">Chưa có bản thiết kế</h2>
          <p className="text-read mt-1 mb-5 max-w-[40em] text-pretty">
            Chọn một sản phẩm, đặt logo và chữ lên đó, rồi gửi duyệt.
          </p>
          {actions}
        </div>
      </div>
    </DeskCover>
  );
}
