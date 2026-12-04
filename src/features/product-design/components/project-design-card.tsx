"use client";

import { ArrowRightLeft, Box } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";

import { canMoveFromProject } from "../project-rules";
import { openQuoteRequest, useProjectQuoteRequests } from "../quote-request-queries";
import type { Design } from "../types";
import { DesignCard } from "./design-card";
import { MoveDesignDialog } from "./move-design-dialog";

const ACTION_CLASS = "min-h-11 rounded-[var(--r-md)] px-4";

type Props = {
  design: Design;
  projectId: string;
  /** The project is open: designs can be chosen for a set and moved to another project. */
  open: boolean;
  checked: boolean;
  onCheckedChange: (design: Design, checked: boolean) => void;
  onView3D: (design: Design) => void;
  onClone: (design: Design) => void;
  onDelete: (design: Design) => void;
};

/** A design of the project: the list's card, with what only a project adds to it. */
export function ProjectDesignCard({
  design,
  projectId,
  open,
  checked,
  onCheckedChange,
  onView3D,
  onClone,
  onDelete,
}: Props) {
  const [moving, setMoving] = useState(false);
  // While no request is open the section's "Yêu cầu báo giá cả dự án" opens one; a card offers
  // "Thêm vào yêu cầu…" only once there is one to join (UX round 3, K4).
  const requests = useProjectQuoteRequests(projectId);
  const requestOpen = openQuoteRequest(requests.data) !== null;
  const gate = canMoveFromProject(design);
  const reasonId = `move-${design.id}-reason`;
  // Only a draft can go in a set (docs 12 BR-19).
  const selectable = open && design.status === "DRAFT";
  return (
    <DesignCard
      design={design}
      hideProject
      offerProjectQuote={requestOpen}
      onClone={onClone}
      onDelete={onDelete}
      selection={
        selectable ? (
          <label className="bg-bg-surface border-border-default flex size-11 cursor-pointer items-center justify-center rounded-[var(--r-md)] border shadow-[var(--sh-sm)]">
            <Checkbox
              checked={checked}
              aria-label={`Chọn ${design.name} để gửi duyệt`}
              onCheckedChange={(next) => onCheckedChange(design, next === true)}
            />
          </label>
        ) : null
      }
      notes={
        <>
          {open && !gate.allowed ? (
            <p id={reasonId} className="text-ink-secondary text-sm">
              {gate.reason}
            </p>
          ) : null}
        </>
      }
      extraActions={
        <>
          <Button
            type="button"
            variant="outline"
            className={ACTION_CLASS}
            aria-label={`Xem 3D ${design.name}`}
            onClick={() => onView3D(design)}
          >
            <Box aria-hidden className="mr-2 size-4" />
            Xem 3D
          </Button>
          {open ? (
            <Button
              type="button"
              variant="ghost"
              className={ACTION_CLASS}
              disabled={!gate.allowed}
              aria-label={`Chuyển ${design.name} sang dự án khác`}
              aria-describedby={gate.allowed ? undefined : reasonId}
              onClick={() => setMoving(true)}
            >
              <ArrowRightLeft aria-hidden className="mr-2 size-4" />
              Chuyển dự án
            </Button>
          ) : null}
          {moving ? (
            <MoveDesignDialog
              design={design}
              fromId={projectId}
              open={moving}
              onOpenChange={setMoving}
            />
          ) : null}
        </>
      }
    />
  );
}
