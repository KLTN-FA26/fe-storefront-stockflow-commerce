"use client";

import { useState, type DragEvent } from "react";

import type { PrintAreaCode } from "../../engine";
import {
  carriesAsset,
  carriesFile,
  carriesLibraryItem,
  readDraggedAsset,
  readDraggedLibraryItem,
} from "./asset-drag";
import { useEditorState, useStudio } from "./studio-context";
import { useAddImageFile, type DesignPoint } from "./use-add-image-file";
import { firstFile, UPLOAD_MESSAGES } from "./use-asset-upload";
import { useLibraryPlacement } from "./use-library-placement";

/** What a view says of the last image dropped on it: that it is on its way, or why it is not on the design. */
export type DropNote = { text: string; problem: boolean };

/**
 * Takes images dropped on a view of the design: a tile of the image library or of the project's library (copied into
 * the design first), or a picture file from the computer (stored first). Each is placed centred where it was let go,
 * pulled in as far as its whole outline needs to stay in the print area. Anything else is left alone, and a read-only
 * design takes nothing. `pointAt` reads the design's point under the pointer, `null` beside what can be printed.
 */
export function useImageDrop(pointAt: (clientX: number, clientY: number) => DesignPoint | null) {
  const { editor, announce } = useStudio();
  const readOnly = useEditorState((s) => s.readOnly);
  const library = useLibraryPlacement();
  const { add, place, busy, error, notInLibrary, forget } = useAddImageFile();
  const [over, setOver] = useState<PrintAreaCode | null>(null);

  /** Whether the drag brings an image; a copy or an upload still running takes no second one. */
  const takes = (data: DataTransfer) =>
    carriesAsset(data) ||
    (carriesLibraryItem(data) && !library.pending) ||
    (carriesFile(data) && !busy);

  const onDragOver = (event: DragEvent) => {
    if (readOnly || !takes(event.dataTransfer)) return;
    event.preventDefault();
    const at = pointAt(event.clientX, event.clientY);
    event.dataTransfer.dropEffect = at ? "copy" : "none";
    setOver(at?.code ?? null);
  };
  const onDragLeave = (event: DragEvent) => {
    // Going on to something inside the view is not leaving it.
    const to = event.relatedTarget;
    if (!(to instanceof Node && event.currentTarget.contains(to))) setOver(null);
  };
  const onDrop = (event: DragEvent) => {
    setOver(null);
    const asset = readDraggedAsset(event.dataTransfer);
    const itemId = readDraggedLibraryItem(event.dataTransfer);
    const file = firstFile(event.dataTransfer.files);
    if (readOnly || (!asset && !itemId && !file)) return;
    // Also beside the print area: the browser would open the picture instead of the studio.
    event.preventDefault();
    const at = pointAt(event.clientX, event.clientY);
    if (!at) return;
    forget();
    if (asset) void place(asset, at);
    else if (itemId) {
      // The server copies the library image into the design first; it goes to the face that is open now.
      editor.setActiveSurface(at.code);
      void library.place(itemId, at).then((problem) => {
        if (problem) announce(problem, { urgent: true });
      });
    } else if (file) void add(file, at);
  };

  const problem = error ?? notInLibrary;
  const note: DropNote | null = busy
    ? { text: UPLOAD_MESSAGES.uploading, problem: false }
    : problem
      ? { text: problem, problem: true }
      : null;
  return {
    /** The print area an image is held over. */
    over,
    note,
    handlers: { onDragEnter: onDragOver, onDragOver, onDragLeave, onDrop },
  };
}
