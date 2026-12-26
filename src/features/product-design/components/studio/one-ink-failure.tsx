"use client";

import { RotateCw } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useStore } from "zustand";

import { Button } from "@/components/ui/button";

import { imagesOf, isMade, oneInkKey, type ImageElement } from "../../engine";
import { ONE_INK_LABELS as L } from "../../ink-labels";
import { BAR_HIT } from "./bar-controls";
import { BarGroup } from "./bar-overflow";
import { useEditorState, useStudio } from "./studio-context";
import { describeUploadError } from "./use-asset-upload";

/** Why the picture in one ink of one of `images` could not be stored, said once; null while none failed. */
function useFailure(images: readonly ImageElement[]): string | null {
  const { oneInkFiles, template, announce } = useStudio();
  const error = useStore(oneInkFiles.store, ({ failed }) =>
    images
      .map((element) => (element.oneInk && !isMade(element) ? oneInkKey(element.oneInk) : ""))
      .map((key) => failed.get(key))
      .find((why) => why !== undefined),
  );
  const words = error === undefined ? null : `${L.failed} ${describeUploadError(error, template)}`;
  useEffect(() => {
    if (words) announce(words, { urgent: true });
  }, [words, announce]);
  return words;
}

function TryAgain() {
  const { oneInkFiles } = useStudio();
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={() => oneInkFiles.retry()}
      className={`h-9 shrink-0 rounded-[var(--r-md)] px-2.5 ${BAR_HIT}`}
    >
      <RotateCw aria-hidden className="size-4" />
      {L.retry}
    </Button>
  );
}

function Why({ words }: { words: string }) {
  return (
    <span className="text-danger-ink max-w-56 truncate text-xs" title={words}>
      {words}
    </span>
  );
}

/** On the bar of the selected image: why its picture could not be stored, with another try; nothing while it can. */
export function OneInkFailureInBar({ element }: { element: ImageElement }) {
  const words = useFailure(useMemo(() => [element], [element]));
  if (!words) return null;
  return (
    <BarGroup
      id="one-ink-error"
      rank={7}
      more={
        <div className="flex flex-col items-start gap-1">
          <p className="text-danger-ink text-xs">{words}</p>
          <TryAgain />
        </div>
      }
    >
      <Why words={words} />
      <TryAgain />
    </BarGroup>
  );
}

/** The same of any image of the design, for the bar with nothing selected. */
export function OneInkFailure() {
  const document = useEditorState((s) => s.document);
  const words = useFailure(
    useMemo(() => imagesOf(document).map(({ element }) => element), [document]),
  );
  if (!words) return null;
  return (
    <div className="flex shrink-0 items-center gap-1">
      <Why words={words} />
      <TryAgain />
    </div>
  );
}
