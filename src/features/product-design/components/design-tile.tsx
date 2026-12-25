"use client";

import { Check, Clock, EllipsisVertical, PencilLine } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { GoodsPicture } from "@/components/storefront/desk/goods-picture";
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
import { cn } from "@/lib/cn";

import { describeDesignError } from "../errors";
import { allowedActions, isReturned, isUnderReview } from "../lifecycle";
import { useCreateRevision } from "../mutations";
import { canMoveFromProject } from "../project-rules";
import { designSmallPrint, designStateName, printLine, productLine } from "./design-words";
import { MoveDesignDialog } from "./move-design-dialog";
import { goodsOf, designPanes } from "./project-goods";

import type { Design } from "../types";

function StateMark({ design }: { design: Design }) {
  const Icon =
    design.status === "APPROVED"
      ? Check
      : isUnderReview(design.status)
        ? Clock
        : isReturned(design)
          ? PencilLine
          : null;
  return Icon ? <Icon aria-hidden className="size-4.5 shrink-0" /> : null;
}

/**
 * One design of a project: the thing itself, large on the ground of its kind, then its name, where it stands and how it
 * is printed. The whole of it opens the design; what is done less often is behind the dots.
 */
export function DesignTile({
  design,
  projectId,
  open,
  onDelete,
}: {
  design: Design;
  projectId: string;
  /** The project is open: its designs can be moved to another one. */
  open: boolean;
  onDelete: (design: Design) => void;
}) {
  const router = useRouter();
  const [moving, setMoving] = useState(false);
  const revise = useCreateRevision();
  const mayChat = useHasPermission(PERM.chatCreate);
  const actions = allowedActions(design);
  const returned = isReturned(design);
  const moveGate = canMoveFromProject(design);
  const href = STORE_ROUTES.design.detail(design.id);
  const { name } = design;
  const print = printLine(design);
  const small = designSmallPrint(design);
  const moveReason = `move-${design.id}-reason`;
  const step = returned ? "Sửa bản này" : design.status === "DRAFT" ? "Thiết kế tiếp" : null;
  return (
    <article className="relative flex h-full flex-col">
      <GoodsPicture
        {...goodsOf(design)}
        alt={`Bản xem trước ${name}`}
        sizes="(min-width: 64rem) 34rem, 100vw"
        tall={0.86}
        rise={0.07}
        className={cn("h-72 rounded-[var(--r-md)] lg:h-80", designPanes)}
      />
      <div className="mt-3 flex items-start justify-between gap-3">
        <h3 className="text-sub line-clamp-2 min-w-0 font-semibold break-words">
          <Link
            href={href}
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-[var(--r-sm)] focus-visible:after:outline-2 focus-visible:after:outline-offset-4"
          >
            {name}
          </Link>
        </h3>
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
            {actions.includes("createRevision") ? (
              <DropdownMenuItem
                disabled={revise.isPending}
                aria-label={`Tạo bản sửa ${name}`}
                onSelect={() =>
                  revise.mutate(design.id, {
                    onSuccess: (made) => router.push(STORE_ROUTES.design.detail(made.id)),
                  })
                }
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
                  onSelect={() => onDelete(design)}
                >
                  Xóa bản nháp
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <p
        className={cn(
          "text-support flex items-center gap-1.5 font-semibold",
          design.status === "APPROVED" && "text-positive-ink",
          returned && "text-warning-ink",
        )}
      >
        <StateMark design={design} />
        {designStateName(design)}
      </p>
      {returned && design.lastReturn ? (
        <p className="text-support mb-1.5 max-w-[34em] text-pretty break-words">
          {design.lastReturn.reason}
        </p>
      ) : null}
      <p className="text-support text-ink-secondary text-pretty break-words">
        {productLine(design)}
        {print ? `. ${print}` : null}
      </p>
      {small ? <p className="text-note text-ink-secondary tabular-nums">{small}</p> : null}
      {revise.isError ? (
        <p role="alert" className="text-note text-danger-ink mt-2">
          {describeDesignError(revise.error)}
        </p>
      ) : null}
      {step ? (
        <div className="mt-auto pt-4">
          <Link
            href={href}
            aria-label={`${step}: ${name}`}
            className={cn(cta({ look: "outline" }), "relative z-10")}
          >
            {step}
          </Link>
        </div>
      ) : null}
      {moving ? (
        <MoveDesignDialog
          design={design}
          fromId={projectId}
          open={moving}
          onOpenChange={setMoving}
        />
      ) : null}
    </article>
  );
}
