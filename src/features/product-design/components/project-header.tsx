"use client";

import { EllipsisVertical } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { Gate, ProjectActions } from "../project-rules";
import { PROJECT_DESIGN_LIMIT } from "../project-schemas";
import type { DesignProject } from "../types";
import { ChatAboutButton } from "./chat-about-button";
import { CloseProjectDialog } from "./close-project-dialog";
import { MoveIntoProjectDialog } from "./move-into-project-dialog";
import { useDeviceFit } from "./desktop-only-gate";
import { DESIGN_NEEDS_COMPUTER } from "./new-design-action";
import { ProjectStatusBadge } from "./project-status-badge";
import { ProjectTitle } from "./project-title";

const ACTION = "min-h-11 rounded-[var(--r-md)] px-4";

type Props = {
  project: DesignProject;
  actions: ProjectActions;
  /** `useCreateGate(actions)`: creating, the device included. */
  createGate: Gate;
  /** "Tạo bản mới" is the page's primary action while the project is at its design step. */
  primaryCreate: boolean;
  onCreate: () => void;
};

/**
 * Creating a design in the project: the project's own gate, and a computer, since a new design
 * opens the studio (SF-UX-8): a phone or tablet is told here, before the product dialog.
 */
export function useCreateGate(actions: ProjectActions): Gate {
  const unsupported = useDeviceFit() === "unsupported";
  return unsupported && actions.createDesign.allowed
    ? { allowed: false, reason: DESIGN_NEEDS_COMPUTER }
    : actions.createDesign;
}

/** The reasons of the actions not offered now, once each (two locked buttons give one line). */
const reasonsOf = (...gates: Gate[]) => [
  ...new Set(gates.flatMap((gate) => (!gate.allowed && gate.reason ? [gate.reason] : []))),
];

/**
 * The top of the project page (spec 2026-11-12 §5): the name (renamed in place), the description,
 * the status and how full the project is, then one row of buttons. While it is open: those that grow
 * it - only the ones it allows now, an action it does not allow being left out with its reason said
 * once (UI/UX 27/11, sf-12) rather than shown locked - and closing it, the rare move, under "⋯". A
 * closed project keeps only the chat: it is for reading.
 */
export function ProjectHeader({ project, actions, createGate, primaryCreate, onCreate }: Props) {
  const [closing, setClosing] = useState(false);
  const [movingIn, setMovingIn] = useState(false);
  const open = project.status === "ACTIVE";
  const reasons = reasonsOf(createGate);
  return (
    <header className="space-y-4">
      <div className="space-y-2">
        <ProjectTitle project={project} />
        {project.description ? (
          <p className="text-ink-secondary text-sm break-words sm:text-base">
            {project.description}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <ProjectStatusBadge status={project.status} />
          <span className="text-ink-secondary text-sm tabular-nums">
            {project.designCount}/{PROJECT_DESIGN_LIMIT} bản
          </span>
        </div>
      </div>
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          {open && createGate.allowed ? (
            <Button
              type="button"
              variant={primaryCreate ? "default" : "outline"}
              className={ACTION}
              onClick={onCreate}
            >
              Tạo bản mới trong dự án
            </Button>
          ) : null}
          {open && actions.addDesign.allowed ? (
            <Button
              type="button"
              variant="outline"
              className={ACTION}
              onClick={() => setMovingIn(true)}
            >
              Chuyển thiết kế vào dự án
            </Button>
          ) : null}
          <ChatAboutButton kind="DESIGN_PROJECT" id={project.id} name={project.name} />
          {/* Closing is only offered with no design under review. */}
          {open && actions.archive.allowed ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className="size-11 rounded-[var(--r-md)] p-0"
                  aria-label="Thao tác khác với dự án"
                >
                  <EllipsisVertical aria-hidden className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="min-w-44">
                <DropdownMenuItem
                  className="focus:bg-bg-muted focus:text-ink-primary min-h-11 px-2.5"
                  onSelect={() => setClosing(true)}
                >
                  Đóng dự án
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
        </div>
        {open && reasons.length > 0 ? (
          <p className="text-ink-secondary text-sm">{reasons.join(". ")}.</p>
        ) : null}
      </div>
      {open ? (
        <>
          <CloseProjectDialog project={project} open={closing} onOpenChange={setClosing} />
          <MoveIntoProjectDialog project={project} open={movingIn} onOpenChange={setMovingIn} />
        </>
      ) : null}
    </header>
  );
}
