"use client";

import { EllipsisVertical } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { allowedActions } from "../lifecycle";
import { canMoveFromProject } from "../project-rules";
import { MoveDesignDialog } from "./move-design-dialog";

import type { Design } from "../types";

/** What is done less often with a design of a project, behind the dots beside its name. */
export function DesignTileMenu({
  design,
  projectId,
  open,
  revising,
  onAskMore,
  onRevise,
  onDelete,
}: {
  design: Design;
  projectId: string;
  /** The project is open: its designs can be moved to another one. */
  open: boolean;
  revising: boolean;
  /** Asks one more quote for a design that is on one already; null where that cannot be asked. */
  onAskMore: (() => void) | null;
  onRevise: () => void;
  onDelete: () => void;
}) {
  const [moving, setMoving] = useState(false);
  const mayChat = useHasPermission(PERM.chatCreate);
  const actions = allowedActions(design);
  const moveGate = canMoveFromProject(design);
  const moveReason = `move-${design.id}-reason`;
  const { name } = design;
  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative z-10 -mt-1.5 -mr-2 size-11 shrink-0"
            aria-label={`Thao tác khác với ${name}`}
          >
            <EllipsisVertical aria-hidden className="size-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="min-w-60">
          {onAskMore ? (
            <DropdownMenuItem aria-label={`Xin thêm báo giá: ${name}`} onSelect={onAskMore}>
              Xin thêm báo giá
            </DropdownMenuItem>
          ) : null}
          {actions.includes("createRevision") ? (
            <DropdownMenuItem
              disabled={revising}
              aria-label={`Tạo bản sửa ${name}`}
              onSelect={onRevise}
            >
              Tạo bản sửa
            </DropdownMenuItem>
          ) : null}
          {open ? (
            <DropdownMenuItem
              disabled={!moveGate.allowed}
              aria-label={`Chuyển ${name} sang dự án khác`}
              aria-describedby={moveGate.allowed ? undefined : moveReason}
              onSelect={() => setMoving(true)}
            >
              <span className="grid">
                Chuyển sang dự án khác
                {moveGate.allowed ? null : <span id={moveReason}>{moveGate.reason}</span>}
              </span>
            </DropdownMenuItem>
          ) : null}
          {mayChat ? (
            <DropdownMenuItem asChild>
              <Link
                href={STORE_ROUTES.chat.about("DESIGN", design.id)}
                aria-label={`Nhắn về ${name}`}
              >
                Nhắn về bản này
              </Link>
            </DropdownMenuItem>
          ) : null}
          {actions.includes("delete") ? (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                variant="destructive"
                className="data-[variant=destructive]:text-danger-ink"
                aria-label={`Xóa ${name}`}
                onSelect={onDelete}
              >
                Xóa bản nháp
              </DropdownMenuItem>
            </>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>
      {moving ? (
        <MoveDesignDialog
          design={design}
          fromId={projectId}
          open={moving}
          onOpenChange={setMoving}
        />
      ) : null}
    </>
  );
}
