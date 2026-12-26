"use client";

import { Contrast } from "lucide-react";
import type { MouseEvent } from "react";

import { Button } from "@/components/ui/button";

import { takesPng } from "../../engine";
import { ONE_INK_LABELS as L } from "../../ink-labels";
import type { ReportedPreflightIssue } from "../../types";
import { printInOneInk } from "./one-ink-actions";
import { printDesignInOneInk } from "./one-ink-design-actions";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import { useEditorState, useStudio } from "./studio-context";
import { PANEL_BODY } from "./studio-panel-context";

/**
 * "In 1 màu" under what a print method of few solid inks refuses: a photo or a gradient (that image alone), or more
 * colours than it prints (the whole design). Nothing where a picture in one ink could not be stored (it is a PNG).
 */
export function OneInkFix({
  issue: { ruleId, surfaceCode, elementId },
}: {
  issue: ReportedPreflightIssue;
}) {
  const services = useStudio();
  const readOnly = useEditorState((s) => s.readOnly);
  const whole = useEditorState((s) => s.document.oneInk !== undefined);
  const element = useEditorState((s) =>
    surfaceCode && elementId
      ? s.document.surfaces[surfaceCode]?.elements.find((el) => el.id === elementId)
      : undefined,
  );
  if (readOnly || whole || !takesPng(services.template)) return null;
  const photo =
    ruleId === "TONE_NOT_ALLOWED" && surfaceCode && element?.type === "image" && !element.locked
      ? { code: surfaceCode, element }
      : null;
  if (!photo && ruleId !== "COLOR_COUNT_EXCEEDED") return null;
  const print = ({ currentTarget }: MouseEvent<HTMLButtonElement>) => {
    // The issue goes, and this button with it: said, and the keyboard goes on in the panel.
    const panel = currentTarget.closest<HTMLElement>(`[data-slot="${PANEL_BODY}"]`);
    if (photo) printInOneInk(services, photo);
    else printDesignInOneInk(services);
    services.announce(STUDIO_ANNOUNCEMENTS[photo ? "imageInOneInk" : "designInOneInk"]);
    panel?.focus();
  };
  return (
    <Button
      type="button"
      variant="outline"
      className="mb-2 ml-8 min-h-11 rounded-[var(--r-md)] px-4"
      onClick={print}
    >
      <Contrast aria-hidden className="mr-1.5 size-4" />
      {photo ? L.fixImage : L.fixDesign}
    </Button>
  );
}
