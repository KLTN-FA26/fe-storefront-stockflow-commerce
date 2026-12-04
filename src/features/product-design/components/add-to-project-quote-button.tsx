"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { cn } from "@/lib/cn";

import { mayJoinProjectQuote } from "../quote-request-rules";
import type { Design } from "../types";
import { ACTION_BUTTON } from "./quote-request-parts";
import { ADD_TO_PROJECT_QUOTE, AddToProjectQuoteDialog } from "./quote-request-dialog";

/**
 * The design can join its project's request, for a customer holding `design-quote-requests:CREATE`:
 * a design in no project has no request to join, so it is offered nothing.
 */
export function useMayAddToProjectQuote(
  design: Pick<Design, "status" | "lastReturn" | "project">,
): design is typeof design & { project: NonNullable<Design["project"]> } {
  const allowed = useHasPermission(PERM.designQuoteRequest);
  return allowed && design.project !== null && mayJoinProjectQuote(design, design.project.status);
}

/** The button and its dialog, where a design is shown alone (the studio's banner). */
export function AddToProjectQuoteButton({
  design,
  className,
}: {
  design: Design;
  className?: string;
}) {
  const offered = useMayAddToProjectQuote(design);
  const [open, setOpen] = useState(false);
  if (!offered) return null;
  return (
    <>
      <Button
        type="button"
        className={cn(ACTION_BUTTON, className)}
        aria-label={`${ADD_TO_PROJECT_QUOTE}: ${design.name}`}
        onClick={() => setOpen(true)}
      >
        {ADD_TO_PROJECT_QUOTE}
      </Button>
      <AddToProjectQuoteDialog design={design} open={open} onOpenChange={setOpen} />
    </>
  );
}
