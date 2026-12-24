"use client";

import { ImageMinus } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { PrintAreaCode } from "../../engine";
import { REMOVE_BACKGROUND_LABELS } from "../../remove-background-labels";
import { useRemoveBackground } from "./remove-background";
import { useEditorState } from "./studio-context";

/** "Xóa nền ảnh" under the reminder of a white ground: the image `issue` is about, unless it is locked. */
export function RemoveGroundButton({
  code,
  elementId,
}: {
  code: PrintAreaCode;
  elementId: string;
}) {
  const removal = useRemoveBackground();
  const element = useEditorState((state) =>
    state.document.surfaces[code]?.elements.find((el) => el.id === elementId),
  );
  if (!removal.available || element?.type !== "image" || element.locked) return null;
  return (
    <Button
      type="button"
      variant="outline"
      className="mb-2 ml-8 min-h-11 rounded-[var(--r-md)] px-4"
      onClick={() => removal.open(code, element)}
    >
      <ImageMinus aria-hidden className="mr-1.5 size-4" />
      {REMOVE_BACKGROUND_LABELS.title}
    </Button>
  );
}
