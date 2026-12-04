"use client";

import { ArrowRightLeft } from "lucide-react";
import { useState } from "react";

import { DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { canMoveFromProject } from "../project-rules";
import type { Design } from "../types";
import { DesignCard } from "./design-card";
import { MoveDesignDialog } from "./move-design-dialog";

type Props = {
  design: Design;
  projectId: string;
  /** The project is open: designs can be moved to another project. */
  open: boolean;
  onDelete: (design: Design) => void;
};

/** A design of the project: the list's card, with what only a project adds to it. */
export function ProjectDesignCard({ design, projectId, open, onDelete }: Props) {
  const [moving, setMoving] = useState(false);
  const gate = canMoveFromProject(design);
  const reasonId = `move-${design.id}-reason`;
  return (
    <DesignCard
      design={design}
      hideProject
      // The project's quote section adds designs to its request ("Thêm bản vào yêu cầu"); drafts
      // are sent for review from the studio's "Gửi duyệt". The card offers neither.
      offerProjectQuote={false}
      onDelete={onDelete}
      notes={
        <>
          {open && !gate.allowed ? (
            <p id={reasonId} className="text-ink-secondary text-sm">
              {gate.reason}
            </p>
          ) : null}
        </>
      }
      extraMenuItems={
        open ? (
          <DropdownMenuItem
            className="focus:bg-bg-muted focus:text-ink-primary min-h-10 px-2.5"
            disabled={!gate.allowed}
            aria-label={`Chuyển ${design.name} sang dự án khác`}
            aria-describedby={gate.allowed ? undefined : reasonId}
            onSelect={() => setMoving(true)}
          >
            <ArrowRightLeft aria-hidden />
            Chuyển dự án
          </DropdownMenuItem>
        ) : null
      }
      extraActions={
        moving ? (
          <MoveDesignDialog
            design={design}
            fromId={projectId}
            open={moving}
            onOpenChange={setMoving}
          />
        ) : null
      }
    />
  );
}
