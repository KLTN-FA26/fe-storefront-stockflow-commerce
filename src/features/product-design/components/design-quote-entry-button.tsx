"use client";

import { useState } from "react";

import { DESIGN_QUOTE_ENTRY_LABELS as L } from "@/constants/design-quote-entry";
import { Button } from "@/components/ui/button";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { cn } from "@/lib/cn";

import type { Design } from "../types";
import { DesignQuoteEntryDialog } from "./design-quote-entry-dialog";
import { ACTION_BUTTON } from "./quote-request-parts";

/**
 * "Xin báo giá" is offered on an APPROVED design in no project, to a customer who may ask quotes
 * (UX round 3, K3). A design in a project asks through "Thêm vào yêu cầu báo giá của dự án" instead.
 */
export function useMayEnterQuote(design: Pick<Design, "status" | "project">): boolean {
  const allowed = useHasPermission(PERM.designQuoteRequest);
  return allowed && design.status === "APPROVED" && design.project === null;
}

/** The button and its dialog, where a design is shown alone (the studio's banner). */
export function DesignQuoteEntryButton({
  design,
  className,
}: {
  design: Pick<Design, "id" | "name" | "status" | "project">;
  className?: string;
}) {
  const offered = useMayEnterQuote(design);
  const [open, setOpen] = useState(false);
  if (!offered) return null;
  return (
    <>
      <Button
        type="button"
        className={cn(ACTION_BUTTON, className)}
        aria-label={L.ctaFor(design.name)}
        onClick={() => setOpen(true)}
      >
        {L.cta}
      </Button>
      <DesignQuoteEntryDialog design={design} open={open} onOpenChange={setOpen} />
    </>
  );
}
