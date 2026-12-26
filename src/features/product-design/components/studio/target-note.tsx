"use client";

import { Button } from "@/components/ui/button";

import { faceName } from "./face-name";
import { useEditorState, useStudio } from "./studio-context";

/**
 * Says in a tool's options that what is picked next goes where the customer pressed on the product, and on which face;
 * "Bỏ" goes back to the middle of the face. Nothing while no place was pointed at.
 */
export function TargetNote({ what }: { what: string }) {
  const { editor, surfaces, template } = useStudio();
  const target = useEditorState((s) => s.target);
  const active = useEditorState((s) => s.activeSurface);
  if (!target) return null;
  return (
    <p className="bg-bg-muted text-ink-secondary flex items-center justify-between gap-2 rounded-[var(--r-md)] py-1 pr-1 pl-3 text-sm">
      <span>
        {what} sẽ nằm ở chỗ vừa bấm trên {faceName(template.printAreas, surfaces.order, active)}.
      </span>
      <Button
        type="button"
        variant="ghost"
        className="min-h-11 shrink-0 rounded-[var(--r-md)] px-3"
        onClick={() => editor.setTarget(null)}
      >
        Bỏ
      </Button>
    </p>
  );
}
